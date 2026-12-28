pub const HIDDEN_DESKTOP_NAME: &str = "GlideHiddenBotDesktop";

#[cfg(target_os = "windows")]
mod win_desktop {
    use super::HIDDEN_DESKTOP_NAME;
    use core::ffi::c_void;
    use std::fs::File;
    use std::os::windows::io::FromRawHandle;
    use std::path::Path;
    use windows::core::{PCWSTR, PWSTR};
    use windows::Win32::Foundation::{
        CloseHandle, SetHandleInformation, HANDLE, HANDLE_FLAGS, HANDLE_FLAG_INHERIT,
    };
    use windows::Win32::Security::SECURITY_ATTRIBUTES;
    use windows::Win32::System::Pipes::CreatePipe;
    use windows::Win32::System::StationsAndDesktops::{
        CloseDesktop, CreateDesktopW, DESKTOP_CONTROL_FLAGS, HDESK,
    };
    use windows::Win32::System::Threading::{
        CreateProcessW, CREATE_NO_WINDOW, PROCESS_INFORMATION, STARTF_USESHOWWINDOW,
        STARTF_USESTDHANDLES, STARTUPINFOW,
    };

    const DESKTOP_ACCESS_ALL: u32 = 0x000F_01FF;

    pub struct HiddenDesktopHandle {
        hdesk: HDESK,
    }

    unsafe impl Send for HiddenDesktopHandle {}
    unsafe impl Sync for HiddenDesktopHandle {}

    impl Drop for HiddenDesktopHandle {
        fn drop(&mut self) {
            if !self.hdesk.is_invalid() {
                unsafe {
                    let _ = CloseDesktop(self.hdesk);
                }
            }
        }
    }

    pub struct HiddenProcessIo {
        pub _desktop: HiddenDesktopHandle,
        pub process_handle: HANDLE,
        pub stdin_write: File,
        pub stdout_read: File,
        pub stderr_read: File,
    }

    unsafe impl Send for HiddenProcessIo {}

    impl Drop for HiddenProcessIo {
        fn drop(&mut self) {
            if !self.process_handle.is_invalid() {
                unsafe {
                    let _ = CloseHandle(self.process_handle);
                }
            }
        }
    }

    fn to_wide_null(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub fn create_hidden_desktop() -> Result<HiddenDesktopHandle, String> {
        let name_w = to_wide_null(HIDDEN_DESKTOP_NAME);
        let hdesk = unsafe {
            CreateDesktopW(
                PCWSTR(name_w.as_ptr()),
                PCWSTR::null(),
                None,
                DESKTOP_CONTROL_FLAGS(0),
                DESKTOP_ACCESS_ALL,
                None,
            )
        }
        .map_err(|e| format!("CreateDesktopW('{HIDDEN_DESKTOP_NAME}') failed: {e}"))?;

        Ok(HiddenDesktopHandle { hdesk })
    }

    fn make_pipe(inherit_read: bool) -> Result<(HANDLE, HANDLE), String> {
        let mut sa = SECURITY_ATTRIBUTES {
            nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
            lpSecurityDescriptor: core::ptr::null_mut(),
            bInheritHandle: true.into(),
        };
        let mut read_h = HANDLE::default();
        let mut write_h = HANDLE::default();
        unsafe { CreatePipe(&mut read_h, &mut write_h, Some(&mut sa), 0) }
            .map_err(|e| format!("CreatePipe failed: {e}"))?;

        let non_inherit = if inherit_read { write_h } else { read_h };
        unsafe { SetHandleInformation(non_inherit, HANDLE_FLAG_INHERIT.0, HANDLE_FLAGS(0)) }
            .map_err(|e| format!("SetHandleInformation failed: {e}"))?;

        Ok((read_h, write_h))
    }

    pub fn spawn_on_hidden_desktop(
        program: &Path,
        args: &[String],
    ) -> Result<HiddenProcessIo, String> {
        let desktop = create_hidden_desktop()?;

        let (stdin_read, stdin_write) = make_pipe(true)?;
        let (stdout_read, stdout_write) = make_pipe(false)?;
        let (stderr_read, stderr_write) = make_pipe(false)?;

        let mut cmd_parts = vec![format!("\"{}\"", program.display())];
        for arg in args {
            let escaped = arg.replace('"', "\\\"");
            cmd_parts.push(format!("\"{escaped}\""));
        }
        let mut cmd_line = to_wide_null(&cmd_parts.join(" "));
        let mut desktop_w = to_wide_null(HIDDEN_DESKTOP_NAME);

        let si = STARTUPINFOW {
            cb: std::mem::size_of::<STARTUPINFOW>() as u32,
            lpDesktop: PWSTR(desktop_w.as_mut_ptr()),
            dwFlags: STARTF_USESTDHANDLES | STARTF_USESHOWWINDOW,
            wShowWindow: 0, // SW_HIDE
            hStdInput: stdin_read,
            hStdOutput: stdout_write,
            hStdError: stderr_write,
            ..Default::default()
        };

        let mut pi = PROCESS_INFORMATION::default();
        let spawn_res = unsafe {
            CreateProcessW(
                PCWSTR::null(),
                PWSTR(cmd_line.as_mut_ptr()),
                None,
                None,
                true,
                CREATE_NO_WINDOW,
                None,
                PCWSTR::null(),
                &si,
                &mut pi,
            )
        };

        // Close child ends in parent process
        unsafe {
            let _ = CloseHandle(stdin_read);
            let _ = CloseHandle(stdout_write);
            let _ = CloseHandle(stderr_write);
        }

        if let Err(e) = spawn_res {
            unsafe {
                let _ = CloseHandle(stdin_write);
                let _ = CloseHandle(stdout_read);
                let _ = CloseHandle(stderr_read);
            }
            return Err(format!(
                "CreateProcessW on hidden desktop '{}' failed: {e}",
                HIDDEN_DESKTOP_NAME
            ));
        }

        unsafe {
            let _ = CloseHandle(pi.hThread);
        }

        let stdin_file = unsafe { File::from_raw_handle(stdin_write.0 as *mut c_void) };
        let stdout_file = unsafe { File::from_raw_handle(stdout_read.0 as *mut c_void) };
        let stderr_file = unsafe { File::from_raw_handle(stderr_read.0 as *mut c_void) };

        Ok(HiddenProcessIo {
            _desktop: desktop,
            process_handle: pi.hProcess,
            stdin_write: stdin_file,
            stdout_read: stdout_file,
            stderr_read: stderr_file,
        })
    }
}

#[cfg(target_os = "windows")]
pub use win_desktop::{spawn_on_hidden_desktop, HiddenProcessIo};

#[cfg(not(target_os = "windows"))]
pub struct HiddenProcessIo {
    pub stdin_write: std::fs::File,
    pub stdout_read: std::fs::File,
    pub stderr_read: std::fs::File,
}

#[cfg(not(target_os = "windows"))]
pub fn spawn_on_hidden_desktop(
    _program: &std::path::Path,
    _args: &[String],
) -> Result<HiddenProcessIo, String> {
    Err("Win32 CreateDesktopW hidden desktop isolation is only available on Windows".to_string())
}

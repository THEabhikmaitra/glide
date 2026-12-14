# Glide — Windows Tauri v2 & Patchright Guardrails

1. **Single-Writer SQLite Rule:** ONLY the Rust backend (`src-tauri/src/db.rs`) may open or write to the SQLite database. The TypeScript sidecar MUST NEVER import SQLite; it receives tasks and sends back compiled scripts/logs strictly via JSON-RPC over `stdin`/`stdout`.
2. **Modern Aria Snapshot API:** NEVER use deprecated `page.accessibility.snapshot()`. Always use `await page.locator('body').ariaSnapshot()` to extract compact YAML accessibility trees for the LLM.
3. **Explicit Binary Paths for Bundled Sidecars:** Because the sidecar is compiled into a standalone `.exe` via `bun build --compile`, NEVER rely on Patchright's internal relative binary lookup. Rust MUST resolve the Chromium/CloakBrowser `.exe` path in `%LOCALAPPDATA%\Glide\engine\` and pass `executablePath` explicitly in the JSON-RPC task payload.
4. **Windows DPAPI Memory Safety:** Always free `CRYPT_INTEGER_BLOB.pbData` using `LocalFree` after every `CryptProtectData` and `CryptUnprotectData` call, and zeroize plaintext secret buffers immediately after use.

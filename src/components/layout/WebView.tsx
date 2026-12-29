import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppWindow, ExternalLink, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui";

export interface WebViewProps {
  src: string;
  onTitleChange?: (title: string) => void;
  onLoadingChange?: (loading: boolean) => void;
  onOpenNativeWindow?: (url: string) => void;
  onOpenExternal?: (url: string) => void;
}

const KNOWN_FRAME_BLOCKED_HOSTS = [
  "google.",
  "youtube.com",
  "github.com",
  "reddit.com",
  "linkedin.com",
  "x.com",
  "twitter.com",
  "facebook.com",
  "instagram.com",
  "bing.com",
  "duckduckgo.com",
  "amazon.",
  "apple.com",
  "microsoft.com",
  "notion.so",
  "slack.com",
  "discord.com",
  "gmail.com",
];

function isLikelyFrameBlocked(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return KNOWN_FRAME_BLOCKED_HOSTS.some(
      (h) => host === h || host.endsWith(`.${h}`) || (h.endsWith(".") && host.includes(h)),
    );
  } catch {
    return false;
  }
}

export function WebView({
  src,
  onTitleChange,
  onLoadingChange,
  onOpenNativeWindow,
  onOpenExternal,
}: WebViewProps) {
  const isHttp = /^https?:\/\//i.test(src);
  const blockedHint = useMemo(() => (isHttp ? isLikelyFrameBlocked(src) : false), [isHttp, src]);
  const [forceIframe, setForceIframe] = useState(false);
  const [loading, setLoading] = useState(!blockedHint);
  const [framingBlocked, setFramingBlocked] = useState(blockedHint);
  const [reloadNonce, setReloadNonce] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setForceIframe(false);
    setFramingBlocked(blockedHint);
    setLoading(isHttp && !blockedHint);
  }, [src, blockedHint, isHttp]);

  const handleLoad = useCallback(() => {
    setLoading(false);
    onLoadingChange?.(false);
    try {
      const doc = iframeRef.current?.contentDocument;
      const title = doc?.title || iframeRef.current?.contentWindow?.location?.href;
      if (title) onTitleChange?.(title);
    } catch {
      // Cross-origin iframe: expected.
    }
  }, [onTitleChange, onLoadingChange]);

  const handleError = useCallback(() => {
    setLoading(false);
    setFramingBlocked(true);
    onLoadingChange?.(false);
  }, [onLoadingChange]);

  const handleReload = useCallback(() => {
    setLoading(true);
    setFramingBlocked(false);
    setForceIframe(true);
    setReloadNonce((n) => n + 1);
  }, []);

  const openNative = () => {
    if (onOpenNativeWindow) {
      onOpenNativeWindow(src);
    } else {
      window.open(src, "_blank");
    }
  };

  const openExternal = () => {
    if (onOpenExternal) {
      onOpenExternal(src);
    } else {
      window.open(src, "_blank");
    }
  };

  const showIframe = isHttp && (!framingBlocked || forceIframe);

  return (
    <div
      className="relative flex flex-1 flex-col min-h-0 overflow-hidden"
      style={{ backgroundColor: "var(--aside-bg)", color: "var(--aside-text)" }}
    >
      {/* Slim page action bar so any site can open natively in 1 click */}
      {isHttp && (
        <div
          className="flex items-center justify-between gap-2 border-b px-3 py-1.5 text-[11px] shrink-0"
          style={{
            backgroundColor: "var(--aside-panel)",
            borderColor: "var(--aside-border)",
          }}
        >
          <span className="truncate font-mono text-[var(--aside-text-muted)]">{src}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCw className="h-3 w-3" />}
              onClick={handleReload}
            >
              Reload
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<AppWindow className="h-3 w-3" />}
              onClick={openNative}
            >
              Open in Window
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<ExternalLink className="h-3 w-3" />}
              onClick={openExternal}
            >
              Browser
            </Button>
          </div>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        {showIframe && (
          <iframe
            ref={iframeRef}
            key={`${src}-${reloadNonce}`}
            src={src}
            className="w-full h-full block border-0 bg-white"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; geolocation; gyroscope; microphone; picture-in-picture"
            referrerPolicy="no-referrer-when-downgrade"
            sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
            title="Embedded browser view"
            onLoad={handleLoad}
            onError={handleError}
          />
        )}

        {loading && showIframe && (
          <div
            className="absolute inset-0 z-10 flex flex-col items-center justify-center"
            style={{ backgroundColor: "var(--aside-bg)" }}
          >
            <Loader2 className="h-6 w-6 animate-spin text-blue-500 mb-2" />
            <p className="text-xs text-[var(--aside-text-muted)]">Loading {src}</p>
          </div>
        )}

        {isHttp && framingBlocked && !forceIframe && (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <AppWindow className="h-10 w-10 text-blue-500 mb-3" />
            <h3 className="text-sm font-semibold">
              This site blocks embedded preview frames
            </h3>
            <p className="text-xs text-[var(--aside-text-muted)] mt-1 max-w-md break-all">
              {src}
            </p>
            <p className="text-[11px] text-[var(--aside-text-dim)] mt-2 max-w-md">
              Sites like Google, GitHub, and YouTube forbid iframes (X-Frame-Options). Open it in a full native Glide window or your isolated browser profile for complete rendering.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button size="sm" icon={<AppWindow className="h-3.5 w-3.5" />} onClick={openNative}>
                Open in Native Window
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<ExternalLink className="h-3.5 w-3.5" />}
                onClick={openExternal}
              >
                Open in Glide Browser
              </Button>
              <Button size="sm" variant="ghost" onClick={handleReload}>
                Try Embed Anyway
              </Button>
            </div>
          </div>
        )}

        {!isHttp && (
          <div className="flex h-full items-center justify-center text-xs text-[var(--aside-text-muted)]">
            Glide internal page — no embedded web content.
          </div>
        )}
      </div>
    </div>
  );
}

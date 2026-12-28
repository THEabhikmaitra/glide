import { useCallback, useRef, useState } from "react";
import { Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui";

export interface WebViewProps {
  src: string;
  onTitleChange?: (title: string) => void;
  onLoadingChange?: (loading: boolean) => void;
}

/**
 * Embedded web view that renders a real web page inside the Glide window.
 * This is what makes Glide look and behave like a browser instead of a
 * dashboard: the address bar now loads and displays web content here.
 *
 * Notes:
 * - Cross-origin pages cannot be read from the parent (no title/DOM access),
 *   which is normal for an embedded browser view. The tab title falls back to
 *   the URL/hostname.
 * - Some sites send X-Frame-Options / frame-ancestors and refuse to be framed.
 *   Those fall back to the "Open in external browser" button.
 */
export function WebView({ src, onTitleChange, onLoadingChange }: WebViewProps) {
  const [loading, setLoading] = useState(true);
  const [framingBlocked, setFramingBlocked] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const isHttp = /^https?:\/\//i.test(src);

  const handleLoad = useCallback(() => {
    setFramingBlocked(false);
    setLoading(false);
    onLoadingChange?.(false);
    try {
      const doc = iframeRef.current?.contentDocument;
      const title = doc?.title || iframeRef.current?.contentWindow?.location?.href;
      if (title) onTitleChange?.(title);
    } catch {
      // Cross-origin iframe: title/DOM not readable. That's expected.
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
    void iframeRef.current?.contentWindow?.location.reload();
  }, []);

  const handleOpenExternal = () => {
    const target = isHttp ? src : window.location.origin;
    void window.open(target, "_blank");
  };

  return (
    <div className="relative flex flex-1 min-h-0 bg-zinc-950 overflow-hidden">
      {isHttp && (
        <iframe
          ref={iframeRef}
          key={src}
          src={src}
          className="w-full h-full block border-0 bg-zinc-950"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; geolocation; gyroscope; microphone; picture-in-picture; speaker"
          referrerPolicy="no-referrer-when-downgrade"
          sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
          title="Embedded browser view"
          onLoad={handleLoad}
          onError={handleError}
        />
      )}

      {loading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950/95">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-400 mb-2" />
          <p className="text-xs text-zinc-400">Loading {src}</p>
        </div>
      )}

      {framingBlocked && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/95 p-6 text-center">
          <ExternalLink className="h-8 w-8 text-zinc-500 mb-2" />
          <h3 className="text-sm font-medium text-zinc-100">This page can&rsquo;t be embedded here</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-xs">{src}</p>
          <div className="mt-4 flex items-center gap-2">
            <Button size="sm" onClick={handleOpenExternal}>
              Open in external browser
            </Button>
            {isHttp && (
              <Button size="sm" variant="ghost" onClick={handleReload}>
                Retry
              </Button>
            )}
          </div>
        </div>
      )}

      {!isHttp && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950 text-zinc-500 text-sm">
          Glide internal page &mdash; no embedded web content.
        </div>
      )}
    </div>
  );
}

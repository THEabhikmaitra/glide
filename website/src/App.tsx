import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { HomePage } from "@/pages/HomePage";
import { DownloadPage } from "@/pages/DownloadPage";
import { PricingPage } from "@/pages/PricingPage";
import { FeaturePages } from "@/pages/FeaturePages";
import { BlogPage } from "@/pages/BlogPage";
import { UseCasePage } from "@/pages/UseCasePage";
import { InfoPages } from "@/pages/InfoPages";
import { AdminFleetPage } from "@/pages/AdminFleetPage";

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || "/");

  useEffect(() => {
    const onPopState = () => {
      setPath(window.location.pathname || "/");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath.startsWith("#")) {
      const target = document.getElementById(nextPath.slice(1));
      target?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    window.history.pushState({}, "", nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  const renderPage = () => {
    if (path === "/" || path === "") return <HomePage onNavigate={navigate} />;
    if (path === "/download") return <DownloadPage onNavigate={navigate} />;
    if (path === "/pricing") return <PricingPage onNavigate={navigate} />;
    if (
      path === "/features/browser-agent" ||
      path === "/features/vault" ||
      path === "/features/agents" ||
      path === "/developers" ||
      path === "/privacy" ||
      path.startsWith("/privacy/")
    ) {
      return <FeaturePages route={path} onNavigate={navigate} />;
    }
    if (path === "/blog") return <BlogPage onNavigate={navigate} />;
    if (path.startsWith("/blog/")) {
      return <BlogPage slug={path.slice("/blog/".length)} onNavigate={navigate} />;
    }
    if (path.startsWith("/use-cases/")) {
      return (
        <UseCasePage
          slug={path.slice("/use-cases/".length)}
          onNavigate={navigate}
        />
      );
    }
    if (path === "/admin") return <AdminFleetPage />;
    if (
      path === "/changelog" ||
      path === "/about" ||
      path === "/docs" ||
      path === "/policy/terms" ||
      path === "/policy/privacy"
    ) {
      return <InfoPages route={path} onNavigate={navigate} />;
    }
    return <HomePage onNavigate={navigate} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0c] text-[#f4f4f5]">
      <Header currentPath={path} onNavigate={navigate} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default App;

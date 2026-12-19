import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./context/auth-context";
import { AdminDocumentsPage } from "./pages/AdminDocumentsPage";
import { ChatPage } from "./pages/ChatPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";

type AppRoute = "/" | "/login" | "/register" | "/admin/documents";

function normalizeRoute(pathname: string): AppRoute {
  if (pathname === "/login") return "/login";
  if (pathname === "/register") return "/register";
  if (pathname === "/admin/documents") return "/admin/documents";
  return "/";
}

function App() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );
  const [loginNotice, setLoginNotice] = useState<string>("");

  const navigate = useCallback((nextRoute: AppRoute, notice?: string) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, "", nextRoute);
    }
    setRoute(nextRoute);
    setLoginNotice(notice ?? "");
  }, []);

  useEffect(() => {
    function handlePopState() {
      setRoute(normalizeRoute(window.location.pathname));
      setLoginNotice("");
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Keep browser URL aligned with protected route guards
  useEffect(() => {
    if (
      !isAuthenticated &&
      (route === "/" || route === "/admin/documents")
    ) {
      window.history.replaceState(null, "", "/login");
    } else if (
      isAuthenticated &&
      (route === "/login" || route === "/register")
    ) {
      window.history.replaceState(null, "", "/");
    }
  }, [isAuthenticated, route]);

  if (!isAuthenticated) {
    if (route === "/register") {
      return <RegisterPage onNavigate={navigate} />;
    }
    return <LoginPage onNavigate={navigate} notice={loginNotice} />;
  }

  const handleLogout = () => {
    navigate("/login", "You have been logged out.");
  };

  if (route === "/admin/documents") {
    return (
      <AdminDocumentsPage
        onBackToChat={() => navigate("/")}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <ChatPage
      onLogout={handleLogout}
      {...(isAdmin ? { onOpenAdmin: () => navigate("/admin/documents") } : {})}
    />
  );
}

export default App;

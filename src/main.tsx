
import "./redirect.js";
import { AppLayout } from "@/components/AppLayout";
import { LoadingScreen } from "@/components/LoadingScreen";
import { CartProvider } from "@/context/CartContext";
import "@vly-ai/integrations";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";

import "./index.css";

const Toaster = lazy(() => import("@/components/ui/sonner").then((m) => ({ default: m.Toaster })));
const Landing = lazy(() => import("./pages/Landing.tsx"));
const Catalogue = lazy(() => import("./pages/Catalogue.tsx"));
const ProductPage = lazy(() => import("./pages/ProductPage.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const Orders = lazy(() => import("./pages/Orders.tsx"));
const Cart = lazy(() => import("./pages/Cart.tsx"));
const Account = lazy(() => import("./pages/Account.tsx"));
const Auth = lazy(() => import("./pages/Auth.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Policies = lazy(() => import("./pages/Policies.tsx"));

function RouteLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-pulse text-muted-foreground">Loading...</div>
    </div>
  );
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }

  componentDidCatch(err: Error) {
    console.error("[WebContainer preview] Root crash:", err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function RouteSyncer() {
  const location = useLocation();

  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
    // Admin home-screen app: point manifest at /admin so the icon opens admin.
    const isAdmin =
      location.pathname.startsWith("/admin") ||
      location.pathname === "/auth";
    const manifest = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    if (manifest) {
      manifest.href = isAdmin
        ? "/admin-manifest.webmanifest"
        : "/manifest.webmanifest";
    }
    const appleTitle = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-title"]',
    );
    if (appleTitle) {
      appleTitle.content = isAdmin ? "Diet Admin" : "Diet Store";
    }
    document.title = isAdmin
      ? "Diet Store Admin"
      : "The Diet Store Jind — Premium Supplements";
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <LoadingScreen />
      <BrowserRouter>
        <CartProvider>
          <RouteSyncer />
          <AppLayout>
            <Suspense fallback={<RouteLoading />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/catalogue" element={<Catalogue />} />
                <Route path="/product/:slug" element={<ProductPage />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/account" element={<Account />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/admin/orders" element={<Orders />} />
                <Route path="/admin/login" element={<Auth />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/policies" element={<Policies />} />
                <Route path="/shipping-policy" element={<Policies initialSection="shipping" />} />
                <Route path="/refund-policy" element={<Policies initialSection="returns" />} />
                <Route path="/privacy-policy" element={<Policies initialSection="privacy" />} />
                <Route path="/terms" element={<Policies initialSection="terms" />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AppLayout>
        </CartProvider>
      </BrowserRouter>
      <Suspense fallback={null}><Toaster /></Suspense>
    </RootErrorBoundary>
  </StrictMode>,
);

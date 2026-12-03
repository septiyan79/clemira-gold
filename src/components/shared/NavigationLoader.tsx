"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showPill, setShowPill] = useState(false);

  const isNavigatingRef = useRef(false);
  const lastRouteRef = useRef(routeKey);
  const trickleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearTimers() {
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (pillTimerRef.current) {
      clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }

  function finishLoading() {
    if (!isNavigatingRef.current) return;
    isNavigatingRef.current = false;
    clearTimers();
    setProgress(100);
    setShowPill(false);
    hideTimerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);
  }

  function startLoading() {
    clearTimers();
    isNavigatingRef.current = true;
    setVisible(true);
    setProgress(18);
    setShowPill(false);

    // Show subtle floating indicator if transition takes longer than 150ms
    pillTimerRef.current = setTimeout(() => {
      if (isNavigatingRef.current) setShowPill(true);
    }, 150);

    // Smoothly advance bar up to 88% while waiting
    trickleTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = prev < 50 ? 10 : prev < 75 ? 4 : 1.5;
        return Math.min(88, prev + step);
      });
    }, 220);

    // Safety timeout in case navigation is aborted/cancelled
    safetyTimerRef.current = setTimeout(() => {
      finishLoading();
    }, 15000);
  }

  // Complete loader whenever the route commits
  useEffect(() => {
    if (lastRouteRef.current !== routeKey) {
      lastRouteRef.current = routeKey;
      const t = setTimeout(() => finishLoading(), 0);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // Listen for link clicks and browser history navigation
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.protocol !== "http:" && nextUrl.protocol !== "https:") return;
      if (nextUrl.origin !== window.location.origin) return;

      const currentUrl = new URL(window.location.href);
      if (
        nextUrl.pathname === currentUrl.pathname &&
        nextUrl.search === currentUrl.search
      ) {
        return;
      }

      startLoading();
    }

    function handlePopState() {
      const nextKey = `${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`;
      if (nextKey !== lastRouteRef.current) {
        startLoading();
      }
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <>
      <style>{`
        @keyframes clemira-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Top gold progress bar */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          zIndex: 9999,
          pointerEvents: "none",
          background: "transparent",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            background: "linear-gradient(90deg, #8B6914, #C9A84C, #E8D49A)",
            boxShadow: "0 0 10px rgba(201,168,76,0.75)",
            transition: progress === 100
              ? "width 160ms ease-out, opacity 180ms ease-out"
              : "width 220ms ease-out",
            opacity: progress === 100 ? 0 : 1,
          }}
        />
      </div>

      {/* Subtle bottom-right loading pill for slower transitions */}
      {showPill && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            zIndex: 9999,
            pointerEvents: "none",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 14px",
            borderRadius: 999,
            background: "rgba(26, 22, 18, 0.94)",
            border: "1px solid rgba(201, 168, 76, 0.35)",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
            color: "#E8D49A",
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: 0.3,
          }}
        >
          <span
            style={{
              width: 13,
              height: 13,
              borderRadius: "50%",
              border: "2px solid rgba(201, 168, 76, 0.25)",
              borderTopColor: "#C9A84C",
              animation: "clemira-spin 0.7s linear infinite",
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span>Memuat halaman…</span>
        </div>
      )}
    </>
  );
}

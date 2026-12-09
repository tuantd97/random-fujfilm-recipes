"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

const MIN_UPDATE_CHECK_MS = 60_000;

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

/** Registers the service worker (offline use), and shows the "update available" and "offline" notices. */
export function PwaProvider() {
  const t = useTranslations("Pwa");
  const locale = useLocale();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const updating = useRef(false);

  // Register once. The worker only exists in production builds.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let lastCheck = Date.now();
    let registration: ServiceWorkerRegistration | undefined;

    // A worker that installs while an older one is in charge waits for the user to accept it.
    const watch = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && sw.controller) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        next?.addEventListener("statechange", () => {
          if (next.state === "installed" && sw.controller) setWaiting(next);
        });
      });
    };

    const onControllerChange = () => {
      if (updating.current) window.location.reload();
    };
    sw.addEventListener("controllerchange", onControllerChange);

    // iOS usually resumes an installed app instead of reloading it, so look for updates on return.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !registration) return;
      if (Date.now() - lastCheck < MIN_UPDATE_CHECK_MS) return;
      lastCheck = Date.now();
      registration.update().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);

    sw.register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
        watch(reg);
      })
      .catch(() => undefined);

    return () => {
      sw.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Once a worker is running, save the recipe pages of the current language for offline use.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    navigator.serviceWorker.ready
      .then((reg) => {
        if (!cancelled) reg.active?.postMessage({ type: "WARM", locale });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const update = () => {
    if (!waiting) return;
    updating.current = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <>
      {!online && (
        <div
          role="status"
          className="pointer-events-none fixed top-[calc(3.75rem+env(safe-area-inset-top))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border bg-background/90 px-3 py-1 text-xs text-muted-foreground shadow-sm backdrop-blur"
        >
          <WifiOff className="size-3.5" />
          {t("offline")}
        </div>
      )}
      {waiting && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex w-full max-w-md items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-lg">
            <RefreshCw className="size-4 shrink-0 text-muted-foreground" />
            <p className="flex-1">{t("updateAvailable")}</p>
            <Button size="sm" onClick={update}>
              {t("update")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

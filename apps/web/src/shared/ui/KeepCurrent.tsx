"use client";

import { useEffect } from "react";
import { useRouter } from "@/shared/i18n/navigation";

const REFRESH_MS = 30_000;

/** Asks for the page again and again, as long as it is shown and somebody is looking at it. */
export function KeepCurrent() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}

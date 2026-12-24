"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Checks again every few seconds, for up to two minutes, while Stripe confirms. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let left = 40;
    const timer = setInterval(() => {
      if (left-- <= 0) clearInterval(timer);
      else router.refresh();
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

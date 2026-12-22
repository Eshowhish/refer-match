"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import liff from "@line/liff";

export function LiffAutoLogin({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const attemptedRef = useRef(false);

  useEffect(() => {
    const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
    if (!liffId || attemptedRef.current) return;
    attemptedRef.current = true;

    let cancelled = false;

    async function initLiff() {
      try {
        await liff.init({ liffId: liffId! });
        if (cancelled) return;

        // Only auto-login inside LINE's built-in browser when not already signed in
        if (!isAuthenticated && liff.isInClient()) {
          if (!liff.isLoggedIn()) {
            liff.login({ redirectUri: window.location.href });
            return;
          }

          const idToken = liff.getIDToken();
          if (!idToken) return;

          const res = await signIn("liff", {
            idToken,
            redirect: false,
          });

          if (!cancelled && res && !res.error) {
            router.refresh();
          }
        }
      } catch {
        // Non-LIFF environments or expired tokens fall back cleanly to standard web auth
      }
    }

    initLiff();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, router]);

  return null;
}

"use client";

import { useEffect } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ToastState {
  message: string;
  variant?: "success" | "error";
}

export function Toast({
  toast,
  onClear,
}: {
  toast: ToastState | null;
  onClear: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClear, 2800);
    return () => clearTimeout(timer);
  }, [toast, onClear]);

  if (!toast) return null;

  const isError = toast.variant === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold shadow-lg",
        isError ? "bg-rose-600 text-white" : "bg-slate-900 text-white"
      )}
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
      )}
      <span className="leading-snug">{toast.message}</span>
    </div>
  );
}

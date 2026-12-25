"use client";

import { useEffect, useState } from "react";
import { Settings, Monitor, Sun, Moon } from "lucide-react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { cn } from "@/lib/utils";

type ThemeMode = "system" | "light" | "dark";

const STORAGE_KEY = "refermatch-theme";

function applyTheme(mode: ThemeMode) {
  const isDark =
    mode === "dark" ||
    (mode === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
}

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeMode;
  label: string;
  icon: typeof Monitor;
}> = [
  { value: "system", label: "跟隨系統", icon: Monitor },
  { value: "light", label: "亮色", icon: Sun },
  { value: "dark", label: "暗色", icon: Moon },
];

export function SettingsSheetButton() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("system");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        setTheme(saved);
        applyTheme(saved);
      } else {
        applyTheme("system");
      }
    } catch {
      // Ignore storage errors
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      try {
        const current = localStorage.getItem(STORAGE_KEY) || "system";
        if (current === "system") {
          applyTheme("system");
        }
      } catch {
        // Ignore
      }
    };

    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  function handleSelectTheme(next: ThemeMode) {
    setTheme(next);
    applyTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="設定"
        className="flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95"
      >
        <Settings className="h-5 w-5" />
      </button>

      <BottomSheet open={open} title="設定" onClose={() => setOpen(false)}>
        <div className="space-y-3 pb-2">
          <div className="text-xs font-semibold text-slate-500">外觀主題</div>
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1.5">
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleSelectTheme(value)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-semibold transition",
                    active
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheet>
    </>
  );
}

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  SERVICE_CATEGORIES,
  normalizeCategoryValue,
} from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

const PRESET_IDS = new Set<string>(SERVICE_CATEGORIES.map((c) => c.id));

export function CategorySelector({
  value,
  onChange,
  compact = false,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  compact?: boolean;
}) {
  const [customDraft, setCustomDraft] = useState("");
  const [hintError, setHintError] = useState<string | null>(null);

  const customSelected = value.filter((item) => !PRESET_IDS.has(item));

  function toggleCategory(id: string) {
    onChange(
      value.includes(id) ? value.filter((item) => item !== id) : [...value, id]
    );
  }

  function handleAddCustom() {
    const normalized = normalizeCategoryValue(customDraft);
    if (normalized.length < 2 || normalized.length > 20) {
      setHintError("自訂分類請輸入 2–20 個字");
      return;
    }
    setHintError(null);
    if (!value.includes(normalized)) {
      onChange([...value, normalized]);
    }
    setCustomDraft("");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {SERVICE_CATEGORIES.map((cat) => {
          const active = value.includes(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => toggleCategory(cat.id)}
              className={cn(
                "rounded-full border font-medium transition",
                compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs",
                active
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
              )}
            >
              {cat.label}
            </button>
          );
        })}

        {customSelected.map((custom) => (
          <span
            key={custom}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border border-teal-700 bg-teal-700 font-medium text-white",
              compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
            )}
          >
            {custom}
            <button
              type="button"
              onClick={() => toggleCategory(custom)}
              aria-label={`移除自訂分類 ${custom}`}
              className="ml-0.5 text-teal-200 hover:text-white"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      {/* Add custom category inline input */}
      <div className="flex gap-1.5">
        <input
          type="text"
          value={customDraft}
          onChange={(e) => {
            setCustomDraft(e.target.value);
            if (hintError) setHintError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddCustom();
            }
          }}
          placeholder="找不到分類？自行輸入（例：寵物美容、除蟲）"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-teal-600 focus:bg-white"
        />
        <button
          type="button"
          onClick={handleAddCustom}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
        >
          <Plus className="h-3.5 w-3.5" />
          加入
        </button>
      </div>

      {hintError && <p className="text-[11px] text-rose-600">{hintError}</p>}
    </div>
  );
}

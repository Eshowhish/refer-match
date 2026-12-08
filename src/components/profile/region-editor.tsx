"use client";

import { useState, useTransition } from "react";
import { MapPin, Pencil } from "lucide-react";
import { SERVICE_AREA_GROUPS } from "@/lib/taxonomy";
import { updateUserRegionAction } from "@/app/(main)/profile/actions";

export function RegionEditor({
  initialRegion,
}: {
  initialRegion: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [region, setRegion] = useState(initialRegion ?? "");
  const [savedRegion, setSavedRegion] = useState(initialRegion ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const res = await updateUserRegionAction(region);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSavedRegion(region);
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
        <MapPin className="h-3.5 w-3.5 text-teal-700" />
        <span>常用地區：{savedRegion || "尚未設定"}</span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
        >
          <Pencil className="h-3 w-3" />
          修改
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
      <div className="flex items-center gap-2">
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-600"
        >
          <option value="">不指定地區</option>
          {SERVICE_AREA_GROUPS.map((group) => (
            <optgroup key={group.city} label={group.city}>
              {group.districts.map((district) => {
                const full = `${group.city}${district}`;
                return (
                  <option key={full} value={full}>
                    {full}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
        <button
          type="button"
          disabled={isPending}
          onClick={handleSave}
          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {isPending ? "儲存中" : "儲存"}
        </button>
        <button
          type="button"
          onClick={() => {
            setRegion(savedRegion);
            setEditing(false);
          }}
          className="rounded-lg px-2 py-1.5 text-xs text-slate-500"
        >
          取消
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { SERVICE_AREA_GROUPS } from "@/lib/taxonomy";
import { upsertSelfExpertAction } from "@/app/(main)/profile/actions";
import { CategorySelector } from "@/components/ui/category-selector";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { cn } from "@/lib/utils";

export function SelfExpertSetupCard({
  defaultName,
  defaultRegion,
}: {
  defaultName: string;
  defaultRegion: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [lineContact, setLineContact] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>(
    SERVICE_AREA_GROUPS[0].city
  );
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    defaultRegion ? [defaultRegion] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentCityGroup =
    SERVICE_AREA_GROUPS.find((g) => g.city === selectedCity) ??
    SERVICE_AREA_GROUPS[0];

  function toggleArea(area: string) {
    setServiceAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await upsertSelfExpertAction({
        name,
        phone,
        lineContact,
        categories,
        serviceAreas,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-between rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 p-4 text-left transition hover:bg-teal-50"
      >
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-900">
            <Sparkles className="h-4 w-4 text-amber-500" />
            設定我的專長名片
          </div>
          <p className="text-xs text-teal-800/70">
            讓好友在「找專家」直接搜到你
          </p>
        </div>
        <span className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">
          設定
        </span>
      </button>

      <BottomSheet
        open={open}
        title="設定我的專長名片"
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              顯示名稱
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              我的專長領域（可複選或自訂）
            </label>
            <CategorySelector value={categories} onChange={setCategories} />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                可服務地區
              </label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
              >
                {SERVICE_AREA_GROUPS.map((g) => (
                  <option key={g.city} value={g.city}>
                    {g.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {currentCityGroup.districts.map((district) => {
                const full = `${currentCityGroup.city}${district}`;
                const active = serviceAreas.includes(full);
                return (
                  <button
                    key={full}
                    type="button"
                    onClick={() => toggleArea(full)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs",
                      active
                        ? "border-teal-700 bg-teal-50 font-semibold text-teal-800"
                        : "border-slate-200 bg-white text-slate-600"
                    )}
                  >
                    {district}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="聯絡電話"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={lineContact}
              onChange={(e) => setLineContact(e.target.value)}
              placeholder="LINE ID（擇一）"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {isPending ? "儲存中..." : "公開給熟人圈"}
          </button>
        </form>
      </BottomSheet>
    </>
  );
}

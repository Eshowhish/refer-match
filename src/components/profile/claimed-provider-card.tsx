"use client";

import { useState, useTransition } from "react";
import { Pencil, Unlink } from "lucide-react";
import type { ClaimedProviderProfileDTO } from "@/server/dto/provider.dto";
import {
  SERVICE_AREA_GROUPS,
  SERVICE_CATEGORIES,
  getCategoryLabel,
} from "@/lib/taxonomy";
import {
  unclaimProviderAction,
  updateClaimedProviderAction,
} from "@/app/(main)/pocket/actions";
import { cn } from "@/lib/utils";

export function ClaimedProviderCard({
  provider,
}: {
  provider: ClaimedProviderProfileDTO;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmUnclaim, setConfirmUnclaim] = useState(false);
  const [name, setName] = useState(provider.name);
  const [phone, setPhone] = useState(provider.phone ?? "");
  const [lineContact, setLineContact] = useState(provider.lineContact ?? "");
  const [categories, setCategories] = useState<string[]>(provider.categories);
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    provider.serviceAreas
  );
  const [selectedCity, setSelectedCity] = useState<string>(
    SERVICE_AREA_GROUPS[0].city
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentCityGroup =
    SERVICE_AREA_GROUPS.find((g) => g.city === selectedCity) ??
    SERVICE_AREA_GROUPS[0];

  function toggleCategory(id: string) {
    setCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleArea(area: string) {
    setServiceAreas((prev) =>
      prev.includes(area)
        ? prev.filter((item) => item !== area)
        : [...prev, area]
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateClaimedProviderAction({
        providerId: provider.id,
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
      setEditing(false);
      setNotice("已更新師傅名片資料");
    });
  }

  function handleUnclaim() {
    setError(null);
    startTransition(async () => {
      const res = await unclaimProviderAction(provider.id);
      if (!res.ok) {
        setError(res.error);
        setConfirmUnclaim(false);
      }
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-emerald-800">
          已認領的師傅名片
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
            {provider.status === "ACTIVE" ? "接案中" : "已停權"}
          </span>
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setConfirmUnclaim(false);
                setNotice(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <Pencil className="h-3 w-3" />
              編輯
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3 rounded-xl bg-white p-3.5">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="招牌名稱 / 稱呼"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="聯絡電話"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
            <input
              type="text"
              value={lineContact}
              onChange={(e) => setLineContact(e.target.value)}
              placeholder="LINE ID"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
            />
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-600">
              服務分類
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_CATEGORIES.map((cat) => {
                const active = categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                      active
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    )}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600">
                服務地區
              </span>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px]"
              >
                {SERVICE_AREA_GROUPS.map((g) => (
                  <option key={g.city} value={g.city}>
                    {g.city}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1">
              {currentCityGroup.districts.map((district) => {
                const full = `${currentCityGroup.city}${district}`;
                const active = serviceAreas.includes(full);
                return (
                  <button
                    key={full}
                    type="button"
                    onClick={() => toggleArea(full)}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[11px]",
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

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-xs text-slate-500"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "儲存中..." : "儲存名片"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <h2 className="text-base font-bold text-slate-900">{name}</h2>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <span
                key={cat}
                className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {getCategoryLabel(cat)}
              </span>
            ))}
            {serviceAreas.map((area) => (
              <span
                key={area}
                className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
              >
                {area}
              </span>
            ))}
          </div>
          <div className="text-xs text-slate-600">
            {phone && <div>電話：{phone}</div>}
            {lineContact && <div>LINE：{lineContact}</div>}
          </div>

          <div className="border-t border-emerald-200/70 pt-2.5">
            {confirmUnclaim ? (
              <div className="space-y-2 rounded-xl bg-white p-3">
                <p className="text-xs leading-relaxed text-slate-700">
                  確定要<strong>解除認領綁定</strong>嗎？名片與熟人歷史口碑會保留並退回「待認領」狀態，你的帳號將不再綁定此名片。
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmUnclaim(false)}
                    className="rounded-lg px-3 py-1 text-xs text-slate-500"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleUnclaim}
                    className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {isPending ? "處理中..." : "確認解除認領"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmUnclaim(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600"
              >
                <Unlink className="h-3 w-3" />
                解除認領綁定（退回待認領狀態）
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

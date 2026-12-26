"use client";

import { useState, useTransition } from "react";
import { EndorsementTier } from "@prisma/client";
import { SERVICE_AREA_GROUPS } from "@/lib/taxonomy";
import type { PocketListItemDTO } from "@/server/dto/provider.dto";
import {
  createProxyProviderAction,
  updatePocketEntryAction,
} from "@/app/(main)/pocket/actions";
import { CategorySelector } from "@/components/ui/category-selector";
import { cn } from "@/lib/utils";

function detectInitialCity(areas: string[]): string {
  const first = areas[0];
  if (first) {
    const matched = SERVICE_AREA_GROUPS.find((g) => first.startsWith(g.city));
    if (matched) return matched.city;
  }
  return SERVICE_AREA_GROUPS[0].city;
}

export function ProxyProviderForm({
  editItem,
  onSuccess,
}: {
  editItem?: PocketListItemDTO;
  onSuccess: (mergedExisting: boolean) => void;
  onCancel?: () => void;
}) {
  const isEditMode = Boolean(editItem);
  const canEditProviderInfo =
    !editItem ||
    (editItem.provider.claimStatus === "UNCLAIMED" &&
      editItem.provider.isCreatedByMe);

  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(editItem?.provider.name ?? "");
  const [phone, setPhone] = useState(editItem?.provider.phone ?? "");
  const [lineContact, setLineContact] = useState(
    editItem?.provider.lineContact ?? ""
  );
  const [categories, setCategories] = useState<string[]>(
    editItem?.provider.categories ?? []
  );
  const [selectedCity, setSelectedCity] = useState<string>(() =>
    detectInitialCity(editItem?.provider.serviceAreas ?? [])
  );
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    editItem?.provider.serviceAreas ?? []
  );
  const [tier, setTier] = useState<EndorsementTier>(
    editItem?.tier ?? EndorsementTier.PERSONALLY_HIRED
  );
  const [comment, setComment] = useState(editItem?.comment ?? "");
  const [error, setError] = useState<string | null>(null);

  const currentCityGroup =
    SERVICE_AREA_GROUPS.find((g) => g.city === selectedCity) ??
    SERVICE_AREA_GROUPS[0];

  function toggleArea(area: string) {
    setServiceAreas((prev) =>
      prev.includes(area)
        ? prev.filter((item) => item !== area)
        : [...prev, area]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      if (editItem) {
        const res = await updatePocketEntryAction(
          canEditProviderInfo
            ? {
                endorsementId: editItem.endorsementId,
                name,
                phone,
                lineContact,
                categories,
                serviceAreas,
                tier,
                comment,
              }
            : {
                endorsementId: editItem.endorsementId,
                tier,
                comment,
              }
        );

        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSuccess(false);
        return;
      }

      const res = await createProxyProviderAction({
        name,
        phone,
        lineContact,
        categories,
        serviceAreas,
        tier,
        comment,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onSuccess(res.data.mergedExisting);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isEditMode && !canEditProviderInfo && (
        <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
          {editItem?.provider.claimStatus === "CLAIMED"
            ? "師傅已認領此名片，基本資料由師傅本人維護；你可以在下方修改推薦程度與評語。"
            : "此名片由其他熟人建立，你可以在下方修改自己的推薦程度與評語。"}
        </div>
      )}

      {canEditProviderInfo && (
        <>
          {/* Name */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              師傅稱呼 / 招牌名稱 *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例：陳師傅 - 竹北水電"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </div>

          {/* Categories */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              服務分類（可複選或自訂）*
            </label>
            <CategorySelector value={categories} onChange={setCategories} />
          </div>

          {/* Service Areas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                服務地區（可複選）*
              </label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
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
                const fullArea = `${currentCityGroup.city}${district}`;
                const active = serviceAreas.includes(fullArea);
                return (
                  <button
                    key={fullArea}
                    type="button"
                    onClick={() => toggleArea(fullArea)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition",
                      active
                        ? "border-teal-700 bg-teal-50 font-semibold text-teal-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    )}
                  >
                    {district}
                  </button>
                );
              })}
            </div>

            {serviceAreas.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                  >
                    {area}
                    <button
                      type="button"
                      onClick={() => toggleArea(area)}
                      className="text-teal-600 hover:text-teal-900"
                      aria-label={`移除 ${area}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Contact (Optional — falls back to referrer-mediated intro) */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  聯絡電話（選填）
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912-345-678"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  LINE ID（選填）
                </label>
                <input
                  type="text"
                  value={lineContact}
                  onChange={(e) => setLineContact(e.target.value)}
                  placeholder="不知道可留空"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              有填寫可讓熟人一鍵聯絡；若暫時不知道可留空，屆時將通知你協助牽線介紹。
            </p>
          </div>
        </>
      )}

      {/* Tier */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-700">
          推薦程度 *
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTier(EndorsementTier.PERSONALLY_HIRED)}
            className={cn(
              "rounded-xl border p-2.5 text-left transition",
              tier === EndorsementTier.PERSONALLY_HIRED
                ? "border-teal-700 bg-teal-50"
                : "border-slate-200 bg-white"
            )}
          >
            <div className="text-xs font-bold text-slate-900">親自雇用過</div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              高信任權重・享完整感謝點
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTier(EndorsementTier.ACQUAINTANCE_ONLY)}
            className={cn(
              "rounded-xl border p-2.5 text-left transition",
              tier === EndorsementTier.ACQUAINTANCE_ONLY
                ? "border-teal-700 bg-teal-50"
                : "border-slate-200 bg-white"
            )}
          >
            <div className="text-xs font-bold text-slate-900">認識但未雇用</div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              親友介紹或熟識口碑
            </div>
          </button>
        </div>
      </div>

      {/* Comment */}
      <div className="space-y-1">
        <label className="block text-xs font-semibold text-slate-700">
          一句話推薦評語 *
        </label>
        <textarea
          required
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="例：修漏水很細心、報價透明不亂加價"
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-12 w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
      >
        {isPending
          ? "儲存中..."
          : isEditMode
            ? "儲存變更"
            : "加入我的口袋名單"}
      </button>
    </form>
  );
}

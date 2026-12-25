import { z } from "zod";
import { EndorsementTier } from "@prisma/client";
import {
  isValidCategory,
  isValidServiceArea,
  normalizeCategoryValue,
} from "@/lib/taxonomy";

const categoriesFieldSchema = z
  .array(z.string().transform(normalizeCategoryValue))
  .min(1, "請至少選擇或輸入 1 個服務分類")
  .max(6, "最多選擇 6 個服務分類")
  .transform((arr) => Array.from(new Set(arr)))
  .refine(
    (arr) => arr.every(isValidCategory),
    "自訂分類名稱需為 2–20 字"
  );

export const createProxyProviderSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "請輸入師傅名稱或稱呼（至少 2 字）")
      .max(50, "名稱最多 50 字"),
    phone: z.string().trim().max(30, "電話格式過長").optional().default(""),
    lineContact: z
      .string()
      .trim()
      .max(60, "LINE ID 過長")
      .optional()
      .default(""),
    categories: categoriesFieldSchema,
    serviceAreas: z
      .array(z.string())
      .min(1, "請至少選擇 1 個服務地區")
      .refine((arr) => arr.every(isValidServiceArea), "包含無效的服務地區"),
    tier: z.nativeEnum(EndorsementTier),
    comment: z
      .string()
      .trim()
      .min(4, "請用一句話簡述推薦原因（至少 4 字）")
      .max(200, "推薦評語最多 200 字"),
  })
  .refine((data) => Boolean(data.phone || data.lineContact), {
    message: "電話與 LINE ID 請至少填寫一項",
    path: ["phone"],
  });

export const updateEndorsementSchema = z.object({
  endorsementId: z.string().min(1),
  tier: z.nativeEnum(EndorsementTier),
  comment: z
    .string()
    .trim()
    .min(4, "推薦評語至少 4 字")
    .max(200, "推薦評語最多 200 字"),
});

export const updatePocketEntrySchema = z
  .object({
    endorsementId: z.string().min(1),
    tier: z.nativeEnum(EndorsementTier),
    comment: z
      .string()
      .trim()
      .min(4, "推薦評語至少 4 字")
      .max(200, "推薦評語最多 200 字"),
    name: z
      .string()
      .trim()
      .min(2, "請輸入師傅名稱或稱呼（至少 2 字）")
      .max(50, "名稱最多 50 字")
      .optional(),
    phone: z.string().trim().max(30, "電話格式過長").optional(),
    lineContact: z.string().trim().max(60, "LINE ID 過長").optional(),
    categories: categoriesFieldSchema.optional(),
    serviceAreas: z
      .array(z.string())
      .min(1, "請至少選擇 1 個服務地區")
      .refine((arr) => arr.every(isValidServiceArea), "包含無效的服務地區")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.phone === undefined && data.lineContact === undefined) {
        return true;
      }
      return Boolean(data.phone || data.lineContact);
    },
    {
      message: "電話與 LINE ID 請至少填寫一項",
      path: ["phone"],
    }
  );

export const updateClaimedProviderSchema = z
  .object({
    providerId: z.string().min(1),
    name: z.string().trim().min(2, "名稱至少 2 字").max(50),
    phone: z.string().trim().max(30).optional().default(""),
    lineContact: z.string().trim().max(60).optional().default(""),
    categories: categoriesFieldSchema,
    serviceAreas: z
      .array(z.string())
      .min(1, "請至少選擇 1 個服務地區")
      .refine((arr) => arr.every(isValidServiceArea), "包含無效的服務地區"),
  })
  .refine((data) => Boolean(data.phone || data.lineContact), {
    message: "電話與 LINE ID 請至少填寫一項",
    path: ["phone"],
  });

export type CreateProxyProviderInput = z.infer<typeof createProxyProviderSchema>;
export type UpdateEndorsementInput = z.infer<typeof updateEndorsementSchema>;
export type UpdatePocketEntryInput = z.infer<typeof updatePocketEntrySchema>;
export type UpdateClaimedProviderInput = z.infer<typeof updateClaimedProviderSchema>;

export const upsertSelfExpertSchema = z
  .object({
    name: z.string().trim().max(50, "名稱最多 50 字").optional().default(""),
    phone: z.string().trim().max(30).optional().default(""),
    lineContact: z.string().trim().max(60).optional().default(""),
    categories: categoriesFieldSchema,
    serviceAreas: z
      .array(z.string())
      .min(1, "請至少選擇 1 個服務地區")
      .refine((arr) => arr.every(isValidServiceArea), "包含無效的服務地區"),
  })
  .refine((data) => Boolean(data.phone || data.lineContact), {
    message: "電話與 LINE ID 請至少填寫一項，方便熟人聯絡",
    path: ["phone"],
  });

export type UpsertSelfExpertInput = z.infer<typeof upsertSelfExpertSchema>;

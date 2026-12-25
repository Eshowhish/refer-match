import { z } from "zod";
import { EndorsementTier } from "@prisma/client";
import {
  isValidCategory,
  isValidServiceArea,
  normalizeCategoryValue,
} from "@/lib/taxonomy";

export const createRequestCardSchema = z.object({
  category: z
    .string()
    .transform(normalizeCategoryValue)
    .refine(isValidCategory, "請選擇分類或輸入 2–20 字的自訂服務分類"),
  serviceArea: z
    .string()
    .refine(isValidServiceArea, "請選擇有效的服務地區"),
  description: z
    .string()
    .trim()
    .min(6, "請簡述需求狀況（至少 6 字，方便朋友判斷適合的師傅）")
    .max(300, "需求說明最多 300 字"),
});

export const recommendExistingForRequestSchema = z.object({
  shareToken: z.string().min(1),
  providerId: z.string().min(1),
  viaUserId: z.string().optional(),
});

export const recommendNewForRequestSchema = z
  .object({
    shareToken: z.string().min(1),
    viaUserId: z.string().optional(),
    name: z
      .string()
      .trim()
      .min(2, "請輸入師傅名稱或稱呼（至少 2 字）")
      .max(50, "名稱最多 50 字"),
    phone: z.string().trim().max(30).optional().default(""),
    lineContact: z.string().trim().max(60).optional().default(""),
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

export type CreateRequestCardInput = z.infer<typeof createRequestCardSchema>;
export type RecommendExistingForRequestInput = z.infer<
  typeof recommendExistingForRequestSchema
>;
export type RecommendNewForRequestInput = z.infer<
  typeof recommendNewForRequestSchema
>;

export const selfPitchForRequestSchema = z.object({
  shareToken: z.string().min(1),
  pitch: z
    .string()
    .trim()
    .min(4, "請簡短說明你的專長或可配合時間（至少 4 字）")
    .max(200, "自薦說明最多 200 字"),
  phone: z.string().trim().max(30).optional().default(""),
  lineContact: z.string().trim().max(60).optional().default(""),
});

export type SelfPitchForRequestInput = z.infer<
  typeof selfPitchForRequestSchema
>;

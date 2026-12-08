import { z } from "zod";

export const PRIVATE_FLAG_REASONS = [
  "臨時坐地起價或報價與事前差異過大",
  "施工品質不佳或未解決問題",
  "無故爽約、嚴重遲到或態度不佳",
  "其他不愉快的合作經驗",
] as const;

export const submitFeedbackSchema = z
  .object({
    passCode: z.string().min(1),
    isPositive: z.boolean(),
    publicComment: z.string().trim().max(200, "好評內容最多 200 字").optional(),
    privateFlagReason: z
      .string()
      .trim()
      .max(200, "回報原因最多 200 字")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isPositive) {
      if (!data.publicComment || data.publicComment.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["publicComment"],
          message: "請輸入一句公開好評（至少 4 字）",
        });
      }
    } else {
      if (!data.privateFlagReason || data.privateFlagReason.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["privateFlagReason"],
          message: "請選擇或填寫私密踩雷原因（至少 4 字）",
        });
      }
    }
  });

export type SubmitFeedbackInput = z.infer<typeof submitFeedbackSchema>;

"use client";

import liff from "@line/liff";

let runtimeLiffId: string | null = null;

export function setRuntimeLiffId(id: string | null) {
  runtimeLiffId = id?.trim() || null;
}

export function getLiffId(): string | null {
  if (runtimeLiffId) return runtimeLiffId;
  const envId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
  return envId ? envId : null;
}

export function buildShareUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const liffId = getLiffId();
  if (liffId) {
    return `https://liff.line.me/${liffId}${normalizedPath}`;
  }
  if (typeof window !== "undefined") {
    return `${window.location.origin}${normalizedPath}`;
  }
  return normalizedPath;
}

function canUseShareTargetPicker(): boolean {
  try {
    return (
      Boolean(getLiffId()) &&
      liff.isInClient() &&
      liff.isApiAvailable("shareTargetPicker")
    );
  } catch {
    return false;
  }
}

export async function shareRequestCardViaLine(params: {
  shareToken: string;
  categoryLabel: string;
  serviceArea: string;
  description: string;
  viaUserId?: string;
}): Promise<"liff" | "web"> {
  const path = params.viaUserId
    ? `/r/${params.shareToken}?via=${encodeURIComponent(params.viaUserId)}`
    : `/r/${params.shareToken}`;
  const url = buildShareUrl(path);

  if (canUseShareTargetPicker()) {
    try {
      await liff.shareTargetPicker([
        {
          type: "flex",
          altText: `熟人求推薦卡：在${params.serviceArea}找「${params.categoryLabel}」好師傅`,
          contents: {
            type: "bubble",
            header: {
              type: "box",
              layout: "vertical",
              backgroundColor: "#0f766e",
              paddingAll: "16px",
              contents: [
                {
                  type: "text",
                  text: "ReferMatch 熟人求推薦卡",
                  color: "#ccfbf1",
                  size: "xs",
                  weight: "bold",
                },
                {
                  type: "text",
                  text: `找「${params.categoryLabel}」好師傅`,
                  color: "#ffffff",
                  size: "lg",
                  weight: "bold",
                  margin: "sm",
                },
              ],
            },
            body: {
              type: "box",
              layout: "vertical",
              spacing: "sm",
              contents: [
                {
                  type: "text",
                  text: `📍 服務地區：${params.serviceArea}`,
                  size: "sm",
                  color: "#0f766e",
                  weight: "bold",
                },
                {
                  type: "text",
                  text: params.description,
                  size: "sm",
                  color: "#334155",
                  wrap: true,
                },
              ],
            },
            footer: {
              type: "box",
              layout: "vertical",
              contents: [
                {
                  type: "button",
                  style: "primary",
                  color: "#0f766e",
                  action: {
                    type: "uri",
                    label: "推薦師傅 / 幫轉傳給朋友",
                    uri: url,
                  },
                },
              ],
            },
          },
        },
      ]);
      return "liff";
    } catch {
      // Fall through to standard web LINE share intent
    }
  }

  const text = `幫個忙！我最近在「${params.serviceArea}」想找【${params.categoryLabel}】的好師傅：${params.description}\n有認識推薦的師傅可以直接點這裡填寫或幫我轉傳：\n${url}`;
  window.open(
    `https://line.me/R/msg/text/?${encodeURIComponent(text)}`,
    "_blank",
    "noopener,noreferrer"
  );
  return "web";
}

export async function shareFriendInviteViaLine(params: {
  userId: string;
  displayName?: string;
}): Promise<"liff" | "web"> {
  const url = buildShareUrl(`/invite/${params.userId}`);
  const sender = params.displayName || "我";

  if (canUseShareTargetPicker()) {
    try {
      await liff.shareTargetPicker([
        {
          type: "flex",
          altText: `${sender} 邀請你加入 ReferMatch 熟人圈，互通好師傅口袋名單！`,
          contents: {
            type: "bubble",
            header: {
              type: "box",
              layout: "vertical",
              backgroundColor: "#0f766e",
              paddingAll: "16px",
              contents: [
                {
                  type: "text",
                  text: "ReferMatch 熟人好友邀請",
                  color: "#ccfbf1",
                  size: "xs",
                  weight: "bold",
                },
                {
                  type: "text",
                  text: "一起互通口袋好師傅名單",
                  color: "#ffffff",
                  size: "md",
                  weight: "bold",
                  margin: "sm",
                },
              ],
            },
            body: {
              type: "box",
              layout: "vertical",
              contents: [
                {
                  type: "text",
                  text: `${sender} 邀請你成為熟人好友！加入後就能搜尋彼此與二度好友親自背書的水電、冷氣、清潔等在地好師傅，不再怕踩雷。`,
                  size: "sm",
                  color: "#334155",
                  wrap: true,
                },
              ],
            },
            footer: {
              type: "box",
              layout: "vertical",
              contents: [
                {
                  type: "button",
                  style: "primary",
                  color: "#0f766e",
                  action: {
                    type: "uri",
                    label: "接受邀請，互通口袋名單",
                    uri: url,
                  },
                },
              ],
            },
          },
        },
      ]);
      return "liff";
    } catch {
      // Fall through to standard web LINE share intent
    }
  }

  const text = `${sender} 邀請你加入 ReferMatch 熟人圈，一起互通我們合作過的好師傅口袋名單：\n${url}`;
  window.open(
    `https://line.me/R/msg/text/?${encodeURIComponent(text)}`,
    "_blank",
    "noopener,noreferrer"
  );
  return "web";
}

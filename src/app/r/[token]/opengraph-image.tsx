import { ImageResponse } from "next/og";
import { requestCardService } from "@/server/services/request-card.service";
import { getCategoryLabel } from "@/lib/taxonomy";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadNotoSansTCSubset(text: string): Promise<ArrayBuffer | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@700&text=${encodeURIComponent(text)}`;
    const cssRes = await fetch(cssUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
      },
    });
    clearTimeout(timer);
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src: url\(([^)]+)\) format\('(opentype|truetype)'\)/);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1]);
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const card = await requestCardService.getPublicRequestCard(token);

  const categoryLabel = card ? getCategoryLabel(card.category) : "在地服務";
  const areaLabel = card?.serviceArea ?? "台灣";
  const seekerLabel = card?.seeker.displayName ?? "熟人好友";
  const headline = `${seekerLabel} 正在找值得信賴的好師傅`;
  const badgeText = "熟人求推薦卡";
  const footerLeft = "點擊直接推薦認識的師傅，或幫轉傳給朋友";
  const footerRight = "免下載 App";

  const combinedText = `${categoryLabel}${areaLabel}${headline}${badgeText}${footerLeft}${footerRight}ReferMatchR`;
  const fontData = await loadNotoSansTCSubset(combinedText);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "linear-gradient(135deg, #0f766e 0%, #115e59 60%, #134e4a 100%)",
          padding: "56px 64px",
          color: "#ffffff",
          fontFamily: fontData ? '"Noto Sans TC", sans-serif' : "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                backgroundColor: "#ffffff",
                color: "#0f766e",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 32,
                fontWeight: 800,
              }}
            >
              R
            </div>
            <span>ReferMatch</span>
          </div>
          <div
            style={{
              backgroundColor: "rgba(255,255,255,0.18)",
              padding: "10px 24px",
              borderRadius: 999,
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            {badgeText}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              display: "flex",
              gap: "14px",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            <span
              style={{
                backgroundColor: "#ffffff",
                color: "#0f766e",
                padding: "8px 22px",
                borderRadius: 12,
              }}
            >
              {categoryLabel}
            </span>
            <span
              style={{
                backgroundColor: "rgba(255,255,255,0.2)",
                color: "#ffffff",
                padding: "8px 22px",
                borderRadius: 12,
              }}
            >
              {areaLabel}
            </span>
          </div>
          <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.25 }}>
            {headline}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.25)",
            paddingTop: "24px",
            fontSize: 24,
            color: "#ccfbf1",
          }}
        >
          <span>{footerLeft}</span>
          <span>{footerRight}</span>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fontData
        ? {
            fonts: [
              {
                name: "Noto Sans TC",
                data: fontData,
                weight: 700,
                style: "normal",
              },
            ],
          }
        : {}),
    }
  );
}

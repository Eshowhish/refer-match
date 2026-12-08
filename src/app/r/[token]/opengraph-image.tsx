import { ImageResponse } from "next/og";
import { requestCardService } from "@/server/services/request-card.service";
import { getCategoryLabel } from "@/lib/taxonomy";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const card = await requestCardService.getPublicRequestCard(token);

  const categoryLabel = card ? getCategoryLabel(card.category) : "Local Service";
  const areaLabel = card?.serviceArea ?? "Taiwan";
  const seekerLabel = card?.seeker.displayName ?? "ReferMatch";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0f766e 0%, #115e59 60%, #134e4a 100%)",
          padding: "56px 64px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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
              fontWeight: 600,
            }}
          >
            Trusted Referral Request
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", gap: "14px", fontSize: 28, fontWeight: 600 }}>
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
          <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.25 }}>
            {seekerLabel} is looking for a trusted pro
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
          <span>Tap to recommend a pro or forward to a friend</span>
          <span>No App Required</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

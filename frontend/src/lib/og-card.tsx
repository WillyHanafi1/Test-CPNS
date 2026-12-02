import { ImageResponse } from "next/og";

export interface OgCardProps {
  badge: string;
  headline: string;
  accentLine: string;
  subtitle: string;
  pills: string[];
}

export function createOgCard({
  badge,
  headline,
  accentLine,
  subtitle,
  pills,
}: OgCardProps) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#f7f9fc",
          backgroundImage:
            "radial-gradient(circle at 90% 10%, #e0e7ff 0%, rgba(247,249,252,0) 55%)",
          color: "#172033",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                backgroundColor: "#4f46e5",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 26,
                fontWeight: 800,
              }}
            >
              TO
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
              <span style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>
                TOCPNS
              </span>
              <span style={{ fontSize: 36, fontWeight: 800, color: "#4f46e5" }}>
                .
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: "#eef0ff",
              border: "1px solid #c7cdfc",
              color: "#4338ca",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {badge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 58,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: -1.5,
            }}
          >
            <span>{headline}</span>
            <span style={{ color: "#4f46e5" }}>{accentLine}</span>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 25,
              lineHeight: 1.45,
              color: "#526078",
              maxWidth: 960,
            }}
          >
            {subtitle}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 24,
            borderTop: "1px solid #dbe2ed",
          }}
        >
          <div style={{ display: "flex", gap: 12 }}>
            {pills.map((pill) => (
              <div
                key={pill}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: 10,
                  backgroundColor: "#ffffff",
                  border: "1px solid #dbe2ed",
                  color: "#172033",
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {pill}
              </div>
            ))}
          </div>
          <span
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "#4f46e5",
            }}
          >
            tocpns.my.id
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}

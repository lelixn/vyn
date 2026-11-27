import { ImageResponse } from "next/og";

export const alt = "VYN — Discover. Collect. Create.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F7F5F1",
          color: "#171714",
          padding: "68px 80px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "58px",
              height: "58px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#E4573D",
              color: "#F7F5F1",
              fontSize: "30px",
              fontWeight: 700,
            }}
          >
            V
          </div>
          <div style={{ fontSize: "42px", fontWeight: 700, letterSpacing: "-4px" }}>VYN</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: "78px", lineHeight: 1.02, fontWeight: 700, letterSpacing: "-4px" }}>
            <span>Discover. Collect.</span>
            <span>Create.</span>
          </div>
          <div style={{ fontSize: "24px", color: "#1F6F63" }}>
            A visual discovery workspace for designers, artists and curious minds.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}

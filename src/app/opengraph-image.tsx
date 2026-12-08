import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { portrait } from "@/components/dot-stage/shapes";

export const alt =
  "Nate Hanson, product designer, engineer, and founder, beside his portrait drawn in dots";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PORTRAIT_SIZE = 590;

/** The homepage portrait, drawn by the same code, as an SVG Satori can place. */
function portraitSvg() {
  const shape = portrait(false);
  const out = new Float32Array(4);
  let dots = "";
  for (let i = 0; i < shape.count; i++) {
    shape.place(i, 0, out);
    const [x, y, r] = Array.from(out, (value) => (value * 1000).toFixed(1));
    if (Number(r) > 0.3) dots += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="${PORTRAIT_SIZE}" height="${PORTRAIT_SIZE}" fill="#141414">${dots}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export default async function OpengraphImage() {
  const [medium, regular] = await Promise.all([
    readFile(join(process.cwd(), "src/app/_og/Mona-Medium.ttf")),
    readFile(join(process.cwd(), "src/app/_og/Mona-Regular.ttf")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          justifyContent: "space-between",
          background: "#fafafa",
          color: "#141414",
          fontFamily: "Mona",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 600,
            padding: "64px 0 64px 72px",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, fontWeight: 500 }}>
            Nate Hanson
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 58,
              fontWeight: 500,
              lineHeight: 1.08,
              letterSpacing: "-0.028em",
            }}
          >
            Product designer, engineer, and founder.
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#6a6a6a" }}>
            natemhanson.com
          </div>
        </div>
        {/* Rendered to a PNG by Satori, so alt is inert: the card's alt text is
            the exported `alt` above. */}
        <img
          alt=""
          src={portraitSvg()}
          width={PORTRAIT_SIZE}
          height={PORTRAIT_SIZE}
          style={{ marginTop: 40, marginLeft: -20 }}
        />
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Mona", data: medium, style: "normal", weight: 500 },
        { name: "Mona", data: regular, style: "normal", weight: 400 },
      ],
    },
  );
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getForecast } from "@/shared/api/server";
import { rosette } from "@/shared/lib/guilloche";

export const dynamic = "force-dynamic";
export const alt = "Lottery2Day: the sealed forecast for the next Thai lottery draw";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FONT = "assets/Chonburi-Regular.ttf";

/** The current ticket as a picture, so that a shared link shows the real forecast. */
export default async function OpenGraphImage() {
  const [forecast, font] = await Promise.all([getForecast(), readFile(join(process.cwd(), FONT))]);
  const digits = [...(forecast.picks.consensus?.first?.[0] ?? "")];
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        background: "#f8f0fc",
        color: "#371247",
        fontFamily: "Chonburi",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 56 }}>Thai lottery forecast</div>
        <div style={{ fontSize: 28, marginTop: 12 }}>
          A game, not advice. Not connected with the lottery.
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {digits.map((digit, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              width: 170,
              height: 190,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              viewBox="-115 -115 230 230"
              width={218}
              height={218}
              style={{ position: "absolute", left: -24, top: -14 }}
            >
              {rosette(forecast.consensus.first?.[index] ?? [], { radius: 100 }).map((path) => (
                <path key={path} d={path} fill="none" stroke="#c99be0" strokeWidth={1} />
              ))}
            </svg>
            <div style={{ fontSize: 130 }}>{digit}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 40 }}>
        <div>{forecast.target_date}</div>
        <div>lottery2day.com</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Chonburi", data: font, weight: 400 }] },
  );
}

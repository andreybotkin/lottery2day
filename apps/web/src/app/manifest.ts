import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lottery2Day",
    short_name: "Lottery2Day",
    description: "A game, not a recommendation to buy tickets. Not connected with the lottery.",
    start_url: "/",
    display: "standalone",
    background_color: "#eee1f4",
    theme_color: "#7d2fa0",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

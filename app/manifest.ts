import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CardTracker — Credit Card Benefits & Optimizer",
    short_name: "CardTracker",
    description:
      "Offline-first credit card benefits, transfer partners, transfer bonuses, and spend optimizer.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#18181b",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}


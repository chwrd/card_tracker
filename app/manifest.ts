import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "howcard — Credit Card Benefits & Optimizer",
    short_name: "howcard",
    description:
      "Offline-first credit card benefits, transfer partners, transfer bonuses, and spend optimizer.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#090a0c",
    theme_color: "#090a0c",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "My Cards",
        short_name: "Cards",
        description: "View your wallet cards and annual fee break-even",
        url: "/cards",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Benefit Calendar",
        short_name: "Calendar",
        description: "Track monthly, quarterly, and annual statement credits",
        url: "/calendar",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Spend Optimizer",
        short_name: "Optimizer",
        description: "Find the best card for every spend category",
        url: "/optimizer",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Transfer Partners",
        short_name: "Transfers",
        description: "Explore airline & hotel transfer partners and bonuses",
        url: "/transfer-partners",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}

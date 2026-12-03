import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/lib/config/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_CONFIG.appName,
    short_name: APP_CONFIG.appName,
    description:
      "Exclusive, event-gated matchmaking community for Indian weddings",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#7A1C24",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}

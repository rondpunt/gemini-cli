import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GeminiHub",
    short_name: "GeminiHub",
    description: "Full-stack Gemini workspace with spaces, multimodal chat, and Firebase sync.",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0b",
    theme_color: "#7c3aed",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}

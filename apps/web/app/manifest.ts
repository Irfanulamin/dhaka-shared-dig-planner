import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Oligoli, shared roadwork planner", short_name: "Oligoli", description: "See who is working on your road in Bangladesh, and until when.",
    start_url: "/map", scope: "/", display: "standalone", lang: "en", background_color: "#ffffff", theme_color: "#ffffff", categories: ["navigation", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/monochrome-512.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
    shortcuts: [{ name: "My desk", url: "/login", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }, { name: "Ask the AI", url: "/ask", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}

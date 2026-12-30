import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Bangladesh Shared Dig Planner", short_name: "Dig Planner", description: "See who is digging your road in Bangladesh, and until when.",
    start_url: "/map", scope: "/", display: "standalone", lang: "en", background_color: "#f8fcf9", theme_color: "#f8fcf9", categories: ["navigation", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/monochrome-512.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
    shortcuts: [{ name: "My desk", url: "/login", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }, { name: "Ask about a road", url: "/ask", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}

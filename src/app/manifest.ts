import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest { return { name: "YAG LUX", short_name: "YAG LUX", start_url: "/", display: "standalone", background_color: "#090909", theme_color: "#090909", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }] }; }

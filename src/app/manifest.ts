import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PeerCare — Ruang Cerita Aman Kampus",
    short_name: "PeerCare",
    description:
      "Ruang dukungan sebaya anonim untuk mahasiswa, lengkap dengan skrining singkat dan jalur bantuan profesional.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#1f4e46",
  };
}

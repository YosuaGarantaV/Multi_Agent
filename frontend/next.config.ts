import type { NextConfig } from "next";

// Static export: hasil build (frontend/out) disajikan langsung oleh FastAPI (satu server,
// port sama seperti sebelumnya). API dipanggil relative-path -> same origin, tanpa CORS.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;

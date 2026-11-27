import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV !== "production";
const localObjectStore = isDevelopment ? ["http://localhost:9000"] : [];

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  ...(isDevelopment ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""} https://accounts.google.com`,
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: https:${localObjectStore.length ? ` ${localObjectStore.join(" ")}` : ""}`,
      "font-src 'self' data:",
      `connect-src 'self' https://accounts.google.com${localObjectStore.length ? ` ${localObjectStore.join(" ")}` : ""}`,
      "frame-src https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // Native modules must stay external to the server bundle so webpack does not
  // try to parse their platform-specific .node binaries.
  serverExternalPackages: ["sharp", "@imgly/background-removal-node"],
  outputFileTracingRoot: process.cwd(),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.cloudinary.com" },
      { protocol: "http", hostname: "localhost", port: "9000" },
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "**.amazonaws.com" },
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    // Auth.js still links to /auth/error. The notice now lives inside sign-in so
    // the project stays under the Vercel Hobby function limit.
    return [{ source: "/auth/error", destination: "/auth/signin" }];
  },
};

export default nextConfig;

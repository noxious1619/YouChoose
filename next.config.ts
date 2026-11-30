import type { NextConfig } from "next";

function getSupabaseOrigin(): string | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

function buildSecurityHeaders() {
  const isProd = process.env.NODE_ENV === "production";
  const supabaseOrigin = getSupabaseOrigin();

  const scriptSrc = ["'self'", "'unsafe-inline'"];
  if (!isProd) {
    scriptSrc.push("'unsafe-eval'");
  }

  const imgSrc = new Set<string>(["'self'", "data:", "blob:", "https://i.ytimg.com"]);
  const connectSrc = new Set<string>(["'self'"]);

  if (supabaseOrigin) {
    imgSrc.add(supabaseOrigin);
    connectSrc.add(supabaseOrigin);
  }

  if (!isProd) {
    imgSrc.add("http://127.0.0.1:54321");
    imgSrc.add("http://localhost:54321");
    connectSrc.add("http://127.0.0.1:54321");
    connectSrc.add("ws://127.0.0.1:54321");
    connectSrc.add("http://localhost:54321");
    connectSrc.add("ws://localhost:54321");
  }

  // Matches docs/05 §6.2 CSP directives (YouTube facade + Supabase storage/auth only).
  const cspDirectives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${Array.from(imgSrc).join(" ")}`,
    "font-src 'self'",
    `connect-src ${Array.from(connectSrc).join(" ")}`,
    "frame-src https://www.youtube-nocookie.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];

  if (isProd) {
    cspDirectives.push("upgrade-insecure-requests");
  }

  const headers = [
    {
      key: "Content-Security-Policy",
      value: cspDirectives.join("; "),
    },
    {
      key: "X-Content-Type-Options",
      value: "nosniff",
    },
    {
      key: "X-Frame-Options",
      value: "DENY",
    },
    {
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];

  if (isProd) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders(),
      },
    ];
  },
};

export default nextConfig;

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "VYN — Discover. Collect. Create.", template: "%s" },
  description: "VYN is a visual discovery workspace for designers, artists and curious minds.",
  applicationName: "VYN",
  keywords: ["VYN", "visual discovery", "creative workspace", "moodboards", "design tools", "sticker studio"],
  authors: [{ name: "VYN" }],
  creator: "VYN",
  publisher: "VYN",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "VYN — Discover. Collect. Create.",
    description: "Collect visual references, organize ideas and make original work in VYN.",
    siteName: "VYN",
    type: "website",
    locale: "en_US",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "VYN — Discover. Collect. Create." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "VYN — Discover. Collect. Create.",
    description: "A visual discovery workspace for designers, artists and curious minds.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0B" },
  ],
};

const themeScript = `
(function(){
  try {
    var stored = localStorage.getItem('forma-theme');
    var theme = stored || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
  } catch (e) { document.documentElement.dataset.theme = 'light'; }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="min-h-[70vh]">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}

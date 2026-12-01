import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "The Founder Files",
  description: "A one-day startup simulation. 12 startups, 100 students, one Saturday.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#06060a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        {/* Soft fixed colour wash so the glass always has something to refract */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              "radial-gradient(45vmax 45vmax at 100% 0%, rgb(0 122 255 / var(--ambient)), transparent 70%), radial-gradient(40vmax 40vmax at 0% 60%, rgb(175 82 222 / var(--ambient)), transparent 70%), radial-gradient(36vmax 36vmax at 70% 100%, rgb(255 149 0 / calc(var(--ambient) * 0.7)), transparent 70%)",
          }}
        />
        {children}
      </body>
    </html>
  );
}

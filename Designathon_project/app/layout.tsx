import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-inter" });
const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-sora" });

export const metadata: Metadata = {
  title: "Empath — AI Persona-Based UX Testing Agent",
  description:
    "Simulates diverse user personas navigating your app, measures friction with HCI models, and produces a prioritized, reviewable UX findings report.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body>
        {/* colour-vision simulation matrices used by the Empathy Lens */}
        <svg width="0" height="0" aria-hidden className="absolute">
          <filter id="empath-protanopia">
            <feColorMatrix type="matrix" values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0" />
          </filter>
          <filter id="empath-deuteranopia">
            <feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0" />
          </filter>
        </svg>
        {children}
      </body>
    </html>
  );
}

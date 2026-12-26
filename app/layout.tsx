import type { Metadata } from "next";
import "./globals.css";
import "./pixel.css";

export const metadata: Metadata = {
  title: "Christmas Unwrapped | Firelight Christmas Party 2026",
  description: "Join a station queue, complete your collection, and follow the live scores.",
  robots: { index: false, follow: false },
  icons: { icon: "/firelight.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

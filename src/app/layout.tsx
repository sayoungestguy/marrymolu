import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Karla } from "next/font/google";
import "./globals.css";

const karla = Karla({ variable: "--font-karla", subsets: ["latin"], weight: ["400", "500", "700"] });
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "MarryMoLu",
  description: "Plan your wedding together: tasks, seating, volunteers and photoshoots in one place.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f4a41" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${karla.variable} ${cormorant.variable} antialiased`}>{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LAUNCH_CONFIG } from "@/config/launch";

export const metadata: Metadata = {
  title: `${LAUNCH_CONFIG.brandName} — Official Website Launch`,
  description: `${LAUNCH_CONFIG.headline}. ${LAUNCH_CONFIG.subtitle}.`,
};

export const viewport: Viewport = {
  themeColor: "#14346d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-[#14346d] text-white selection:bg-[#f5c451]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}

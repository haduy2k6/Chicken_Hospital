import type { Metadata } from "next";
import "./globals.css";

import { Be_Vietnam_Pro } from "next/font/google";

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
  display: "swap",
});


export const metadata: Metadata = {
  title: "Chicken Guy",
  description: "AI-app is support to the patients or doctor ,which would be used to the oral cancer detection",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
     <html className={beVietnam.variable}>
      <body>{children}</body>
  
    </html>
  );
}
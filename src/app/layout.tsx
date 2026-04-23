import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rajasthan RERA Project Search",
  description: "Search Rajasthan RERA projects by district, tehsil, architect, engineer, and CA.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full bg-[#f8f4ea] text-slate-900 antialiased`}
    >
      <body className="min-h-full bg-[#f8f4ea] text-slate-900">{children}</body>
    </html>
  );
}

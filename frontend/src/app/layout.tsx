import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import "./globals.css";

const sans = Libre_Franklin({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Adversarial Debate Fact-Checker",
  description: "Live claim verification through evidence and adversarial debate.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}

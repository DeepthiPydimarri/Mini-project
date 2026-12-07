import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InspectFlow — Multi-Branch Regulatory & Quality Inspection Portal",
  description:
    "Automated username allocation and branch-routed inspection management for General Goods, Food & Beverage, Agricultural, and Medical & Pharma compliance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

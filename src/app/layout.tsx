import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartTaskManager",
  description: "Aufgaben automatisch nach Frist und Wichtigkeit priorisieren",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

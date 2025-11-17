import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Document Editor",
  description: "A simple document editing application",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}

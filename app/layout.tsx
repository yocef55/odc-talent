import { Suspense } from "react";
import type { Metadata } from "next";
import { RoleNavbar } from "../components/RoleNavbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orange Digital Center — Qualification & Matching",
  description: "Plateforme de qualification et de recherche de talents",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="bg-white text-black antialiased">
        <Suspense fallback={<div className="w-full h-14 bg-black border-b-4 border-[#FF7900]" />}>
          <RoleNavbar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
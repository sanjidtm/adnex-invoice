import type { Metadata } from "next";
import "./globals.css";
import { DemoStoreProvider } from "@/context/DemoStoreContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ADNEX Invoice — Persistence & Reports (Milestone 4)",
  description:
    "Original GST invoice generator by ADNEX for Indian small businesses, agencies, and consultants. Milestone 4 preview with SQLite persistence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <DemoStoreProvider>
          <AppShell>{children}</AppShell>
        </DemoStoreProvider>
      </body>
    </html>
  );
}

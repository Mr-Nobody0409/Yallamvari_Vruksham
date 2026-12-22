import type { Metadata } from "next";
import "./globals.css";
import { PrefsProvider } from "@/lib/prefs";

export const metadata: Metadata = {
  title: "Yallamvari Vruksham",
  description: "Private family tree manager",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>
        <PrefsProvider>{children}</PrefsProvider>
      </body>
    </html>
  );
}

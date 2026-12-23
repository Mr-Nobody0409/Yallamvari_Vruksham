import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PrefsProvider } from "@/lib/prefs";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://family-tree-web-zr0i.onrender.com";

const description =
  "A private family tree archive. The owner signs in to keep families, members and verified relationships in one place.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Yallamvari Vruksham — Private family tree",
    template: "%s · Yallamvari Vruksham",
  },
  description,
  applicationName: "Yallamvari Vruksham",
  // The whole app sits behind the owner sign-in, so search engines must stay out.
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Yallamvari Vruksham",
    title: "Yallamvari Vruksham — Private family tree",
    description,
  },
  twitter: {
    card: "summary",
    title: "Yallamvari Vruksham — Private family tree",
    description,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07080c" },
    { media: "(prefers-color-scheme: light)", color: "#f4f7f3" },
  ],
};

// Runs before the first paint. Without it a light-mode owner sees a dark flash
// on every page load, because the saved theme lives in localStorage.
const themeScript = `(function(){try{var raw=localStorage.getItem("ft_prefs");var saved=raw?JSON.parse(raw):null;var t=saved&&(saved.theme==="light"||saved.theme==="dark")?saved.theme:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <PrefsProvider>{children}</PrefsProvider>
      </body>
    </html>
  );
}

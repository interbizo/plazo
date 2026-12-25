import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { ClientLayout } from "@/components/layout/client-layout";
import { AnalyticsScripts } from "@/components/analytics/analytics-scripts";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { getSubdomainFromHostname } from "@/lib/domain";
import { generateDynamicMetadata } from "@/lib/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await generateDynamicMetadata();
  return {
    ...metadata,
    // Tautkan manifest PWA agar Chrome menampilkan opsi "Install Aplikasi".
    manifest: "/manifest.webmanifest",
  };
}

export const viewport: Viewport = {
  themeColor: "#2c71f6",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const host = headersList.get("host") || "";
  const isStorefrontHost = Boolean(getSubdomainFromHostname(host));

  return (
    <html lang="id" className="h-full" data-scroll-behavior="smooth">
      <body className="min-h-full flex flex-col bg-white text-gray-900 overflow-x-clip">
        <AnalyticsScripts />
        <GoogleAnalytics />
        <ClientLayout settings={{}} isStorefrontHost={isStorefrontHost}>
          {children}
        </ClientLayout>
      </body>
    </html>
  );
}

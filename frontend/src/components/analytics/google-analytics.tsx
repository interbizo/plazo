import Script from "next/script";

/**
 * Hook opsional Google Analytics 4 (gtag).
 *
 * Hanya dirender bila `NEXT_PUBLIC_GA_MEASUREMENT_ID` terisi, sehingga build
 * dan runtime tidak error saat ID GA4 belum disiapkan. Variabel NEXT_PUBLIC_*
 * di-inline oleh Next.js saat build.
 */
export function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();

  if (!gaId) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${gaId}');
        `}
      </Script>
    </>
  );
}

/**
 * Domain utilities for multi-tenant subdomain routing.
 *
 * Production: seller1.plazo.id (real subdomain)
 * Development: localhost:3000/store/seller1 (path-based fallback)
 */

const BASE_DOMAIN =
  process.env.NEXT_PUBLIC_BASE_DOMAIN?.split(",")[0]?.trim() ||
  "plazo.id";

const CONFIGURED_BASE_DOMAINS = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ||
  process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
  "plazo.id"
)
  .split(",")
  .map((domain) => domain.trim().toLowerCase())
  .filter(Boolean)
  .sort((a, b) => b.length - a.length);

const RESERVED_SUBDOMAINS = new Set([
  "www",
  "api",
  "admin",
  "mail",
  "smtp",
  "ftp",
  "ns1",
  "ns2",
]);

function getRegisteredDomain(hostname: string): string {
  const parts = hostname.split(".").filter(Boolean);
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join(".");
}

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().split(":")[0].replace(/\.$/, "");
}

export function getSubdomainFromHostname(hostname: string): string | null {
  const normalized = normalizeHostname(hostname);

  if (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    /^\d+\.\d+\.\d+\.\d+$/.test(normalized)
  ) {
    return null;
  }

  const hostParts = normalized.split(".");

  for (const baseDomain of CONFIGURED_BASE_DOMAINS) {
    if (normalized === baseDomain) {
      return null;
    }

    if (!normalized.endsWith(`.${baseDomain}`)) {
      continue;
    }

    const subdomain = normalized.slice(0, -(baseDomain.length + 1));
    if (!subdomain || RESERVED_SUBDOMAINS.has(subdomain)) {
      return null;
    }

    return subdomain;
  }

  if (hostParts.length < 3) {
    return null;
  }

  const subdomain = hostParts.slice(0, -2).join(".");
  if (!subdomain || RESERVED_SUBDOMAINS.has(subdomain)) {
    return null;
  }

  return subdomain;
}

export function getCurrentSubdomain(): string | null {
  if (typeof window === "undefined") return null;
  return getSubdomainFromHostname(window.location.hostname);
}

/**
 * Check if we're running on localhost (development)
 */
function isLocalhost(): boolean {
  if (typeof window !== "undefined") {
    return (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    );
  }
  return process.env.NODE_ENV !== "production" || BASE_DOMAIN.includes("localhost");
}

/** Return true unless an HTTP(S) URL points to an exact configured Plazo root domain. */
export function isExternalUrl(href?: string | null): boolean {
  if (
    !href ||
    href.startsWith("#") ||
    (href.startsWith("/") && !href.startsWith("//"))
  ) {
    return false;
  }

  try {
    const url = new URL(href, `https://${BASE_DOMAIN}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;

    const hostname = normalizeHostname(url.hostname);
    return !CONFIGURED_BASE_DOMAINS.includes(hostname);
  } catch {
    return false;
  }
}

/** SEO and security relation for links that leave Plazo. */
export function getExternalLinkRel(href?: string | null): string | undefined {
  return isExternalUrl(href) ? "nofollow noopener noreferrer" : undefined;
}

/**
 * Get the base domain
 */
export function getBaseDomain(): string {
  if (typeof window === "undefined") {
    return BASE_DOMAIN;
  }

  const hostname = window.location.hostname;
  const port = window.location.port;

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return port ? `${hostname}:${port}` : hostname;
  }

  if (BASE_DOMAIN && hostname.endsWith(BASE_DOMAIN)) {
    return BASE_DOMAIN;
  }

  return getRegisteredDomain(hostname);
}

/**
 * Canonical public URL for the main marketplace domain (e.g. https://plazo.id).
 * Prefers NEXT_PUBLIC_APP_URL, then NEXT_PUBLIC_MAIN_DOMAIN_URL, then the
 * configured base domain so metadata/canonical/sitemap stay on the main host.
 */
export function getMainSiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_MAIN_DOMAIN_URL?.trim();

  if (explicit) {
    return explicit.replace(/\/$/, "");
  }

  return `https://${BASE_DOMAIN}`;
}

/**
 * Get the display URL for a subdomain (no protocol)
 * Used for showing the URL to users.
 *
 * Now uses subfolder approach: "/store/seller1" for both dev and production
 */
export function getSubdomainUrl(subdomain: string): string {
  return `/store/${subdomain}`;
}

/**
 * Get the full navigable link for a subdomain (with protocol).
 * Used for <a href="..."> to navigate to seller's store.
 *
 * Production uses the seller subdomain; development keeps the subfolder fallback.
 */
export function getSubdomainLink(subdomain: string): string {
  if (isLocalhost()) return `/store/${subdomain}`;
  return `https://${subdomain}.${BASE_DOMAIN}`;
}

/**
 * Absolute canonical URL of a store subdomain, used for SEO metadata.
 * Always points to the real subdomain host so that path-based access
 * (`plazo.id/store/seller`) and subdomain access (`seller.plazo.id`)
 * canonicalize to the same indexable URL.
 */
export function getStoreCanonicalUrl(subdomain: string): string {
  return `https://${subdomain}.${BASE_DOMAIN}`;
}

/**
 * Get a product URL on the seller's store.
 * Production menautkan langsung ke subdomain toko agar crawlable & sesuai canonical.
 */
export function getStoreProductUrl(
  subdomain: string,
  slug: string,
): string {
  if (isLocalhost()) return `/store/${subdomain}/products/${slug}`;
  return `https://${subdomain}.${BASE_DOMAIN}/products/${slug}`;
}

/**
 * Get a service URL on the seller's store.
 * Production menautkan langsung ke subdomain toko agar crawlable & sesuai canonical.
 */
export function getStoreServiceUrl(
  subdomain: string,
  slug: string,
): string {
  if (isLocalhost()) return `/store/${subdomain}/services/${slug}`;
  return `https://${subdomain}.${BASE_DOMAIN}/services/${slug}`;
}

export function isCurrentSellerSubdomain(subdomain: string): boolean {
  if (typeof window === "undefined") return false;

  return getCurrentSubdomain() === subdomain.toLowerCase();
}

export function getStorefrontPath(subdomain: string, path = "/"): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (isCurrentSellerSubdomain(subdomain)) {
    return normalizedPath;
  }

  return `/store/${subdomain}${normalizedPath === "/" ? "" : normalizedPath}`;
}

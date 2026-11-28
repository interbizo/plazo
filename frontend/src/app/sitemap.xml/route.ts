import { NextResponse } from 'next/server';
import { getMainSiteUrl } from '@/lib/domain';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const BASE_URL = getMainSiteUrl();

// Ambil seluruh halaman dari endpoint terpaginasi (bukan hanya page pertama).
const PAGE_SIZE = 500;
const MAX_PAGES = 40; // batas aman: hingga 20.000 item per resource

/**
 * Dynamic Sitemap for main domain (plazo.id)
 * Includes: static pages + all published products + all published services + jobs + articles
 * Only products/services from ACTIVE tenants with publishToMarketplace=true
 */
export async function GET() {
  try {
    const [products, services, jobs, articles] = await Promise.all([
      fetchAllPages('/api/public/products', { sortBy: 'newest' }),
      fetchAllPages('/api/public/services', { sortBy: 'newest' }),
      fetchAllPages('/api/public/jobs', { status: 'OPEN' }),
      fetchAllPages('/api/public/articles', {}),
    ]);

    const now = new Date().toISOString();
    const urls: string[] = [];

    // Static pages
    urls.push(buildUrl(`${BASE_URL}`, now, 'daily', '1.0'));
    urls.push(buildUrl(`${BASE_URL}/products`, now, 'hourly', '0.9'));
    urls.push(buildUrl(`${BASE_URL}/services`, now, 'hourly', '0.9'));
    urls.push(buildUrl(`${BASE_URL}/jobs`, now, 'hourly', '0.8'));
    urls.push(buildUrl(`${BASE_URL}/articles`, now, 'daily', '0.8'));
    urls.push(buildUrl(`${BASE_URL}/register`, now, 'monthly', '0.6'));
    urls.push(buildUrl(`${BASE_URL}/login`, now, 'monthly', '0.5'));

    // Product detail pages
    for (const product of products) {
      if (!product.slug) continue;
      const lastmod = safeDate(product.updatedAt || product.createdAt);
      const imageUrl = product.thumbnail || product.images?.[0];
      urls.push(buildUrl(
        `${BASE_URL}/products/${encodeURIComponent(product.slug)}`,
        lastmod,
        'weekly',
        '0.8',
        imageUrl ? { loc: ensureAbsoluteUrl(imageUrl), title: product.name } : undefined,
      ));
    }

    // Service detail pages
    for (const service of services) {
      if (!service.slug) continue;
      const lastmod = safeDate(service.updatedAt || service.createdAt);
      const imageUrl = service.thumbnail || service.gallery?.[0];
      urls.push(buildUrl(
        `${BASE_URL}/services/${encodeURIComponent(service.slug)}`,
        lastmod,
        'weekly',
        '0.8',
        imageUrl ? { loc: ensureAbsoluteUrl(imageUrl), title: service.name } : undefined,
      ));
    }

    // Job pages
    for (const job of jobs) {
      if (!job.slug) continue;
      const lastmod = safeDate(job.updatedAt || job.createdAt);
      urls.push(buildUrl(
        `${BASE_URL}/jobs/${encodeURIComponent(job.slug)}`,
        lastmod,
        'daily',
        '0.7',
      ));
    }

    // Article pages
    for (const article of articles) {
      if (!article.slug) continue;
      const lastmod = safeDate(article.updatedAt || article.publishedAt || article.createdAt);
      const imageUrl = article.thumbnail || article.ogImage;
      urls.push(buildUrl(
        `${BASE_URL}/articles/${encodeURIComponent(article.slug)}`,
        lastmod,
        'weekly',
        '0.7',
        imageUrl ? { loc: ensureAbsoluteUrl(imageUrl), title: article.title } : undefined,
      ));
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>`;

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('Error generating sitemap:', error);
    const fallback = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${BASE_URL}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n</urlset>`;
    return new NextResponse(fallback, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }
}

/**
 * Ambil seluruh item dari endpoint terpaginasi.
 * Menghentikan loop saat halaman terakhir tercapai, data habis, atau batas aman tercapai
 * agar sitemap tidak terpotong pada limit page pertama saja.
 */
async function fetchAllPages<T = any>(
  path: string,
  baseParams: Record<string, string>,
): Promise<T[]> {
  const items: T[] = [];
  let page = 1;

  while (page <= MAX_PAGES) {
    const searchParams = new URLSearchParams({
      ...baseParams,
      page: String(page),
      limit: String(PAGE_SIZE),
    });

    const res = await fetch(`${API_URL}${path}?${searchParams.toString()}`, {
      next: { revalidate: 3600 },
    }).catch(() => null);

    if (!res?.ok) break;

    let payload: any = null;
    try {
      payload = await res.json();
    } catch {
      break;
    }

    const batch: T[] = Array.isArray(payload?.data) ? payload.data : [];
    items.push(...batch);

    const totalPages = Number(payload?.pagination?.pages || 0);
    const total = Number(payload?.pagination?.total || 0);

    if (batch.length === 0) break;
    if (batch.length < PAGE_SIZE) break;
    if (totalPages > 0 && page >= totalPages) break;
    if (total > 0 && items.length >= total) break;

    page += 1;
  }

  return items;
}

function buildUrl(
  loc: string,
  lastmod: string,
  changefreq: string,
  priority: string,
  image?: { loc: string; title: string },
): string {
  let entry = `<url>\n<loc>${escapeXml(loc)}</loc>\n<lastmod>${lastmod}</lastmod>\n<changefreq>${changefreq}</changefreq>\n<priority>${priority}</priority>`;
  if (image) {
    entry += `\n<image:image>\n<image:loc>${escapeXml(image.loc)}</image:loc>\n<image:title>${escapeXml(image.title)}</image:title>\n</image:image>`;
  }
  entry += '\n</url>';
  return entry;
}

function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return new Date().toISOString();
  try {
    return new Date(dateStr).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function ensureAbsoluteUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Relative URL — prepend API URL for uploaded files
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.plazo.id';
  return `${apiUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}

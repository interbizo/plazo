import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";

/**
 * Endpoint revalidasi on-demand untuk konten yang di-cache di sisi server.
 *
 * Dipakai oleh backend (CmsService) setelah Superadmin menyimpan Pengaturan
 * Situs sehingga tag HTML pada View Page Source langsung ter-update tanpa
 * menunggu TTL cache.
 *
 * Autentikasi memakai header/body `secret` yang harus sama dengan env
 * REVALIDATE_SECRET (server-only, tidak di-expose ke browser).
 */
export const dynamic = "force-dynamic";

interface RevalidateBody {
  secret?: string;
  tags?: string[];
  paths?: string[];
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.REVALIDATE_SECRET;

  let body: RevalidateBody = {};
  try {
    body = (await request.json()) as RevalidateBody;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const secret = body.secret || request.headers.get("x-revalidate-secret") || "";

  if (!expectedSecret || secret !== expectedSecret) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const tags = Array.isArray(body.tags) ? body.tags.filter(Boolean) : [];
  const paths = Array.isArray(body.paths) ? body.paths.filter(Boolean) : [];

  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }

  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json({
    ok: true,
    revalidatedTags: tags,
    revalidatedPaths: paths,
    now: Date.now(),
  });
}

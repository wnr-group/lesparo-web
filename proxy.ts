import { NextResponse, type NextRequest } from "next/server";
import { pageExists } from "@/lib/catalogue/page-exists";
import { updateSession } from "@/lib/supabase/proxy";

/** Admin pages a visitor may open without signing in. Everything else under /admin needs a Supabase session. */
const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/forgot-password", "/admin/auth/confirm"]);

/**
 * A page that has started streaming can no longer change its status, so a missing product or collection is answered with
 * a real "not found" here, before it starts.
 */
async function catalogueStatus(request: NextRequest, kind: "products" | "collections", slug: string) {
  try {
    if (!(await pageExists(kind, decodeURIComponent(slug)))) return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
  } catch {
    // The database cannot be asked: let the page try.
  }
  return NextResponse.next();
}

/**
 * Keeps the Supabase session fresh and sends visitors without a valid session to the sign-in page. This is a
 * convenience layer only: every admin page, server action and admin route handler re-checks the session and the
 * staff role on the server (lib/auth/staff.ts), so skipping or bypassing this file grants nothing.
 */
export async function proxy(request: NextRequest) {
  const catalogue = /^\/(products|collections)\/([^/]+)$/.exec(request.nextUrl.pathname);
  // Pictures kept in public/collections/ share the prefix: those are files, not pages.
  if (catalogue && /\.(jpe?g|png|webp|avif|gif|svg|mp4|webm)$/i.test(catalogue[2])) return NextResponse.next();
  if (catalogue) return catalogueStatus(request, catalogue[1] as "products" | "collections", catalogue[2]);

  let result;
  try {
    result = await updateSession(request);
  } catch {
    // Supabase settings missing or unreachable: fail closed.
    if (PUBLIC_ADMIN_PATHS.has(request.nextUrl.pathname)) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  const { response, user } = result;

  if (!user && !PUBLIC_ADMIN_PATHS.has(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    // Carry any cookie changes (for example a cleared, expired session) onto the redirect.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/products/:slug", "/collections/:slug"],
};

import { NextResponse, type NextRequest } from "next/server"

/** Optimistic gate: no session cookie → sign-in page. The API still checks every request. */
export function proxy(req: NextRequest) {
  const signedIn = req.cookies.has("hg_refresh")
  const { pathname, search } = req.nextUrl
  if (pathname === "/login") {
    return signedIn ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next()
  }
  if (!signedIn) {
    const url = new URL("/login", req.url)
    if (pathname !== "/") url.searchParams.set("next", pathname + search)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
}

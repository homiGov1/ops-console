import { NextResponse, type NextRequest } from "next/server"

import { API_URL, clearSession, freshSession, refreshTokens, writeSession } from "@/lib/server/session"

/**
 * Backend-for-frontend: forwards /api/v1/* to the Fastify API with the admin's token from the httpOnly cookie,
 * refreshing it when it's about to expire (or once more if the API still says 401).
 */
async function forward(req: NextRequest, ctx: RouteContext<"/api/v1/[...path]">) {
  const { path } = await ctx.params
  const url = `${API_URL}/v1/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.text()

  let session = await freshSession()
  if (!session) return NextResponse.json({ code: "NOT_AUTHENTICATED", message: "Sign in again." }, { status: 401 })

  const send = (token: string) =>
    fetch(url, {
      method: req.method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { "content-type": req.headers.get("content-type") ?? "application/json" } : {}),
      },
      body: body || undefined,
      cache: "no-store",
    })

  let res = await send(session.accessToken)
  if (res.status === 401) {
    const next = await refreshTokens(session.refreshToken)
    if (!next) {
      await clearSession()
      return NextResponse.json({ code: "NOT_AUTHENTICATED", message: "Sign in again." }, { status: 401 })
    }
    await writeSession(next)
    session = next
    res = await send(session.accessToken)
  }

  return new NextResponse(res.status === 204 ? null : await res.arrayBuffer(), {
    status: res.status,
    headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
  })
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE }

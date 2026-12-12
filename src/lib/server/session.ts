import "server-only"

import { cookies } from "next/headers"

/** Fastify API base URL. Only the server talks to it; the browser goes through /api/v1/*. */
export const API_URL = (process.env.HOMIGO_API_URL ?? "http://localhost:4000").replace(/\/$/, "")

export type Tokens = { accessToken: string; refreshToken: string; expiresAt: number }

const ACCESS = "hg_access"
const REFRESH = "hg_refresh"
const EXPIRES = "hg_expires"
const base = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" }

export async function readSession(): Promise<Tokens | null> {
  const jar = await cookies()
  const refreshToken = jar.get(REFRESH)?.value
  if (!refreshToken) return null
  return {
    accessToken: jar.get(ACCESS)?.value ?? "",
    refreshToken,
    expiresAt: Number(jar.get(EXPIRES)?.value ?? 0),
  }
}

/** Only callable from Server Functions and Route Handlers (cookies can't be set while rendering). */
export async function writeSession(t: Tokens) {
  const jar = await cookies()
  const maxAge = 60 * 60 * 24 * 30 // the refresh token decides when a session really ends
  jar.set(ACCESS, t.accessToken, { ...base, maxAge })
  jar.set(REFRESH, t.refreshToken, { ...base, maxAge })
  jar.set(EXPIRES, String(t.expiresAt), { ...base, maxAge })
}

export async function clearSession() {
  const jar = await cookies()
  for (const name of [ACCESS, REFRESH, EXPIRES]) jar.delete(name)
}

export async function refreshTokens(refreshToken: string): Promise<Tokens | null> {
  const res = await fetch(`${API_URL}/v1/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  }).catch(() => null)
  return res?.ok ? ((await res.json()) as Tokens) : null
}

/** Access token that is still good for at least 30 s, refreshing (and saving) it if needed. */
export async function freshSession(): Promise<Tokens | null> {
  const s = await readSession()
  if (!s) return null
  if (s.accessToken && s.expiresAt * 1000 > Date.now() + 30_000) return s
  const next = await refreshTokens(s.refreshToken)
  if (next) await writeSession(next)
  else await clearSession()
  return next
}

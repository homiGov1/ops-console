"use server"

import { redirect } from "next/navigation"

import { API_URL, clearSession, readSession, writeSession, type Tokens } from "@/lib/server/session"

export type SignInState = { error?: string; email?: string }

export async function signIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim()
  const password = String(form.get("password") ?? "")
  const next = String(form.get("next") ?? "")
  if (!email || !password) return { error: "Enter your email and password.", email }

  const res = await fetch(`${API_URL}/v1/auth/admin-login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  }).catch(() => null)
  if (!res) return { error: "Can’t reach the homiGo API. Is it running?", email }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null
    return { error: body?.message ?? "Sign-in failed.", email }
  }
  await writeSession((await res.json()) as Tokens)
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard")
}

export async function signOut() {
  const s = await readSession()
  if (s?.accessToken) {
    await fetch(`${API_URL}/v1/auth/logout`, {
      method: "POST",
      headers: { authorization: `Bearer ${s.accessToken}` },
      cache: "no-store",
    }).catch(() => null)
  }
  await clearSession()
  redirect("/login")
}

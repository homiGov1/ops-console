import createClient from "openapi-fetch"

import type { paths } from "./schema"

/** Error body every API failure uses; `code` is what screens switch on. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

/** Typed client for the homiGo API, via the console's own /api/v1 pass-through (cookie session). */
export const api = createClient<paths>({ baseUrl: "/api" })

/** Unwraps an openapi-fetch result; a lost session sends the admin back to sign-in. */
export async function call<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await p
  if (response.ok) return data as T
  const body = (error ?? {}) as { code?: string; message?: string }
  if (response.status === 401 && typeof window !== "undefined") {
    // full reload on purpose: drops all cached admin data on the way to sign-in
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
  }
  throw new ApiError(response.status, body.code ?? "ERROR", body.message ?? "Something went wrong.")
}

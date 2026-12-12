"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback } from "react"

/** Filters, paging and tabs that live in the URL, so a view can be shared or reloaded. */
export function useUrlState() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const get = useCallback((key: string, fallback = "") => params.get(key) ?? fallback, [params])
  const getNumber = useCallback((key: string, fallback: number) => Number(params.get(key) ?? fallback) || fallback, [params])

  const set = useCallback(
    (patch: Record<string, string | number | null | undefined>, opts: { resetPage?: boolean } = { resetPage: true }) => {
      const next = new URLSearchParams(params.toString())
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") next.delete(k)
        else next.set(k, String(v))
      }
      if (opts.resetPage && !("page" in patch)) next.delete("page")
      const qs = next.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [params, pathname, router],
  )

  return { get, getNumber, set, params }
}

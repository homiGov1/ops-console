"use client"

import { useQuery } from "@tanstack/react-query"

import { api, call } from "./client"

/** Signed-in admin (name, role). */
export function useMe() {
  return useQuery({ queryKey: ["admin", "me"], queryFn: () => call(api.GET("/v1/admin/me")), staleTime: 5 * 60_000 })
}

/** KPI counts; also feeds the sidebar badges. */
export function useDashboard() {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => call(api.GET("/v1/admin/dashboard")),
    refetchInterval: 30_000,
  })
}

/** Plans, service areas, categories and societies for pickers. */
export function useLookups() {
  return useQuery({ queryKey: ["admin", "lookups"], queryFn: () => call(api.GET("/v1/admin/lookups")), staleTime: 60_000 })
}

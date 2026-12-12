"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import type { Setup } from "@/components/societies/service-setup"
import { api, call } from "@/lib/api/client"
import { money } from "@/lib/format"

const amount = (v: string | undefined) => (v && /^\d+(\.\d{1,2})?$/.test(v.trim()) ? Number(v) : null)

/**
 * Monthly maintenance per flat for the services and prices on screen, priced by the API with the same rule as the
 * monthly bills. Leave societyId out while registering (base prices for anything not typed).
 */
export function useMaintenancePreview(setup: Setup | null, societyId?: string) {
  const prices = Object.entries(setup?.prices ?? {}).flatMap(([serviceItemId, v]) => {
    const price = amount(v)
    return price == null ? [] : [{ serviceItemId, price }]
  })
  const services = setup?.services ?? []
  return useQuery({
    queryKey: ["admin", "maintenance-preview", societyId ?? null, services, prices],
    queryFn: () => call(api.POST("/v1/admin/maintenance-preview", { body: { societyId, services, prices } })),
    enabled: !!setup,
    placeholderData: keepPreviousData,
  })
}

export function MaintenanceSummary({ setup, societyId }: { setup: Setup | null; societyId?: string }) {
  const { data } = useMaintenancePreview(setup, societyId)
  if (!data) return null
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">Monthly maintenance per flat</p>
        <p className="text-lg font-semibold tabular">{money(data.perFlat)}</p>
      </div>
      <p className="text-xs text-muted-foreground">If every common-area service below is included. The secretary chooses which are.</p>
      {data.lines.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-0.5 text-xs">
          {data.lines.map((l) => (
            <li key={l.categoryId} className="flex justify-between gap-3">
              <span>{l.name}</span>
              <span className="tabular">{money(l.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">No common-area services opted, so no maintenance.</p>
      )}
    </div>
  )
}

"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"

import { PageHeader } from "@/components/shared/page-header"
import { DocumentsReview } from "@/components/workers/documents-review"
import { isPending, VerificationCard } from "@/components/workers/verification-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import { ago, phone } from "@/lib/format"

export function KycView() {
  const url = useUrlState()
  const queue = useQuery({ queryKey: ["admin", "kyc-queue"], queryFn: () => call(api.GET("/v1/admin/workers/kyc-queue")), refetchInterval: 60_000 })
  const selected = url.get("worker") || queue.data?.[0]?.id || ""
  const worker = useQuery({
    queryKey: ["admin", "worker", selected],
    queryFn: () => call(api.GET("/v1/admin/workers/{id}", { params: { path: { id: selected } } })),
    enabled: !!selected,
  })

  return (
    <>
      <PageHeader title="KYC review" description="Review documents, then mark the worker ready to work. Oldest first." />
      {queue.data && !queue.data.length && !url.get("worker") ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Nothing to review. New submissions show up here.</CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
          <div className="flex flex-col gap-1.5">
            {queue.isLoading && <Skeleton className="h-20 w-full" />}
            {queue.data?.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => url.set({ worker: w.id })}
                className={`rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 ${w.id === selected ? "border-primary bg-muted/40" : ""}`}
              >
                <p className="text-sm font-medium">{w.name ?? "Unnamed"}</p>
                <p className="text-xs text-muted-foreground">{w.trades.join(", ") || "No trade"} · {w.docsInReview ? `${w.docsInReview} to review` : "ready to work?"}</p>
                <p className="text-xs text-muted-foreground">{ago(w.submittedAt)}</p>
              </button>
            ))}
          </div>
          <div className="min-w-0">
            {worker.isLoading && <Skeleton className="h-96 w-full" />}
            {worker.data && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">{worker.data.worker.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {phone(worker.data.worker.phone)} · {worker.data.worker.trades.join(", ") || "No trade"} · {worker.data.worker.areas.join(", ") || "No area"}
                      {worker.data.worker.yearsExperience != null && ` · ${worker.data.worker.yearsExperience} yrs experience`}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="ml-auto" render={<Link href={`/workers/${worker.data.worker.id}`} />}>Full profile</Button>
                </div>
                {isPending(worker.data.worker.status) && <VerificationCard worker={worker.data} />}
                <DocumentsReview worker={worker.data} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

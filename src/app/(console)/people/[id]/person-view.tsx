"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { bookingColumns } from "@/components/bookings/columns"
import { DataTable } from "@/components/shared/data-table"
import { Facts, PageHeader, Section } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, call } from "@/lib/api/client"
import { date, label, phone } from "@/lib/format"

export function PersonView({ id }: { id: string }) {
  const router = useRouter()
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "person", id],
    queryFn: () => call(api.GET("/v1/admin/people/{id}", { params: { path: { id } } })),
  })
  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (isLoading || !data) return <Skeleton className="h-80 w-full" />
  const p = data.profile
  const roles = [
    ...(data.residencies.some((r) => r.status === "approved" || r.status === "pending") ? ["Resident"] : []),
    ...(data.secretarySeats.some((s) => s.status !== "removed") ? ["Secretary"] : []),
    ...(data.worker ? ["Worker"] : []),
    ...(data.admin?.isActive ? [label(data.admin.role)] : []),
  ]
  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2">{p.name ?? "Unnamed"} {roles.map((r) => <StatusBadge key={r} tone="neutral">{r}</StatusBadge>)}</span>}
        description={[phone(p.phone), p.email].filter((v) => v && v !== "—").join(" · ")}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card size="sm">
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent>
            <Facts items={[["Phone", phone(p.phone)], ["Email", p.email ?? "—"], ["Language", p.language.toUpperCase()], ["Signed in", p.hasAccount ? "Yes" : "Never"], ["Since", date(p.createdAt)]]} />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4 lg:col-span-2">
          {data.worker && (
            <Card size="sm">
              <CardHeader><CardTitle>Worker</CardTitle></CardHeader>
              <CardContent className="flex items-center gap-2 text-sm">
                <StatusBadge status={data.worker.status} /> KYC <StatusBadge status={data.worker.kycStatus} />
                <Link href={`/workers/${data.worker.id}`} className="ml-auto hover:underline">Open worker →</Link>
              </CardContent>
            </Card>
          )}
          {(data.residencies.length > 0 || data.secretarySeats.length > 0) && (
            <Card size="sm">
              <CardHeader><CardTitle>Societies</CardTitle></CardHeader>
              <CardContent className="flex flex-col divide-y text-sm">
                {data.secretarySeats.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 py-2 first:pt-0">
                    <Link href={`/societies/${s.society.id}`} className="font-medium hover:underline">{s.society.name}</Link>
                    <span className="text-muted-foreground">Secretary</span>
                    <StatusBadge status={s.status} className="ml-auto" />
                  </div>
                ))}
                {data.residencies.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 py-2 first:pt-0">
                    <Link href={`/societies/${r.society.id}`} className="font-medium hover:underline">{r.society.name}</Link>
                    <span className="text-muted-foreground">{[r.flat, r.tower].filter(Boolean).join(", ")}</span>
                    <StatusBadge status={r.status} className="ml-auto" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <Section title="Bookings they made">
        <DataTable columns={bookingColumns} data={data.bookings} onRowClick={(b) => router.push(`/bookings/${b.id}`)} empty="No bookings." />
      </Section>
    </>
  )
}

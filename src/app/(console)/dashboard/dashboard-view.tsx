"use client"

import { useQuery } from "@tanstack/react-query"
import { format, parseISO } from "date-fns"
import { ArrowRightIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { KpiCard } from "@/components/shared/kpi-card"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { api, call } from "@/lib/api/client"
import { useDashboard } from "@/lib/api/queries"
import { ago, count, money } from "@/lib/format"

const chartConfig = {
  total: { label: "Booked", color: "var(--chart-1)" },
  completed: { label: "Completed", color: "var(--chart-3)" },
  cancelled: { label: "Cancelled", color: "var(--chart-2)" },
} satisfies ChartConfig

export function DashboardView() {
  const { data: d } = useDashboard()
  const escalated = useQuery({ queryKey: ["admin", "escalated"], queryFn: () => call(api.GET("/v1/admin/bookings/escalated")), refetchInterval: 30_000 })
  const kyc = useQuery({ queryKey: ["admin", "kyc-queue"], queryFn: () => call(api.GET("/v1/admin/workers/kyc-queue")), refetchInterval: 60_000 })
  const activeSocieties = d ? (d.societies.active ?? 0) + (d.societies.grace ?? 0) : undefined

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="What needs ops today, refreshed every 30 seconds."
        actions={
          <Button render={<Link href="/societies/new" />}>
            <PlusIcon /> Register society
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Needs a worker" value={d && count(d.escalated)} hint="Escalated or worker no-show" href="/escalations" tone={d?.escalated ? "attention" : undefined} />
        <KpiCard label="KYC to review" value={d && count(d.kycPending)} hint={d ? `${d.workers.active} active workers` : undefined} href="/workers/kyc" tone={d?.kycPending ? "attention" : undefined} />
        <KpiCard label="Open SOS" value={d && count(d.activeSos)} hint={d ? `${d.openIncidents} open problems` : undefined} href="/support/sos" tone={d?.activeSos ? "attention" : undefined} />
        <KpiCard label="Open disputes" value={d && count(d.openDisputes)} hint={d ? `${d.openChangeRequests} change requests` : undefined} href="/support/disputes" />
        <KpiCard label="Live bookings" value={d && count(d.live)} hint={d ? `${d.scheduledToday} scheduled today` : undefined} href="/bookings?status=searching,pool_widened,assigned,en_route,arrived,in_progress" />
        <KpiCard label="Workers online" value={d && count(d.workers.online)} hint={d ? `${d.workers.inReview} in review` : undefined} href="/workers?online=true" />
        <KpiCard label="Join requests" value={d && count(d.pendingJoins)} hint={d ? `${count(d.residents)} residents` : undefined} href="/people/residents?status=pending" />
        <KpiCard label="Collected this month" value={d && money(d.collectedThisMonth)} hint={activeSocieties !== undefined ? `${activeSocieties} active societies` : undefined} href="/transactions/payments" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Bookings, last 14 days</CardTitle>
            <CardDescription>By the day they were booked, completed or cancelled</CardDescription>
          </CardHeader>
          <CardContent>
            {d ? (
              <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                <BarChart data={d.daily} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(v) => format(parseISO(v), "d MMM")} minTickGap={16} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => format(parseISO(String(v)), "EEE, d MMM")} />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="total" fill="var(--color-total)" radius={3} />
                  <Bar dataKey="completed" fill="var(--color-completed)" radius={3} />
                  <Bar dataKey="cancelled" fill="var(--color-cancelled)" radius={3} />
                </BarChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-64 w-full" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Society services this month</CardTitle>
            <CardDescription>Common-area visits only the secretary books</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!d && <Skeleton className="h-24 w-full" />}
            {d?.societyServices.map((p) => {
              const pct = p.total ? Math.round((p.used / p.total) * 100) : 0
              return (
                <Link key={p.societyId} href={`/societies/${p.societyId}`} className="group flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium group-hover:underline">{p.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular">{p.used} / {p.total}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${pct >= 90 ? "bg-destructive" : pct >= 70 ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                </Link>
              )
            })}
            {d && !d.societyServices.length && <p className="text-sm text-muted-foreground">No active societies yet.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Free uses this month</CardTitle>
            <CardDescription>All residents, per group</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!d && <Skeleton className="h-16 w-full" />}
            {d?.freeUses.map((g) => {
              const pct = g.total ? Math.round((g.used / g.total) * 100) : 0
              return (
                <div key={g.groupId} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{g.name}</span>
                    <span className="text-xs text-muted-foreground tabular">{g.used} used of {g.total}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Maintenance this month</CardTitle>
            <CardDescription>Bills raised for every society’s flats</CardDescription>
          </CardHeader>
          <CardContent>
            {!d ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <dl className="grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Collected</dt><dd className="text-lg font-medium tabular">{money(d.maintenance.collected)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Outstanding</dt><dd className="text-lg font-medium tabular">{money(d.maintenance.outstanding)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Flats unpaid</dt><dd className="text-lg font-medium tabular">{d.maintenance.unpaidFlats} <span className="text-xs text-muted-foreground">of {d.maintenance.billed}</span></dd></div>
              </dl>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Waiting for a worker</CardTitle>
            <CardDescription>Oldest first; assign from the booking</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" render={<Link href="/escalations" />}>
                All <ArrowRightIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {escalated.isLoading && <Skeleton className="h-16 w-full" />}
            {escalated.data?.slice(0, 5).map((b) => (
              <Link key={b.id} href={`/bookings/${b.id}`} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 hover:opacity-80">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {b.ref} <StatusBadge status={b.status} />
                    {b.kind === "emergency" && <StatusBadge tone="danger">Emergency</StatusBadge>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{b.issue} · {b.place.label} · {b.society.name}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{ago(b.createdAt)}</span>
              </Link>
            ))}
            {escalated.data && !escalated.data.length && <p className="text-sm text-muted-foreground">Nothing waiting. 🎉</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>KYC waiting for review</CardTitle>
            <CardDescription>Workers can’t go online until every document is approved</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" render={<Link href="/workers/kyc" />}>
                Review <ArrowRightIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {kyc.isLoading && <Skeleton className="h-16 w-full" />}
            {kyc.data?.slice(0, 5).map((w) => (
              <Link key={w.id} href={`/workers/kyc?worker=${w.id}`} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 hover:opacity-80">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{w.name ?? "Unnamed worker"}</p>
                  <p className="truncate text-xs text-muted-foreground">{w.trades.join(", ") || "No trade yet"} · {w.docsInReview} document{w.docsInReview === 1 ? "" : "s"}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{ago(w.submittedAt)}</span>
              </Link>
            ))}
            {kyc.data && !kyc.data.length && <p className="text-sm text-muted-foreground">No documents waiting.</p>}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

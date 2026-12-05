"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"

import { DataTable } from "@/components/shared/data-table"
import { DateRange } from "@/components/shared/date-range"
import { SearchInput, SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import { useLookups } from "@/lib/api/queries"
import type { Res } from "@/lib/api/types"
import { date, dateTime, label, money, month } from "@/lib/format"

const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: label(x) }))

function ReadOnlyNote() {
  return (
    <Alert>
      <AlertDescription>Read-only for now. Refunds, invoice collection and payouts move here once the payment gateway is connected.</AlertDescription>
    </Alert>
  )
}

function useTx<T>(key: string, fetcher: (q: Record<string, unknown>) => Promise<{ rows: T[]; total: number }>, extra: string[] = []) {
  const url = useUrlState()
  const page = url.getNumber("page", 1)
  const query: Record<string, unknown> = { page, pageSize: 50 }
  for (const k of ["status", "societyId", "from", "to", "q", ...extra]) if (url.get(k)) query[k] = url.get(k)
  const res = useQuery({ queryKey: ["admin", "tx", key, query], queryFn: () => fetcher(query), placeholderData: keepPreviousData })
  return { url, page, ...res }
}

// ── Payments ────────────────────────────────────────────────────────────────
type Payment = Res<"/v1/admin/transactions/payments", "get">["rows"][number]
const paymentColumns: ColumnDef<Payment>[] = [
  { accessorKey: "createdAt", header: "Date", cell: ({ row }) => <span className="whitespace-nowrap text-xs tabular">{dateTime(row.original.paidAt ?? row.original.createdAt)}</span> },
  { accessorKey: "purpose", header: "For", cell: ({ row }) => label(row.original.purpose) },
  { id: "booking", header: "Booking", accessorFn: (p) => p.bookingRef ?? "", cell: ({ row }) => (row.original.bookingId ? <Link className="hover:underline" onClick={(e) => e.stopPropagation()} href={`/bookings/${row.original.bookingId}`}>{row.original.bookingRef}</Link> : "—") },
  { id: "payer", header: "Payer", accessorFn: (p) => p.payer ?? p.society ?? "", cell: ({ row }) => row.original.payer ?? row.original.society ?? "—" },
  { accessorKey: "method", header: "Method", cell: ({ row }) => <span>{label(row.original.method)}{row.original.provider ? <span className="text-xs text-muted-foreground"> · {row.original.provider}</span> : null}</span> },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <span className="flex flex-col"><StatusBadge status={row.original.status} />{row.original.failureReason && <span className="text-xs text-muted-foreground">{row.original.failureReason}</span>}</span> },
  { accessorKey: "amount", header: "Amount", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{money(row.original.amount, true)}</span> },
  { accessorKey: "providerPaymentId", header: "Gateway ID", cell: ({ row }) => <code className="text-xs">{row.original.providerPaymentId ?? "—"}</code> },
]

export function PaymentsView() {
  const { url, page, data, isLoading } = useTx("payments", (query) => call(api.GET("/v1/admin/transactions/payments", { params: { query: query as never } })), ["purpose"])
  const { data: lk } = useLookups()
  return (
    <>
      <PageHeader title="Payments" description="Money paid by residents and societies." />
      <ReadOnlyNote />
      <DataTable
        columns={paymentColumns} data={data?.rows} total={data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} exportName="payments"
        toolbar={
          <>
            <SearchInput value={url.get("q")} onChange={(v) => url.set({ q: v })} placeholder="Payment or gateway ID" />
            <SimpleSelect value={url.get("status")} onChange={(v) => url.set({ status: v })} allowClear="Any status" size="sm" className="w-36" options={opts(["succeeded", "failed", "pending", "created", "refunded", "partially_refunded", "cancelled"])} />
            <SimpleSelect value={url.get("purpose")} onChange={(v) => url.set({ purpose: v })} allowClear="Any purpose" size="sm" className="w-40" options={opts(["booking_labour", "parts", "late_cancel_fee", "society_invoice", "maintenance", "addon_pack", "booking_extension"])} />
            <SimpleSelect value={url.get("societyId")} onChange={(v) => url.set({ societyId: v })} allowClear="Any society" size="sm" className="w-44" options={(lk?.societies ?? []).map((s) => ({ value: s.id, label: s.name }))} />
            <DateRange from={url.get("from")} to={url.get("to")} onChange={(p) => url.set(p)} />
          </>
        }
      />
    </>
  )
}

// ── Refunds ─────────────────────────────────────────────────────────────────
type Refund = Res<"/v1/admin/transactions/refunds", "get">["rows"][number]
const refundColumns: ColumnDef<Refund>[] = [
  { accessorKey: "createdAt", header: "Date", cell: ({ row }) => <span className="text-xs tabular">{dateTime(row.original.createdAt)}</span> },
  { accessorKey: "amount", header: "Amount", cell: ({ row }) => <span className="tabular">{money(row.original.amount, true)}</span> },
  { accessorKey: "reason", header: "Reason", cell: ({ row }) => row.original.reason ?? "—" },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { accessorKey: "processedAt", header: "Processed", cell: ({ row }) => <span className="text-xs">{dateTime(row.original.processedAt)}</span> },
  { accessorKey: "paymentId", header: "Payment", cell: ({ row }) => <code className="text-xs">{row.original.paymentId.slice(0, 8)}</code> },
]

export function RefundsView() {
  const { url, page, data, isLoading } = useTx("refunds", (query) => call(api.GET("/v1/admin/transactions/refunds", { params: { query: query as never } })))
  return (
    <>
      <PageHeader title="Refunds" description="Money returned to residents." />
      <ReadOnlyNote />
      <DataTable
        columns={refundColumns} data={data?.rows} total={data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} exportName="refunds" empty="No refunds yet."
        toolbar={
          <>
            <SimpleSelect value={url.get("status")} onChange={(v) => url.set({ status: v })} allowClear="Any status" size="sm" className="w-36" options={opts(["pending", "processed", "failed"])} />
            <DateRange from={url.get("from")} to={url.get("to")} onChange={(p) => url.set(p)} />
          </>
        }
      />
    </>
  )
}

// ── Ledger ──────────────────────────────────────────────────────────────────
type Ledger = Res<"/v1/admin/transactions/ledger", "get">["rows"][number]
const ledgerColumns: ColumnDef<Ledger>[] = [
  { accessorKey: "occurredAt", header: "Date", cell: ({ row }) => <span className="text-xs tabular">{dateTime(row.original.occurredAt)}</span> },
  { accessorKey: "type", header: "Type", cell: ({ row }) => label(row.original.type) },
  { accessorKey: "description", header: "Description", cell: ({ row }) => <span className="line-clamp-1 max-w-80">{row.original.description ?? "—"}</span> },
  { accessorKey: "society", header: "Society", cell: ({ row }) => row.original.society ?? "—" },
  { id: "booking", header: "Booking", accessorFn: (l) => l.bookingRef ?? "", cell: ({ row }) => (row.original.bookingId ? <Link className="hover:underline" href={`/bookings/${row.original.bookingId}`}>{row.original.bookingRef}</Link> : "—") },
  { accessorKey: "payer", header: "Paid by", cell: ({ row }) => label(row.original.payer) },
  { accessorKey: "amount", header: "Amount", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{money(row.original.amount, true)}</span> },
]

export function LedgerView() {
  const { url, page, data, isLoading } = useTx("ledger", (query) => call(api.GET("/v1/admin/transactions/ledger", { params: { query: query as never } })), ["type"])
  const { data: lk } = useLookups()
  return (
    <>
      <PageHeader title="Ledger" description="Every charge and credit, by society. This is what invoices are built from." />
      <DataTable
        columns={ledgerColumns} data={data?.rows} total={data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} exportName="ledger"
        toolbar={
          <>
            <SimpleSelect value={url.get("type")} onChange={(v) => url.set({ type: v })} allowClear="Any type" size="sm" className="w-40" options={opts(["plan_fee", "labour_pool", "labour_allowance", "labour_self_pay", "parts", "emergency_society", "late_cancel_fee", "refund", "invoice_payment", "maintenance_payment", "addon_pack_payment", "extension_payment"])} />
            <SimpleSelect value={url.get("societyId")} onChange={(v) => url.set({ societyId: v })} allowClear="Any society" size="sm" className="w-44" options={(lk?.societies ?? []).map((s) => ({ value: s.id, label: s.name }))} />
            <DateRange from={url.get("from")} to={url.get("to")} onChange={(p) => url.set(p)} />
          </>
        }
      />
    </>
  )
}

// ── Payouts ─────────────────────────────────────────────────────────────────
type Payout = Res<"/v1/admin/transactions/payouts", "get">["rows"][number]
const payoutColumns: ColumnDef<Payout>[] = [
  { accessorKey: "month", header: "Month", cell: ({ row }) => month(row.original.month) },
  { accessorKey: "worker", header: "Worker", cell: ({ row }) => <Link className="hover:underline" href={`/workers/${row.original.workerId}`}>{row.original.worker}</Link> },
  { accessorKey: "salary", header: "Salary", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{money(row.original.salary)}</span> },
  { accessorKey: "bonus", header: "Bonus", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{money(row.original.bonus)}</span> },
  { accessorKey: "total", header: "Total", meta: { className: "text-right" }, cell: ({ row }) => <span className="font-medium tabular">{money(row.original.total)}</span> },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { accessorKey: "paidAt", header: "Paid", cell: ({ row }) => <span className="text-xs">{date(row.original.paidAt)}</span> },
  { accessorKey: "reference", header: "Reference", cell: ({ row }) => <code className="text-xs">{row.original.reference ?? "—"}</code> },
]

export function PayoutsView() {
  const { url, page, data, isLoading } = useTx("payouts", (query) => call(api.GET("/v1/admin/transactions/payouts", { params: { query: query as never } })))
  return (
    <>
      <PageHeader title="Worker payouts" description="Monthly salary plus bonus for jobs above target." />
      <ReadOnlyNote />
      <DataTable
        columns={payoutColumns} data={data?.rows} total={data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} exportName="payouts"
        toolbar={<SimpleSelect value={url.get("status")} onChange={(v) => url.set({ status: v })} allowClear="Any status" size="sm" className="w-36" options={opts(["pending", "processing", "paid", "failed"])} />}
      />
    </>
  )
}

// ── Invoices ────────────────────────────────────────────────────────────────
type Invoice = Res<"/v1/admin/transactions/invoices", "get">["rows"][number]
const invoiceColumns: ColumnDef<Invoice>[] = [
  { accessorKey: "number", header: "Invoice", enableHiding: false, cell: ({ row }) => <span className="font-medium">{row.original.number}</span> },
  { id: "society", header: "Society", accessorFn: (i) => i.society.name },
  { accessorKey: "periodStart", header: "Period", cell: ({ row }) => month(row.original.periodStart) },
  { id: "visits", header: "Visits", accessorFn: (i) => `${i.poolUsed}/${i.poolTotal}`, cell: ({ row }) => <span className="tabular">{row.original.poolUsed} / {row.original.poolTotal}</span> },
  { accessorKey: "total", header: "Total", meta: { className: "text-right" }, cell: ({ row }) => <span className="font-medium tabular">{money(row.original.total)}</span> },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { accessorKey: "dueAt", header: "Due", cell: ({ row }) => <span className="text-xs">{date(row.original.dueAt)}</span> },
  { accessorKey: "paidAt", header: "Paid", cell: ({ row }) => <span className="text-xs">{date(row.original.paidAt)}</span> },
]

export function InvoicesView({ children }: { children?: React.ReactNode }) {
  const { url, page, data, isLoading } = useTx("invoices", (query) => call(api.GET("/v1/admin/transactions/invoices", { params: { query: query as never } })))
  const { data: lk } = useLookups()
  return (
    <>
      <PageHeader title="Society invoices" description="Monthly plan fee plus anything billed to the society." />
      <ReadOnlyNote />
      <DataTable
        columns={invoiceColumns} data={data?.rows} total={data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} exportName="invoices"
        onRowClick={(i) => url.set({ open: i.id }, { resetPage: false })}
        toolbar={
          <>
            <SearchInput value={url.get("q")} onChange={(v) => url.set({ q: v })} placeholder="Invoice number" />
            <SimpleSelect value={url.get("status")} onChange={(v) => url.set({ status: v })} allowClear="Any status" size="sm" className="w-36" options={opts(["draft", "issued", "paid", "overdue", "void"])} />
            <SimpleSelect value={url.get("societyId")} onChange={(v) => url.set({ societyId: v })} allowClear="Any society" size="sm" className="w-44" options={(lk?.societies ?? []).map((s) => ({ value: s.id, label: s.name }))} />
          </>
        }
      />
      {children}
    </>
  )
}

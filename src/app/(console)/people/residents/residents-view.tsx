"use client"

import { ResidentsTable } from "@/components/people/residents-table"
import { PageHeader } from "@/components/shared/page-header"
import { useUrlState } from "@/hooks/use-url-state"

export function ResidentsView() {
  const url = useUrlState()
  return (
    <>
      <PageHeader title="Residents" description="Join requests and members across every society. Approve on the secretary’s behalf when needed." />
      <ResidentsTable url={url} />
    </>
  )
}

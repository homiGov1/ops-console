import { InvoiceSheet } from "@/components/shared/invoice-sheet"

import { InvoicesView } from "../tx-views"

export const metadata = { title: "Invoices" }

export default function Page() {
  return (
    <InvoicesView>
      <InvoiceSheet />
    </InvoicesView>
  )
}

import { redirect } from "next/navigation"

import { AppSidebar } from "@/components/shell/app-sidebar"
import { ConsoleHeader } from "@/components/shell/console-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { readSession } from "@/lib/server/session"

export default async function ConsoleLayout({ children }: LayoutProps<"/">) {
  if (!(await readSession())) redirect("/login")
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <ConsoleHeader />
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}

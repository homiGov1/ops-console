import { PageHeader } from "@/components/shared/page-header"

import { SettingsNav } from "./settings-nav"

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <>
      <PageHeader title="Settings" description="Catalog, service areas, app-wide settings and who can use this console." />
      <div className="flex flex-col gap-6 md:flex-row">
        <SettingsNav />
        <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      </div>
    </>
  )
}

import { LoginForm } from "./login-form"

export const metadata = { title: "Sign in · homiGo Ops" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams
  return (
    <main className="grid min-h-svh lg:grid-cols-2">
      <section className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex items-center gap-2 font-medium">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">h</span>
          homiGo Ops
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">
            <LoginForm next={typeof next === "string" ? next : ""} />
          </div>
        </div>
      </section>
      <aside className="relative hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-end lg:p-12">
        <p className="max-w-md text-2xl font-medium leading-snug text-balance">
          Societies, secretaries, workers and every booking — in one place.
        </p>
        <p className="mt-3 max-w-md text-sm text-primary-foreground/70">
          Register societies, review worker KYC, step in on escalations and resolve problems.
        </p>
      </aside>
    </main>
  )
}

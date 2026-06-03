import { ClientOnly, createFileRoute } from "@tanstack/react-router"
import { lazy, Suspense } from "react"

const UsageLogsDashboard = lazy(() =>
  import("@/components/usage-logs-dashboard").then((module) => ({
    default: module.UsageLogsDashboard,
  }))
)

export const Route = createFileRoute("/")({
  ssr: false,
  component: IndexRoute,
})

function IndexRoute() {
  return (
    <ClientOnly fallback={<DashboardFallback />}>
      <Suspense fallback={<DashboardFallback />}>
        <UsageLogsDashboard />
      </Suspense>
    </ClientOnly>
  )
}

function DashboardFallback() {
  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-7 bg-background px-6 py-8 sm:px-10 lg:px-14">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="h-8 w-full max-w-sm rounded-md bg-background" />
          <div className="grid gap-2 sm:w-48">
            <div className="h-9 rounded-md bg-background" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="h-24 bg-background py-2" key={index} />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="h-[260px] bg-background" />
          <div className="h-[260px] bg-background" />
          <div className="h-[260px] bg-background" />
        </div>
      </div>
    </main>
  )
}

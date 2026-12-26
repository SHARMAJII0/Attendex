export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-white/[0.06] ${className}`} aria-hidden="true" />
}

/** Matches the dashboard layout to prevent layout shifts while loading. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading attendance">
      <div className="space-y-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="card p-8 flex flex-col sm:flex-row items-center gap-8">
        <Skeleton className="w-[148px] h-[148px] rounded-full shrink-0" />
        <div className="flex-1 w-full space-y-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-64" />
          <div className="grid grid-cols-3 gap-2 pt-2">
            <Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" />
          </div>
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="card p-6 lg:col-span-2 space-y-3">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
        <div className="card p-6 lg:col-span-3 grid sm:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
      <span className="sr-only">Loading your attendance…</span>
    </div>
  )
}

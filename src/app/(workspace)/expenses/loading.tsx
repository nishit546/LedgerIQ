export default function ExpensesLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-36 rounded bg-muted" />
          <div className="h-4 w-72 rounded bg-muted" />
        </div>
        <div className="h-9 w-32 rounded bg-muted" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-border bg-card p-4"
          />
        ))}
      </div>

      <div className="h-10 w-full rounded-md bg-muted" />

      <div className="rounded-xl border border-border bg-card">
        <div className="h-12 border-b border-border bg-muted/40" />
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-14 border-b border-border/60 last:border-0"
          />
        ))}
      </div>
    </div>
  );
}

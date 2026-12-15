export default function LazySkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="w-full space-y-4" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading...</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white"
        />
      ))}
    </div>
  );
}

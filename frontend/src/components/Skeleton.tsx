/** Loading-state placeholders that match the panel/list rhythm of the app. */

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

/** A stack of card-shaped skeletons for grid/list loading states. */
export function SkeletonCards({ count = 6, className = '' }: { count?: number; className?: string }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`glass-panel p-5 ${className}`}>
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="mt-3 h-3 w-3/4" />
          <Skeleton className="mt-2 h-3 w-1/3" />
        </div>
      ))}
    </>
  );
}

/** Row skeletons for divide-y list panels. */
export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className="glass-panel divide-y divide-white/40 overflow-hidden dark:divide-white/5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center justify-between px-5 py-3.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

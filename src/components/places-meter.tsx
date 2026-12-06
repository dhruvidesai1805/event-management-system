import { cn } from "@/lib/utils";

export function PlacesMeter({
  capacity,
  registered,
  className,
  showLabel = true,
}: {
  capacity: number;
  registered: number;
  className?: string;
  showLabel?: boolean;
}) {
  const remaining = Math.max(0, capacity - registered);
  const pct = capacity > 0 ? Math.min(100, Math.round((registered / capacity) * 100)) : 0;
  const tone = remaining === 0 ? "bg-coral" : pct >= 80 ? "bg-mustard" : "bg-ink";
  return (
    <div className={cn("space-y-1.5", className)}>
      {showLabel && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink">
            {remaining === 0 ? "No places left" : `${remaining} of ${capacity} places left`}
          </span>
          <span className="text-muted-foreground">{pct}% booked</span>
        </div>
      )}
      <div
        className="h-1 overflow-hidden rounded-full bg-surface-strong"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={registered}
        aria-label="Places booked"
      >
        <div
          className={cn("h-full rounded-full transition-all", tone)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

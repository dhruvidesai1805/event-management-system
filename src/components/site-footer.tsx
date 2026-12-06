import { CalendarHeart } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-card/50">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <p className="flex items-center gap-2">
          <CalendarHeart className="size-4 text-primary" /> Gatherly: discover and host events.
        </p>
        <p>Demo project. Times are shown in each event&apos;s own time zone.</p>
      </div>
    </footer>
  );
}

import type { ReactNode } from "react";
import { CalendarHeart, Check } from "lucide-react";

const points = [
  "Browse upcoming events in every time zone",
  "Register in one click and manage your spots",
  "Host events and track attendees as they sign up",
];

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-12 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-24">
      <div className="hidden flex-col rounded-lg bg-forest p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-label-md">
          <span className="flex size-9 items-center justify-center rounded-sm bg-white/10">
            <CalendarHeart className="size-5" />
          </span>
          Gatherly
        </div>
        <div className="mt-auto">
          <h2 className="text-display-md text-white">
            Every great gathering starts with a single yes.
          </h2>
          <ul className="mt-8 space-y-3">
            {points.map((p) => (
              <li key={p} className="text-body-md flex items-center gap-3 text-white/85">
                <Check className="size-4 text-mint" /> {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex items-center justify-center">
        <div className="w-full max-w-md">
          <h1 className="text-display-md">{title}</h1>
          <p className="text-body-md mt-2 text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

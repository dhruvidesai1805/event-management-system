"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarHeart, LayoutDashboard, LogOut, Plus, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useLogout, useMe } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-heading text-lg font-medium">
      <span className="flex size-8 items-center justify-center rounded-sm bg-ink text-white">
        <CalendarHeart className="size-4.5" />
      </span>
      Gatherly
    </Link>
  );
}

export function SiteHeaderFallback() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <Skeleton className="ml-auto h-9 w-32" />
      </div>
    </header>
  );
}

export function SiteHeader() {
  const { data: user, isLoading } = useMe();
  const logout = useLogout();
  const router = useRouter();
  const pathname = usePathname();

  const dashboardHref = user?.role === "organizer" ? "/dashboard/organizer" : "/dashboard/attendee";

  const navLink = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      className={cn(
        "rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground",
        active ? "text-foreground" : "text-muted-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="ml-2 hidden items-center gap-1 sm:flex" aria-label="Main">
          {navLink("/events", "Browse events", pathname === "/" || pathname.startsWith("/events"))}
          {user && navLink(dashboardHref, "Dashboard", pathname.startsWith("/dashboard"))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {isLoading ? (
            <Skeleton className="h-9 w-32" />
          ) : user ? (
            <>
              {user.role === "organizer" && (
                <Button asChild size="lg" variant="outline" className="hidden sm:inline-flex">
                  <Link href="/dashboard/organizer/events/new">
                    <Plus /> New event
                  </Link>
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex items-center gap-2.5 rounded-full border bg-card py-1 pr-3 pl-1 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    aria-label={`Account menu for ${user.name}`}
                  >
                    <Avatar className="size-7">
                      <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                        {initials(user.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden flex-col leading-tight md:flex">
                      <span className="text-sm font-medium">{user.name}</span>
                      <span className="text-[0.7rem] text-muted-foreground capitalize">
                        {user.role}
                      </span>
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="flex flex-col gap-1">
                    <span className="font-medium text-foreground">{user.name}</span>
                    <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                    <Badge variant="secondary" className="mt-1 capitalize">
                      {user.role}
                    </Badge>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={dashboardHref}>
                      <LayoutDashboard /> Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/events">
                      <Ticket /> Browse events
                    </Link>
                  </DropdownMenuItem>
                  {user.role === "organizer" && (
                    <DropdownMenuItem asChild>
                      <Link href="/dashboard/organizer/events/new">
                        <Plus /> New event
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={logout.isPending}
                    onSelect={() =>
                      logout.mutate(undefined, {
                        onSuccess: () => {
                          toast.success("You've been logged out.");
                          router.push("/");
                        },
                        onError: (err) => toast.error(errorMessage(err)),
                      })
                    }
                  >
                    <LogOut /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="lg">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="lg">
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

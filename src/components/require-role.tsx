"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/states";
import { useMe } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api-client";
import type { UserRole } from "@/models/roles";
import type { UserDTO } from "@/types/api";

/**
 * UX-only guard: redirects signed-out visitors to the login page and explains
 * wrong-role access. The API enforces authorization independently.
 */
export function RequireRole({
  role,
  children,
}: {
  role: UserRole;
  children: (user: UserDTO) => ReactNode;
}) {
  const { data: user, isLoading, isError, error, refetch } = useMe();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isError && user === null) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, isError, user, router, pathname]);

  if (isError) {
    return <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />;
  }
  if (isLoading || !user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" /> Checking your session…
      </div>
    );
  }
  if (user.role !== role) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-card border bg-card px-6 py-14 text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-cream text-ink">
          <ShieldAlert className="size-6" />
        </div>
        <h2 className="font-heading text-xl font-medium">This area is for {role}s</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You&apos;re signed in as an {user.role}. Head to your own dashboard instead.
        </p>
        <Button asChild size="lg" className="mt-6">
          <Link href={user.role === "organizer" ? "/dashboard/organizer" : "/dashboard/attendee"}>
            Go to my dashboard
          </Link>
        </Button>
      </div>
    );
  }
  return <>{children(user)}</>;
}

import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-card bg-primary/10 text-primary">
        <Compass className="size-7" />
      </div>
      <h1 className="font-heading text-3xl font-medium">Page not found</h1>
      <p className="mt-2 text-muted-foreground">
        The page you&apos;re looking for doesn&apos;t exist.
      </p>
      <Button asChild size="lg" className="mt-6">
        <Link href="/events">Browse events</Link>
      </Button>
    </div>
  );
}

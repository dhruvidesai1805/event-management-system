"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormField, fieldAria, firstErrors } from "@/components/form-field";
import { safeNext } from "@/components/auth/safe-next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/hooks/useAuth";
import { ApiError, errorMessage } from "@/lib/api-client";
import { loginSchema } from "@/validators/auth";

const demoAccounts = [
  { label: "Organizer", email: "organizer1@example.com" },
  { label: "Attendee", email: "attendee1@example.com" },
];

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useLogin();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setErrors({});
    login.mutate(parsed.data, {
      onSuccess: ({ user }) => {
        toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
        const fallback = user.role === "organizer" ? "/dashboard/organizer" : "/dashboard/attendee";
        router.push(safeNext(searchParams.get("next"), fallback));
      },
      onError: (err) => {
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
          setErrors(firstErrors(err.fieldErrors));
        }
        setFormError(errorMessage(err));
      },
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}
      <FormField required id="email" label="Email" error={errors.email}>
        <Input
          {...fieldAria("email", errors.email)}
          type="email"
          autoComplete="email"
          className="h-11"
          value={values.email}
          onChange={(e) => setValues({ ...values, email: e.target.value })}
        />
      </FormField>
      <FormField required id="password" label="Password" error={errors.password}>
        <Input
          {...fieldAria("password", errors.password)}
          type="password"
          autoComplete="current-password"
          className="h-11"
          value={values.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />
      </FormField>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={login.isPending}>
        {login.isPending ? <Loader2 className="animate-spin" /> : <LogIn />}
        {login.isPending ? "Logging in…" : "Log in"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href={`/signup${searchParams.get("next") ? `?next=${encodeURIComponent(searchParams.get("next")!)}` : ""}`}
          className="font-medium text-primary hover:underline"
        >
          Sign up
        </Link>
      </p>
      <div className="rounded-xl border border-dashed bg-muted/40 p-4">
        <p className="text-caption text-muted-foreground">
          Demo accounts · password <code className="text-ink">Password123!</code>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {demoAccounts.map((a) => (
            <Button
              key={a.email}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setValues({ email: a.email, password: "Password123!" })}
            >
              Use {a.label}
            </Button>
          ))}
        </div>
      </div>
    </form>
  );
}

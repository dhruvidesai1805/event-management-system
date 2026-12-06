"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, Loader2, Ticket, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormField, fieldAria, firstErrors } from "@/components/form-field";
import { safeNext } from "@/components/auth/safe-next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignup } from "@/hooks/useAuth";
import { ApiError, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/models/roles";
import { signupSchema } from "@/validators/auth";

const roles: { value: UserRole; title: string; text: string; icon: typeof Ticket }[] = [
  { value: "attendee", title: "Attendee", text: "Discover and join events", icon: Ticket },
  { value: "organizer", title: "Organizer", text: "Create and manage events", icon: CalendarPlus },
];

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const signup = useSignup();
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    role: "attendee" as UserRole,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = signupSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setErrors({});
    signup.mutate(parsed.data, {
      onSuccess: ({ user }) => {
        toast.success(`Welcome to Gatherly, ${user.name.split(" ")[0]}!`);
        const fallback = user.role === "organizer" ? "/dashboard/organizer" : "/events";
        router.push(safeNext(searchParams.get("next"), fallback));
      },
      onError: (err) => {
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
          setErrors(firstErrors(err.fieldErrors));
        } else {
          setFormError(errorMessage(err));
        }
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
      <fieldset className="space-y-2">
        <Label asChild>
          <legend>I want to join as</legend>
        </Label>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
          {roles.map(({ value, title, text, icon: Icon }) => {
            const selected = values.role === value;
            return (
              <label
                key={value}
                className={cn(
                  "relative flex cursor-pointer flex-col gap-1 rounded-xl border-2 p-4 transition-all has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  selected
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={selected}
                  onChange={() => setValues({ ...values, role: value })}
                  className="sr-only"
                />
                <Icon
                  className={cn("size-5", selected ? "text-primary" : "text-muted-foreground")}
                />
                <span className="font-medium">{title}</span>
                <span className="text-xs text-muted-foreground">{text}</span>
              </label>
            );
          })}
        </div>
        {errors.role && <p className="text-sm font-medium text-destructive">{errors.role}</p>}
        <p className="text-xs text-muted-foreground">
          Choosing a role at signup is a demo shortcut.
        </p>
      </fieldset>
      <FormField required id="name" label="Full name" error={errors.name}>
        <Input
          {...fieldAria("name", errors.name)}
          autoComplete="name"
          className="h-11"
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
        />
      </FormField>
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
      <FormField
        required
        id="password"
        label="Password"
        error={errors.password}
        hint="At least 8 characters."
      >
        <Input
          {...fieldAria("password", errors.password, true)}
          type="password"
          autoComplete="new-password"
          className="h-11"
          value={values.password}
          onChange={(e) => setValues({ ...values, password: e.target.value })}
        />
      </FormField>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={signup.isPending}>
        {signup.isPending ? <Loader2 className="animate-spin" /> : <UserPlus />}
        {signup.isPending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

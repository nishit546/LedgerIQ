"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerAction } from "@/features/auth/actions/auth.actions";
import {
  registerSchema,
  type RegisterInput,
} from "@/features/auth/schemas/auth.schema";
import { AuthError } from "@/features/auth/components/auth-error";
import { GoogleSignIn } from "@/features/auth/components/google-sign-in";
import { PasswordInput } from "@/features/auth/components/password-input";

export function RegisterForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  function onSubmit(values: RegisterInput) {
    setServerError(null);
    startTransition(async () => {
      const result = await registerAction(values);
      if (result?.error) {
        setServerError(result.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      <AuthError message={serverError} />

      <GoogleSignIn
        label="Sign up with Google"
        onError={(msg) => setServerError(msg || null)}
      />

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-border" />
        <span className="px-3 text-xs uppercase tracking-wider text-muted-foreground">
          or
        </span>
        <div className="flex-1 border-t border-border" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="register-full-name" className="text-xs font-medium">
            Full name
          </Label>
          <Input
            id="register-full-name"
            type="text"
            autoComplete="name"
            placeholder="Aarav Sharma"
            aria-invalid={Boolean(errors.fullName)}
            className="mt-1.5 h-10 bg-background"
            {...register("fullName")}
          />
          {errors.fullName ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.fullName.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="register-email" className="text-xs font-medium">
            Email address
          </Label>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-invalid={Boolean(errors.email)}
            className="mt-1.5 h-10 bg-background"
            {...register("email")}
          />
          {errors.email ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="register-password" className="text-xs font-medium">
            Password
          </Label>
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            aria-describedby="password-requirements"
            aria-invalid={Boolean(errors.password)}
            className="mt-1.5 h-10 bg-background"
            {...register("password")}
          />
          <p
            id="password-requirements"
            className="mt-1 text-[11px] text-muted-foreground"
          >
            At least 8 characters including a letter and a number.
          </p>
          {errors.password ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label
            htmlFor="register-confirm-password"
            className="text-xs font-medium"
          >
            Confirm password
          </Label>
          <PasswordInput
            id="register-confirm-password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            aria-invalid={Boolean(errors.confirmPassword)}
            className="mt-1.5 h-10 bg-background"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.confirmPassword.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          className="h-10 w-full text-sm font-medium"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={APP_CONFIG.routes.login}
          className="font-medium text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>

      <p className="text-center text-[11px] text-muted-foreground">
        By creating an account, you agree to our{" "}
        <Link href="/terms" className="underline hover:text-foreground">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-foreground">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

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
import { loginAction } from "@/features/auth/actions/auth.actions";
import {
  loginSchema,
  type LoginInput,
} from "@/features/auth/schemas/auth.schema";
import { AuthError, AuthSuccess } from "@/features/auth/components/auth-error";
import { GoogleSignIn } from "@/features/auth/components/google-sign-in";
import { PasswordInput } from "@/features/auth/components/password-input";

interface LoginFormProps {
  nextPath?: string | null;
  initialError?: string | null;
  initialSuccess?: string | null;
}

export function LoginForm({
  nextPath,
  initialError,
  initialSuccess,
}: LoginFormProps) {
  const [serverError, setServerError] = useState<string | null>(
    initialError ?? null
  );
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  function onSubmit(values: LoginInput) {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction(values, nextPath);
      if (result?.error) {
        setServerError(result.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      <AuthSuccess message={initialSuccess} />
      <AuthError message={serverError} />

      <GoogleSignIn
        nextPath={nextPath}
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
          <Label htmlFor="login-email" className="text-xs font-medium">
            Email address
          </Label>
          <Input
            id="login-email"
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
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password" className="text-xs font-medium">
              Password
            </Label>
            <Link
              href={APP_CONFIG.routes.forgotPassword}
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={Boolean(errors.password)}
            className="mt-1.5 h-10 bg-background"
            {...register("password")}
          />
          {errors.password ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.password.message}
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
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href={APP_CONFIG.routes.register}
          className="font-medium text-primary hover:underline"
        >
          Create account
        </Link>
      </p>

      <p className="text-center text-[11px] text-muted-foreground">
        By signing in, you agree to our{" "}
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

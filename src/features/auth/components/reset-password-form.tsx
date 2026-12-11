"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { resetPasswordAction } from "@/features/auth/actions/auth.actions";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/features/auth/schemas/auth.schema";
import { AuthError } from "@/features/auth/components/auth-error";
import { PasswordInput } from "@/features/auth/components/password-input";

export function ResetPasswordForm({
  recoveryValid,
}: {
  recoveryValid: boolean;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  if (!recoveryValid) {
    return (
      <div className="space-y-4">
        <AuthError message="This password reset link is invalid, expired, or was not opened from a recovery email." />
        <Link
          href={APP_CONFIG.routes.forgotPassword}
          className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand-forest"
        >
          Request a new reset link
        </Link>
      </div>
    );
  }

  function onSubmit(values: ResetPasswordInput) {
    setServerError(null);
    startTransition(async () => {
      const result = await resetPasswordAction(values);
      if (result?.error) {
        setServerError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <AuthError message={serverError} />

      <div>
        <Label htmlFor="reset-password" className="text-xs font-medium">
          New password
        </Label>
        <PasswordInput
          id="reset-password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          aria-describedby="reset-password-hint"
          aria-invalid={Boolean(errors.password)}
          className="mt-1.5 h-10 bg-background"
          {...register("password")}
        />
        <p
          id="reset-password-hint"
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
        <Label htmlFor="reset-confirm-password" className="text-xs font-medium">
          Confirm new password
        </Label>
        <PasswordInput
          id="reset-confirm-password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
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
            Updating password...
          </>
        ) : (
          "Update password"
        )}
      </Button>
    </form>
  );
}

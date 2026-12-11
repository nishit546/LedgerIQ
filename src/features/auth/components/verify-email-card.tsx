"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resendVerificationAction } from "@/features/auth/actions/auth.actions";
import { AuthError, AuthSuccess } from "@/features/auth/components/auth-error";

export function VerifyEmailCard({
  initialEmail,
  initialError,
}: {
  initialEmail?: string;
  initialError?: string | null;
}) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [cooldown, setCooldown] = useState(0);
  const [serverError, setServerError] = useState<string | null>(
    initialError ?? null
  );
  const [serverSuccess, setServerSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleResend(e: React.FormEvent) {
    e.preventDefault();
    if (cooldown > 0 || isPending) return;

    setServerError(null);
    setServerSuccess(null);

    startTransition(async () => {
      const result = await resendVerificationAction(email);
      if (result.error) {
        setServerError(result.error);
      } else if (result.success) {
        setServerSuccess(result.success);
        setCooldown(60);
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-4 text-xs leading-relaxed text-muted-foreground">
        <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            Why email verification is required
          </p>
          <p>
            LedgerIQ verifies account ownership before granting workspace access
            so financial documents remain isolated to confirmed users. Check your
            inbox—and your spam or promotions folder—for the confirmation link.
          </p>
        </div>
      </div>

      <AuthError message={serverError} />
      <AuthSuccess message={serverSuccess} />

      <form onSubmit={handleResend} className="space-y-3">
        <div>
          <Label htmlFor="verify-email-address" className="text-xs font-medium">
            Account email address
          </Label>
          <Input
            id="verify-email-address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1.5 h-10 bg-background"
          />
        </div>

        <Button
          type="submit"
          variant="outline"
          className="h-10 w-full text-sm font-medium"
          disabled={isPending || cooldown > 0 || !email.trim()}
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Sending verification email...
            </>
          ) : cooldown > 0 ? (
            `Resend available in ${cooldown}s`
          ) : (
            "Resend verification email"
          )}
        </Button>
      </form>

      <div className="text-center">
        <Link
          href={APP_CONFIG.routes.login}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

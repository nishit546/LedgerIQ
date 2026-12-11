"use client";

import { useState, useTransition } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_TIMEZONES,
} from "@/constants/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateProfileAction } from "@/features/auth/actions/auth.actions";
import {
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/features/auth/schemas/auth.schema";
import { AuthError } from "@/features/auth/components/auth-error";

interface ProfileSettingsFormProps {
  email: string;
  initialFullName: string;
  initialCurrency: string;
  initialTimezone: string;
  createdAt: string;
}

export function ProfileSettingsForm({
  email,
  initialFullName,
  initialCurrency,
  initialTimezone,
  createdAt,
}: ProfileSettingsFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: initialFullName,
      preferredCurrency: initialCurrency || "INR",
      timezone: initialTimezone || "Asia/Kolkata",
    },
  });

  function onSubmit(values: ProfileUpdateInput) {
    setServerError(null);
    startTransition(async () => {
      const result = await updateProfileAction(values);
      if (result.error) {
        setServerError(result.error);
        toast.error(result.error);
      } else if (result.success) {
        toast.success(result.success);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <AuthError message={serverError} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="settings-full-name" className="text-xs font-medium">
            Full name
          </Label>
          <Input
            id="settings-full-name"
            type="text"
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
          <Label htmlFor="settings-email" className="text-xs font-medium">
            Email address
          </Label>
          <Input
            id="settings-email"
            type="email"
            value={email}
            readOnly
            disabled
            className="mt-1.5 h-10 bg-muted text-muted-foreground"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Managed by Supabase Authentication.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="settings-currency" className="text-xs font-medium">
            Preferred currency
          </Label>
          <Controller
            name="preferredCurrency"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  if (value) field.onChange(value);
                }}
              >
                <SelectTrigger
                  id="settings-currency"
                  className="mt-1.5 h-10 w-full bg-background"
                >
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_CURRENCIES.map((item) => (
                    <SelectItem key={item.code} value={item.code}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.preferredCurrency ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.preferredCurrency.message}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="settings-timezone" className="text-xs font-medium">
            Timezone
          </Label>
          <Controller
            name="timezone"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  if (value) field.onChange(value);
                }}
              >
                <SelectTrigger
                  id="settings-timezone"
                  className="mt-1.5 h-10 w-full bg-background"
                >
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.timezone ? (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.timezone.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
        <p className="text-xs text-muted-foreground">
          Account created:{" "}
          <span className="font-mono text-foreground">{createdAt}</span>
        </p>
        <Button
          type="submit"
          disabled={isPending || !isDirty}
          className="h-9 px-5 text-sm font-medium"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Saving...
            </>
          ) : (
            "Save preferences"
          )}
        </Button>
      </div>
    </form>
  );
}

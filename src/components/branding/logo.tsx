import { APP_CONFIG } from "@/constants/app";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showTagline?: boolean;
  iconOnly?: boolean;
  variant?: "light" | "dark";
}

export function LogoMark({
  className,
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  const isDark = variant === "dark";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <rect
        width="36"
        height="36"
        rx="8"
        fill={isDark ? "#059669" : "#064E3B"}
      />
      <path
        d="M11 8.5C11 7.67157 11.6716 7 12.5 7H20.5L25 11.5V27.5C25 28.3284 24.3284 29 23.5 29H12.5C11.6716 29 11 28.3284 11 27.5V8.5Z"
        fill={isDark ? "#0F172A" : "#FFFFFF"}
      />
      <path
        d="M20.5 7L25 11.5H21.5C20.9477 11.5 20.5 11.0523 20.5 10.5V7Z"
        fill={isDark ? "#34D399" : "#A7F3D0"}
      />
      <rect
        x="14"
        y="14.5"
        width="8"
        height="2"
        rx="1"
        fill={isDark ? "#F8FAFC" : "#0F172A"}
      />
      <rect
        x="14"
        y="18.5"
        width="5.5"
        height="2"
        rx="1"
        fill={isDark ? "#94A3B8" : "#64748B"}
      />
      <rect
        x="14"
        y="22.5"
        width="8"
        height="2"
        rx="1"
        fill={isDark ? "#34D399" : "#059669"}
      />
      <circle
        cx="24"
        cy="23.5"
        r="3"
        fill={isDark ? "#34D399" : "#059669"}
        stroke={isDark ? "#059669" : "#064E3B"}
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function Logo({
  className,
  showTagline = false,
  iconOnly = false,
  variant = "light",
}: LogoProps) {
  const isDark = variant === "dark";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark variant={variant} />
      {!iconOnly ? (
        <div className="flex flex-col">
          <span
            className={cn(
              "text-lg font-semibold tracking-tight leading-none",
              isDark ? "text-white" : "text-foreground"
            )}
          >
            Ledger
            <span className={isDark ? "text-emerald-400" : "text-primary"}>
              IQ
            </span>
          </span>
          {showTagline ? (
            <span
              className={cn(
                "mt-1 text-[11px] leading-none",
                isDark ? "text-slate-400" : "text-muted-foreground"
              )}
            >
              {APP_CONFIG.tagline}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

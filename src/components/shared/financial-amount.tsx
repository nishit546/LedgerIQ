import { cn } from "@/lib/utils";

interface FinancialAmountProps {
  amount: number;
  currency?: string;
  locale?: string;
  className?: string;
  showSign?: boolean;
}

export function FinancialAmount({
  amount,
  currency = "INR",
  locale = "en-IN",
  className,
  showSign = false,
}: FinancialAmountProps) {
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: showSign ? "exceptZero" : "auto",
  }).format(amount);

  return (
    <span className={cn("tabular-nums font-mono font-medium", className)}>
      {formatted}
    </span>
  );
}

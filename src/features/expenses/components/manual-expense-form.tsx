"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { APP_CONFIG, SUPPORTED_CURRENCIES } from "@/constants/app";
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
import type { CategorySummary } from "@/services/categories.service";

export function ManualExpenseForm({
  categories,
  defaultCurrency,
}: {
  categories: CategorySummary[];
  defaultCurrency: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const [merchantName, setMerchantName] = useState("");
  const [transactionDate, setTransactionDate] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [currency, setCurrency] = useState(defaultCurrency || "INR");
  const [totalAmount, setTotalAmount] = useState("");
  const [taxAmount, setTaxAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  async function submitExpense(verifyImmediately: boolean) {
    if (submitting) return;
    setSubmitting(true);

    const parsedTotal =
      totalAmount.trim() !== "" ? Number.parseFloat(totalAmount) : null;
    const parsedTax =
      taxAmount.trim() !== "" ? Number.parseFloat(taxAmount) : null;

    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_name: merchantName.trim() || null,
          transaction_date: transactionDate || null,
          category_id: categoryId || null,
          currency,
          total_amount: Number.isNaN(parsedTotal) ? null : parsedTotal,
          tax_amount: Number.isNaN(parsedTax) ? null : parsedTax,
          payment_method: paymentMethod.trim() || null,
          description: description.trim() || null,
          notes: notes.trim() || null,
          verifyImmediately,
        }),
      });

      const json = (await res.json()) as {
        expense?: { id: string };
        error?: string;
      };

      if (!res.ok || !json.expense) {
        toast.error(json.error ?? "Unable to save expense.");
        setSubmitting(false);
        return;
      }

      toast.success(
        verifyImmediately
          ? "Manual expense created and verified."
          : "Manual expense saved as draft."
      );
      router.push(`${APP_CONFIG.routes.expenses}/${json.expense.id}`);
      router.refresh();
    } catch {
      toast.error("Network error creating expense.");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitExpense(false);
      }}
      className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-2xs"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="manual-merchant" className="text-xs font-medium">
            Merchant name
          </Label>
          <Input
            id="manual-merchant"
            value={merchantName}
            onChange={(e) => setMerchantName(e.target.value)}
            placeholder="e.g. IndiGo Airlines"
            className="mt-1.5 h-10 bg-background"
          />
        </div>

        <div>
          <Label htmlFor="manual-date" className="text-xs font-medium">
            Transaction date
          </Label>
          <Input
            id="manual-date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            className="mt-1.5 h-10 bg-background font-mono text-xs"
          />
        </div>

        <div>
          <Label htmlFor="manual-category" className="text-xs font-medium">
            Category
          </Label>
          <Select
            value={categoryId}
            onValueChange={(val) => {
              if (val) setCategoryId(val);
            }}
          >
            <SelectTrigger
              id="manual-category"
              className="mt-1.5 h-10 w-full bg-background text-xs"
            >
              <SelectValue placeholder="Select category">
                {categories.find((cat) => cat.id === categoryId)?.name ?? "Select category"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id} className="text-xs">
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="manual-payment" className="text-xs font-medium">
            Payment method
          </Label>
          <Input
            id="manual-payment"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            placeholder="e.g. Corporate Visa, UPI, Cash"
            className="mt-1.5 h-10 bg-background"
          />
        </div>

        <div>
          <Label htmlFor="manual-currency" className="text-xs font-medium">
            Currency
          </Label>
          <Select
            value={currency}
            onValueChange={(val) => {
              if (val) setCurrency(val);
            }}
          >
            <SelectTrigger
              id="manual-currency"
              className="mt-1.5 h-10 w-full bg-background font-mono text-xs"
            >
              <SelectValue placeholder="Currency">
                {SUPPORTED_CURRENCIES.find((c) => c.code === currency)?.label ?? currency}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_CURRENCIES.map((c) => (
                <SelectItem key={c.code} value={c.code} className="font-mono text-xs">
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="manual-total" className="text-xs font-medium">
            Total amount
          </Label>
          <Input
            id="manual-total"
            type="number"
            step="0.01"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1.5 h-10 bg-background font-mono tabular-nums"
          />
        </div>

        <div>
          <Label htmlFor="manual-tax" className="text-xs font-medium">
            Tax amount (optional)
          </Label>
          <Input
            id="manual-tax"
            type="number"
            step="0.01"
            value={taxAmount}
            onChange={(e) => setTaxAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1.5 h-10 bg-background font-mono tabular-nums"
          />
        </div>

        <div>
          <Label htmlFor="manual-desc" className="text-xs font-medium">
            Description (optional)
          </Label>
          <Input
            id="manual-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Client meeting travel"
            className="mt-1.5 h-10 bg-background"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="manual-notes" className="text-xs font-medium">
          Notes (optional)
        </Label>
        <Input
          id="manual-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Internal audit notes"
          className="mt-1.5 h-10 bg-background"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <Button type="submit" variant="outline" disabled={submitting}>
          {submitting ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : null}
          Save as draft
        </Button>
        <Button
          type="button"
          disabled={submitting}
          onClick={() => submitExpense(true)}
        >
          {submitting ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : null}
          Save &amp; Verify
        </Button>
      </div>
    </form>
  );
}

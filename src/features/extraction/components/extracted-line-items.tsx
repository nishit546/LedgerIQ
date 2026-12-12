import { FinancialAmount } from "@/components/shared/financial-amount";

export interface LineItemRow {
  id: string;
  item_name: string;
  quantity: number | null;
  unit_price: number | null;
  tax_amount: number | null;
  total_price: number | null;
}

export function ExtractedLineItems({
  items,
  currency,
}: {
  items: LineItemRow[];
  currency: string | null;
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border bg-background px-3 py-4 text-center text-xs text-muted-foreground">
        No itemized line items were extracted from this document.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[360px] text-left text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-[11px] text-muted-foreground">
            <th className="px-3 py-2 font-medium">Item</th>
            <th className="px-3 py-2 text-right font-medium">Qty</th>
            <th className="px-3 py-2 text-right font-medium">Unit</th>
            <th className="px-3 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.id}>
              <td className="px-3 py-2 font-medium text-foreground">
                {item.item_name}
              </td>
              <td className="px-3 py-2 text-right font-mono text-muted-foreground tabular-nums">
                {item.quantity ?? "—"}
              </td>
              <td className="px-3 py-2 text-right font-mono text-muted-foreground tabular-nums">
                {item.unit_price !== null && currency ? (
                  <FinancialAmount amount={item.unit_price} currency={currency} />
                ) : item.unit_price !== null ? (
                  item.unit_price.toFixed(2)
                ) : (
                  "—"
                )}
              </td>
              <td className="px-3 py-2 text-right font-mono text-foreground tabular-nums">
                {item.total_price !== null && currency ? (
                  <FinancialAmount amount={item.total_price} currency={currency} />
                ) : item.total_price !== null ? (
                  item.total_price.toFixed(2)
                ) : (
                  "Unavailable"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

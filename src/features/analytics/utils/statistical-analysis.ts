import Decimal from "decimal.js";

export function sumDecimal(values: Array<number | string | null | undefined>): number {
  let acc = new Decimal(0);
  for (const v of values) {
    if (v === null || v === undefined || v === "") continue;
    acc = acc.plus(new Decimal(v));
  }
  return acc.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
  }
  return Number(sorted[mid].toFixed(2));
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function interquartileRange(values: number[]): {
  q1: number;
  q3: number;
  iqr: number;
} | null {
  if (values.length < 4) return null;
  const q1 = percentile(values, 0.25);
  const q3 = percentile(values, 0.75);
  if (q1 === null || q3 === null) return null;
  return {
    q1,
    q3,
    iqr: Math.max(0, q3 - q1),
  };
}

export function medianAbsoluteDeviation(values: number[]): {
  med: number;
  mad: number;
} | null {
  const med = median(values);
  if (med === null) return null;
  const deviations = values.map((v) => Math.abs(v - med));
  const mad = median(deviations) ?? 0;
  return { med, mad };
}

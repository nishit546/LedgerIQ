export interface CategoryOption {
  id: string;
  name: string;
}

const KEYWORD_CATEGORY_HINTS: Array<{ pattern: RegExp; category: string }> = [
  { pattern: /\b(uber|ola|rapido|lyft|metro|parking|toll|cab|taxi)\b/i, category: "Transportation" },
  { pattern: /\b(indigo|air india|vistara|spicejet|akasa|emirates|flight|airline|irctc)\b/i, category: "Travel" },
  { pattern: /\b(hotel|resort|inn|marriott|taj|hyatt|lemon tree|oyo|airbnb)\b/i, category: "Accommodation" },
  { pattern: /\b(coffee|cafe|starbucks|blue tokai|zomato|swiggy|restaurant|bistro|dining)\b/i, category: "Food & Dining" },
  { pattern: /\b(indian oil|hpcl|bpcl|shell|petrol|diesel|fuel)\b/i, category: "Fuel" },
  { pattern: /\b(aws|google cloud|vercel|github|figma|notion|slack|adobe|microsoft)\b/i, category: "Software & Subscriptions" },
  { pattern: /\b(pharmacy|apollo|medplus|clinic|hospital|diagnostic)\b/i, category: "Healthcare" },
  { pattern: /\b(blinkit|zepto|bigbasket|dmart|supermarket|grocery)\b/i, category: "Groceries" },
];

export interface ResolvedCategory {
  categoryId: string | null;
  categoryName: string;
}

/**
 * Resolves an AI-suggested category name or merchant/description keyword
 * strictly against authorized database category records. Never invents IDs.
 */
export function resolveAuthorizedCategory(params: {
  suggestedCategory: string | null | undefined;
  merchantName: string | null | undefined;
  description: string | null | undefined;
  categories: CategoryOption[];
}): ResolvedCategory {
  const { suggestedCategory, merchantName, description, categories } = params;

  const byLowerName = new Map<string, CategoryOption>();
  for (const cat of categories) {
    byLowerName.set(cat.name.trim().toLowerCase(), cat);
  }

  if (suggestedCategory && suggestedCategory.trim()) {
    const exact = byLowerName.get(suggestedCategory.trim().toLowerCase());
    if (exact) {
      return { categoryId: exact.id, categoryName: exact.name };
    }
  }

  const combinedContext = `${merchantName ?? ""} ${description ?? ""}`.trim();
  if (combinedContext) {
    for (const hint of KEYWORD_CATEGORY_HINTS) {
      if (hint.pattern.test(combinedContext)) {
        const matched = byLowerName.get(hint.category.toLowerCase());
        if (matched) {
          return { categoryId: matched.id, categoryName: matched.name };
        }
      }
    }
  }

  const uncategorized = byLowerName.get("uncategorized");
  return {
    categoryId: uncategorized?.id ?? null,
    categoryName: uncategorized?.name ?? "Uncategorized",
  };
}

import type { TypedSupabaseClient } from "@/lib/supabase/types";

export interface CategorySummary {
  id: string;
  user_id: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  is_default: boolean;
}

export async function listCategories(
  supabase: TypedSupabaseClient
): Promise<CategorySummary[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, user_id, name, description, icon, color, is_default")
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch categories: ${error.message}`);
  }

  return data ?? [];
}

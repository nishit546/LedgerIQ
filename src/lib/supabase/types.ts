import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export type TypedSupabaseClient = SupabaseClient<Database>;

export type PublicTables = Database["public"]["Tables"];
export type PublicEnums = Database["public"]["Enums"];

export type DbRow<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type DbInsert<T extends keyof PublicTables> = PublicTables[T]["Insert"];
export type DbUpdate<T extends keyof PublicTables> = PublicTables[T]["Update"];

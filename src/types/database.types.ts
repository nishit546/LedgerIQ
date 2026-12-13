/**
 * PROVISIONAL DATABASE TYPES (Phase 03)
 *
 * These TypeScript types mirror the SQL schema in `supabase/migrations/`.
 * Once migrations are applied to a live Supabase project, regenerate actual
 * schema types with:
 *
 *   npx supabase gen types typescript --project-id <your-project-ref> --schema public > src/types/database.types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          preferred_currency: string;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          avatar_url?: string | null;
          preferred_currency?: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          preferred_currency?: string;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          description: string | null;
          icon: string | null;
          color: string | null;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          description?: string | null;
          icon?: string | null;
          color?: string | null;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          name?: string;
          description?: string | null;
          icon?: string | null;
          color?: string | null;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      receipts: {
        Row: {
          id: string;
          user_id: string;
          original_filename: string;
          storage_path: string;
          mime_type: string;
          file_size: number;
          file_hash: string | null;
          page_count: number | null;
          status: Database["public"]["Enums"]["receipt_status"];
          raw_ocr_text: string | null;
          extracted_data: Json | null;
          extraction_metadata: Json | null;
          duplicate_of: string | null;
          uploaded_at: string;
          processed_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          original_filename: string;
          storage_path: string;
          mime_type: string;
          file_size: number;
          file_hash?: string | null;
          page_count?: number | null;
          status?: Database["public"]["Enums"]["receipt_status"];
          raw_ocr_text?: string | null;
          extracted_data?: Json | null;
          extraction_metadata?: Json | null;
          duplicate_of?: string | null;
          uploaded_at?: string;
          processed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          original_filename?: string;
          storage_path?: string;
          mime_type?: string;
          file_size?: number;
          file_hash?: string | null;
          page_count?: number | null;
          status?: Database["public"]["Enums"]["receipt_status"];
          raw_ocr_text?: string | null;
          extracted_data?: Json | null;
          extraction_metadata?: Json | null;
          duplicate_of?: string | null;
          uploaded_at?: string;
          processed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "receipts_duplicate_of_fkey";
            columns: ["duplicate_of"];
            isOneToOne: false;
            referencedRelation: "receipts";
            referencedColumns: ["id"];
          },
        ];
      };
      processing_jobs: {
        Row: {
          id: string;
          user_id: string;
          receipt_id: string;
          status: Database["public"]["Enums"]["processing_status"];
          processing_method: string | null;
          provider: string | null;
          model_name: string | null;
          attempt_number: number;
          progress: number | null;
          processing_time_ms: number | null;
          error_code: string | null;
          error_message: string | null;
          metadata: Json | null;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          receipt_id: string;
          status?: Database["public"]["Enums"]["processing_status"];
          processing_method?: string | null;
          provider?: string | null;
          model_name?: string | null;
          attempt_number?: number;
          progress?: number | null;
          processing_time_ms?: number | null;
          error_code?: string | null;
          error_message?: string | null;
          metadata?: Json | null;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          receipt_id?: string;
          status?: Database["public"]["Enums"]["processing_status"];
          processing_method?: string | null;
          provider?: string | null;
          model_name?: string | null;
          attempt_number?: number;
          progress?: number | null;
          processing_time_ms?: number | null;
          error_code?: string | null;
          error_message?: string | null;
          metadata?: Json | null;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_processing_jobs_receipt_owner";
            columns: ["receipt_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "receipts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      expenses: {
        Row: {
          id: string;
          user_id: string;
          receipt_id: string | null;
          category_id: string | null;
          merchant_name: string | null;
          merchant_address: string | null;
          receipt_number: string | null;
          transaction_date: string | null;
          description: string | null;
          currency: string | null;
          subtotal: number | null;
          tax_amount: number | null;
          discount_amount: number | null;
          total_amount: number | null;
          payment_method: string | null;
          status: Database["public"]["Enums"]["expense_status"];
          extraction_method: string | null;
          confidence_metadata: Json | null;
          validation_flags: Json;
          notes: string | null;
          verified_at: string | null;
          revision: number;
          normalized_merchant: string | null;
          rejection_reason: string | null;
          verification_metadata: Json | null;
          source: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          receipt_id?: string | null;
          category_id?: string | null;
          merchant_name?: string | null;
          merchant_address?: string | null;
          receipt_number?: string | null;
          transaction_date?: string | null;
          description?: string | null;
          currency?: string | null;
          subtotal?: number | null;
          tax_amount?: number | null;
          discount_amount?: number | null;
          total_amount?: number | null;
          payment_method?: string | null;
          status?: Database["public"]["Enums"]["expense_status"];
          extraction_method?: string | null;
          confidence_metadata?: Json | null;
          validation_flags?: Json;
          notes?: string | null;
          verified_at?: string | null;
          revision?: number;
          normalized_merchant?: string | null;
          rejection_reason?: string | null;
          verification_metadata?: Json | null;
          source?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          receipt_id?: string | null;
          category_id?: string | null;
          merchant_name?: string | null;
          merchant_address?: string | null;
          receipt_number?: string | null;
          transaction_date?: string | null;
          description?: string | null;
          currency?: string | null;
          subtotal?: number | null;
          tax_amount?: number | null;
          discount_amount?: number | null;
          total_amount?: number | null;
          payment_method?: string | null;
          status?: Database["public"]["Enums"]["expense_status"];
          extraction_method?: string | null;
          confidence_metadata?: Json | null;
          validation_flags?: Json;
          notes?: string | null;
          verified_at?: string | null;
          revision?: number;
          normalized_merchant?: string | null;
          rejection_reason?: string | null;
          verification_metadata?: Json | null;
          source?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fk_expenses_receipt_owner";
            columns: ["receipt_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "receipts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      expense_items: {
        Row: {
          id: string;
          user_id: string;
          expense_id: string;
          item_name: string;
          quantity: number | null;
          unit_price: number | null;
          tax_amount: number | null;
          total_price: number | null;
          position: number;
          metadata: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          expense_id: string;
          item_name: string;
          quantity?: number | null;
          unit_price?: number | null;
          tax_amount?: number | null;
          total_price?: number | null;
          position?: number;
          metadata?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          expense_id?: string;
          item_name?: string;
          quantity?: number | null;
          unit_price?: number | null;
          tax_amount?: number | null;
          total_price?: number | null;
          position?: number;
          metadata?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_expense_items_expense_owner";
            columns: ["expense_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      reports: {
        Row: {
          id: string;
          user_id: string;
          report_name: string;
          report_number: string;
          description: string | null;
          period_start: string | null;
          period_end: string | null;
          currency: string;
          total_amount: number;
          total_tax: number | null;
          expense_count: number;
          status: Database["public"]["Enums"]["report_status"];
          pdf_storage_path: string | null;
          excel_storage_path: string | null;
          csv_storage_path: string | null;
          business_name: string | null;
          prepared_for: string | null;
          report_config: Json;
          report_snapshot: Json | null;
          snapshot_version: number;
          template_version: string;
          pdf_status: string;
          excel_status: string;
          csv_status: string;
          export_metadata: Json;
          source_report_id: string | null;
          finalized_at: string | null;
          archived_at: string | null;
          generated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          report_name: string;
          report_number: string;
          description?: string | null;
          period_start?: string | null;
          period_end?: string | null;
          currency?: string;
          total_amount?: number;
          total_tax?: number | null;
          expense_count?: number;
          status?: Database["public"]["Enums"]["report_status"];
          pdf_storage_path?: string | null;
          excel_storage_path?: string | null;
          csv_storage_path?: string | null;
          business_name?: string | null;
          prepared_for?: string | null;
          report_config?: Json;
          report_snapshot?: Json | null;
          snapshot_version?: number;
          template_version?: string;
          pdf_status?: string;
          excel_status?: string;
          csv_status?: string;
          export_metadata?: Json;
          source_report_id?: string | null;
          finalized_at?: string | null;
          archived_at?: string | null;
          generated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          report_name?: string;
          report_number?: string;
          description?: string | null;
          period_start?: string | null;
          period_end?: string | null;
          currency?: string;
          total_amount?: number;
          total_tax?: number | null;
          expense_count?: number;
          status?: Database["public"]["Enums"]["report_status"];
          pdf_storage_path?: string | null;
          excel_storage_path?: string | null;
          csv_storage_path?: string | null;
          business_name?: string | null;
          prepared_for?: string | null;
          report_config?: Json;
          report_snapshot?: Json | null;
          snapshot_version?: number;
          template_version?: string;
          pdf_status?: string;
          excel_status?: string;
          csv_status?: string;
          export_metadata?: Json;
          source_report_id?: string | null;
          finalized_at?: string | null;
          archived_at?: string | null;
          generated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      report_items: {
        Row: {
          id: string;
          user_id: string;
          report_id: string;
          expense_id: string;
          expense_snapshot: Json;
          amount: number;
          currency: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          report_id: string;
          expense_id: string;
          expense_snapshot?: Json;
          amount: number;
          currency: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          report_id?: string;
          expense_id?: string;
          expense_snapshot?: Json;
          amount?: number;
          currency?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_report_items_report_owner_currency";
            columns: ["report_id", "user_id", "currency"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id", "user_id", "currency"];
          },
          {
            foreignKeyName: "fk_report_items_expense_owner_currency";
            columns: ["expense_id", "user_id", "currency"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["id", "user_id", "currency"];
          },
        ];
      };
      activity_logs: {
        Row: {
          id: string;
          user_id: string;
          entity_type: string;
          entity_id: string | null;
          action: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          entity_type: string;
          entity_id?: string | null;
          action: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          entity_type?: string;
          entity_id?: string | null;
          action?: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      expense_duplicate_candidates: {
        Row: {
          id: string;
          user_id: string;
          expense_id: string;
          candidate_expense_id: string;
          similarity_score: number;
          detection_method: string;
          matching_signals: Json;
          status: string;
          resolution_reason: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          expense_id: string;
          candidate_expense_id: string;
          similarity_score: number;
          detection_method: string;
          matching_signals?: Json;
          status?: string;
          resolution_reason?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          expense_id?: string;
          candidate_expense_id?: string;
          similarity_score?: number;
          detection_method?: string;
          matching_signals?: Json;
          status?: string;
          resolution_reason?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expense_revisions: {
        Row: {
          id: string;
          user_id: string;
          expense_id: string;
          revision: number;
          action: string;
          changes: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          expense_id: string;
          revision: number;
          action: string;
          changes?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          expense_id?: string;
          revision?: number;
          action?: string;
          changes?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      analytics_insights: {
        Row: {
          id: string;
          user_id: string;
          insight_type: string;
          entity_id: string | null;
          insight_fingerprint: string;
          metadata: Json;
          status: string;
          acknowledged_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          insight_type: string;
          entity_id?: string | null;
          insight_fingerprint: string;
          metadata?: Json;
          status?: string;
          acknowledged_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          insight_type?: string;
          entity_id?: string | null;
          insight_fingerprint?: string;
          metadata?: Json;
          status?: string;
          acknowledged_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      recalculate_draft_report_totals: {
        Args: { p_report_id: string };
        Returns: undefined;
      };
      get_dashboard_summary: {
        Args: {
          p_currency: string;
          p_start_date?: string | null;
          p_end_date?: string | null;
          p_start_ts?: string | null;
          p_end_ts?: string | null;
        };
        Returns: {
          verified_total: number;
          verified_count: number;
          needs_review_count: number;
          total_receipts: number;
          finalized_reports: number;
        }[];
      };
      get_expense_trend: {
        Args: {
          p_currency: string;
          p_start_date?: string | null;
          p_end_date?: string | null;
          p_granularity?: string;
        };
        Returns: {
          bucket_date: string;
          total_amount: number;
          expense_count: number;
        }[];
      };
      get_category_breakdown: {
        Args: {
          p_currency: string;
          p_start_date?: string | null;
          p_end_date?: string | null;
        };
        Returns: {
          category_id: string | null;
          category_name: string;
          category_color: string;
          total_amount: number;
          expense_count: number;
        }[];
      };
      log_user_activity: {
        Args: {
          p_entity_type: string;
          p_entity_id: string | null;
          p_action: string;
          p_metadata?: Json | null;
        };
        Returns: string;
      };
      generate_next_report_number: {
        Args: {
          p_year?: number;
        };
        Returns: string;
      };
      acquire_processing_job: {
        Args: {
          p_receipt_id: string;
          p_processing_method: string;
          p_provider: string;
          p_model_name?: string | null;
          p_stale_seconds?: number;
        };
        Returns: {
          acquired: boolean;
          job_id: string | null;
          attempt_number: number;
          reason: string | null;
        }[];
      };
      complete_processing_job: {
        Args: {
          p_job_id: string;
          p_receipt_id: string;
          p_receipt_status: Database["public"]["Enums"]["receipt_status"];
          p_raw_ocr_text: string | null;
          p_extracted_data: Json;
          p_extraction_metadata: Json;
          p_processing_time_ms: number;
          p_expense: Json;
          p_line_items?: Json;
        };
        Returns: string;
      };
      fail_processing_job: {
        Args: {
          p_job_id: string;
          p_receipt_id: string;
          p_error_code: string;
          p_error_message: string;
          p_processing_time_ms?: number;
        };
        Returns: undefined;
      };
    };
    Enums: {
      receipt_status:
        | "uploaded"
        | "queued"
        | "processing"
        | "extracted"
        | "needs_review"
        | "verified"
        | "failed"
        | "duplicate";
      processing_status:
        | "pending"
        | "processing"
        | "completed"
        | "failed"
        | "cancelled";
      expense_status: "draft" | "needs_review" | "verified" | "rejected";
      report_status: "draft" | "finalized" | "archived";
    };
    CompositeTypes: Record<string, never>;
  };
};

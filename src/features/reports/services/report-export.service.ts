import "server-only";

import type { TypedSupabaseClient } from "@/lib/supabase/types";
import type { Database, Json } from "@/types/database.types";
import { generateReportPdf } from "../exporters/pdf-exporter";
import { generateReportExcel } from "../exporters/excel-exporter";
import { generateReportCsv } from "../exporters/csv-exporter";
import { getCanonicalReportForUser } from "./reports.service";
import type { CanonicalReportData } from "../types/report.types";

export type ReportExportFormat = "pdf" | "excel" | "csv";

const FORMAT_META: Record<
  ReportExportFormat,
  {
    filename: string;
    contentType: string;
    pathColumn: "pdf_storage_path" | "excel_storage_path" | "csv_storage_path";
    statusColumn: "pdf_status" | "excel_status" | "csv_status";
  }
> = {
  pdf: {
    filename: "report.pdf",
    contentType: "application/pdf",
    pathColumn: "pdf_storage_path",
    statusColumn: "pdf_status",
  },
  excel: {
    filename: "report.xlsx",
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pathColumn: "excel_storage_path",
    statusColumn: "excel_status",
  },
  csv: {
    filename: "report.csv",
    contentType: "text/csv; charset=utf-8",
    pathColumn: "csv_storage_path",
    statusColumn: "csv_status",
  },
};

type ReportUpdate = Database["public"]["Tables"]["reports"]["Update"];

function buildExportUpdate(
  format: ReportExportFormat,
  status: "generating" | "generated" | "failed",
  extra?: {
    storagePath?: string;
    exportMetadata?: Record<string, Json>;
    generatedAt?: string;
  }
): ReportUpdate {
  const base: ReportUpdate = {};
  if (format === "pdf") {
    base.pdf_status = status;
    if (extra?.storagePath) base.pdf_storage_path = extra.storagePath;
  } else if (format === "excel") {
    base.excel_status = status;
    if (extra?.storagePath) base.excel_storage_path = extra.storagePath;
  } else {
    base.csv_status = status;
    if (extra?.storagePath) base.csv_storage_path = extra.storagePath;
  }
  if (extra?.exportMetadata) base.export_metadata = extra.exportMetadata;
  if (extra?.generatedAt) base.generated_at = extra.generatedAt;
  return base;
}

export async function generateExportBuffer(
  canonical: CanonicalReportData,
  format: ReportExportFormat
): Promise<{ buffer: Buffer; byteLength: number; durationMs: number }> {
  if (format === "pdf") {
    return generateReportPdf(canonical);
  }
  if (format === "excel") {
    return generateReportExcel(canonical);
  }
  return generateReportCsv(canonical);
}

export async function generateAndStoreReportExport(
  supabase: TypedSupabaseClient,
  userId: string,
  userEmail: string | null,
  reportId: string,
  format: ReportExportFormat
): Promise<{
  ok: boolean;
  statusCode: number;
  error?: string;
  storagePath?: string;
  byteLength?: number;
  durationMs?: number;
}> {
  const loaded = await getCanonicalReportForUser(
    supabase,
    userId,
    userEmail,
    reportId
  );

  if (!loaded) {
    return { ok: false, statusCode: 404, error: "Report not found." };
  }

  if (loaded.report.status === "draft") {
    return {
      ok: false,
      statusCode: 409,
      error: "Finalize the report before generating persistent exports.",
    };
  }

  const meta = FORMAT_META[format];
  const storagePath = `${userId}/${reportId}/${meta.filename}`;

  await supabase
    .from("reports")
    .update(buildExportUpdate(format, "generating"))
    .eq("id", reportId)
    .eq("user_id", userId);

  try {
    const generated = await generateExportBuffer(loaded.canonical, format);

    const { error: uploadErr } = await supabase.storage
      .from("reports")
      .upload(storagePath, generated.buffer, {
        contentType: meta.contentType,
        upsert: true,
      });

    if (uploadErr) {
      await supabase
        .from("reports")
        .update(buildExportUpdate(format, "failed"))
        .eq("id", reportId)
        .eq("user_id", userId);

      await supabase.rpc("log_user_activity", {
        p_entity_type: "report",
        p_entity_id: reportId,
        p_action: "report_export_failed",
        p_metadata: { format, reason: "storage_upload_failed" },
      });

      return {
        ok: false,
        statusCode: 500,
        error: "Failed to store generated report export.",
      };
    }

    const existingMeta =
      loaded.report.export_metadata &&
      typeof loaded.report.export_metadata === "object" &&
      !Array.isArray(loaded.report.export_metadata)
        ? (loaded.report.export_metadata as Record<string, Json>)
        : {};

    const updatedMeta: Record<string, Json> = {
      ...existingMeta,
      [format]: {
        byteLength: generated.byteLength,
        durationMs: generated.durationMs,
        generatedAt: new Date().toISOString(),
      },
    };

    await supabase
      .from("reports")
      .update(
        buildExportUpdate(format, "generated", {
          storagePath,
          exportMetadata: updatedMeta,
          generatedAt: new Date().toISOString(),
        })
      )
      .eq("id", reportId)
      .eq("user_id", userId);

    await supabase.rpc("log_user_activity", {
      p_entity_type: "report",
      p_entity_id: reportId,
      p_action: "report_export_generated",
      p_metadata: {
        format,
        byte_length: generated.byteLength,
        duration_ms: generated.durationMs,
      },
    });

    return {
      ok: true,
      statusCode: 200,
      storagePath,
      byteLength: generated.byteLength,
      durationMs: generated.durationMs,
    };
  } catch {
    await supabase
      .from("reports")
      .update(buildExportUpdate(format, "failed"))
      .eq("id", reportId)
      .eq("user_id", userId);

    await supabase.rpc("log_user_activity", {
      p_entity_type: "report",
      p_entity_id: reportId,
      p_action: "report_export_failed",
      p_metadata: { format, reason: "generation_error" },
    });

    return {
      ok: false,
      statusCode: 500,
      error: `Failed to generate ${format.toUpperCase()} export.`,
    };
  }
}

export async function downloadReportExportBuffer(
  supabase: TypedSupabaseClient,
  userId: string,
  userEmail: string | null,
  reportId: string,
  format: ReportExportFormat
): Promise<{
  ok: boolean;
  statusCode: number;
  error?: string;
  buffer?: Buffer;
  contentType?: string;
  reportNumber?: string;
}> {
  const loaded = await getCanonicalReportForUser(
    supabase,
    userId,
    userEmail,
    reportId
  );

  if (!loaded) {
    return { ok: false, statusCode: 404, error: "Report not found." };
  }

  const meta = FORMAT_META[format];
  const existingPath = loaded.report[meta.pathColumn];

  // Serve from private storage if already generated for finalized/archived report
  if (
    loaded.report.status !== "draft" &&
    existingPath &&
    loaded.report[meta.statusColumn] === "generated"
  ) {
    const { data: blob, error: dlErr } = await supabase.storage
      .from("reports")
      .download(existingPath);

    if (!dlErr && blob) {
      const ab = await blob.arrayBuffer();
      return {
        ok: true,
        statusCode: 200,
        buffer: Buffer.from(ab),
        contentType: meta.contentType,
        reportNumber: loaded.report.report_number,
      };
    }
  }

  // For finalized/archived reports without cached file yet, generate & store
  if (loaded.report.status !== "draft") {
    const genRes = await generateAndStoreReportExport(
      supabase,
      userId,
      userEmail,
      reportId,
      format
    );
    if (!genRes.ok) {
      return {
        ok: false,
        statusCode: genRes.statusCode,
        error: genRes.error,
      };
    }
    const generated = await generateExportBuffer(loaded.canonical, format);
    return {
      ok: true,
      statusCode: 200,
      buffer: generated.buffer,
      contentType: meta.contentType,
      reportNumber: loaded.report.report_number,
    };
  }

  // Draft preview download (on-demand without persisting as finalized)
  const generated = await generateExportBuffer(loaded.canonical, format);
  return {
    ok: true,
    statusCode: 200,
    buffer: generated.buffer,
    contentType: meta.contentType,
    reportNumber: loaded.report.report_number,
  };
}

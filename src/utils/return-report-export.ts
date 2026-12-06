import moment from "moment";
import {
  buildAndDownloadExcel,
  resolveThemeArgb,
  argbToRgbTuple,
} from "@/utils/excel-export";
import {
  buildDynamicExcelPayload,
  buildDynamicPdfPayload,
  type ExportColumnDef,
} from "@/utils/report-export-columns";
import {
  type ReportCompanyMeta,
  generateAndDownloadCorporatePdf,
} from "@/utils/trade-report-helpers";

/**
 * Shared Excel / PDF exporters for the Sales Return and Purchase Return reports.
 * Domain-specific parts (column builders, titles, file names) are passed in.
 */

type RgbTuple = ReturnType<typeof argbToRgbTuple>;

// ---------------------------------------------------------------------------
// Tab 1: Return vouchers
// ---------------------------------------------------------------------------

export interface ReturnVoucherExportOptions<T> {
  buildColumns: (themeRgb: RgbTuple) => ExportColumnDef<T>[];
  /** e.g. "sales return" → "No sales return records available to export" */
  emptyLabel: string;
  /** e.g. "Sales_Return_Report" */
  fileBase: string;
  /** e.g. "Sales Return Report" (also used as the Excel sheet name) */
  reportTitle: string;
  /** Adds "Total Returns: N" to the PDF header when true. */
  pdfShowTotalLabel: boolean;
}

const sumVoucherTotals = (records: { itemsCount: number; refundAmount: number }[]) =>
  records.reduce(
    (acc, r) => {
      acc.sumItems += r.itemsCount;
      acc.sumRefund += r.refundAmount;
      return acc;
    },
    { sumItems: 0, sumRefund: 0 }
  );

export async function exportReturnVouchersExcel<T extends { itemsCount: number; refundAmount: number }>(
  records: T[],
  meta: ReportCompanyMeta,
  visibleColumns: Record<string, boolean> | undefined,
  opts: ReturnVoucherExportOptions<T>
): Promise<number> {
  if (!records || records.length === 0) {
    throw new Error(`No ${opts.emptyLabel} records available to export`);
  }

  const totals = sumVoucherTotals(records);
  const themeRgb = argbToRgbTuple(resolveThemeArgb());
  const columns = opts.buildColumns(themeRgb);
  const { rows, totalRow, totalSummarySpan } = buildDynamicExcelPayload(
    records,
    columns,
    totals,
    `TOTAL SUMMARY (${records.length} Returns)`,
    visibleColumns
  );

  await buildAndDownloadExcel(rows, totalRow, {
    ...meta,
    fileName: `${opts.fileBase}_${moment().format("YYYY-MM-DD")}.xlsx`,
    sheetName: opts.reportTitle,
    reportTitle: opts.reportTitle,
    totalLabel: "Total Returns",
    totalSummarySpan,
    includeSignatures: true,
  });

  return rows.length;
}

export async function downloadReturnVouchersPdf<T extends { itemsCount: number; refundAmount: number }>(
  records: T[],
  meta: ReportCompanyMeta,
  visibleColumns: Record<string, boolean> | undefined,
  opts: ReturnVoucherExportOptions<T>
): Promise<void> {
  if (!records || records.length === 0) {
    throw new Error(`No ${opts.emptyLabel} records available to download PDF`);
  }

  const totals = sumVoucherTotals(records);
  const themeRgb = argbToRgbTuple(resolveThemeArgb());
  const columns = opts.buildColumns(themeRgb);
  const { headers, bodyRows, columnStyles } = buildDynamicPdfPayload(
    records,
    columns,
    totals,
    `TOTAL SUMMARY (${records.length} Returns)`,
    { visibleColumns }
  );

  await generateAndDownloadCorporatePdf({
    fileName: `${opts.fileBase}_${moment().format("YYYY-MM-DD")}.pdf`,
    reportTitle: opts.reportTitle,
    ...(opts.pdfShowTotalLabel ? { metaRightLabel: `Total Returns: ${records.length}` } : {}),
    headers,
    bodyRows,
    columnStyles,
    meta,
  });
}

// ---------------------------------------------------------------------------
// Tab 2: Product-wise returns
// ---------------------------------------------------------------------------

export interface ProductReturnExportOptions<T> {
  buildColumns: (grandTotalAmount: number, themeRgb: RgbTuple) => ExportColumnDef<T>[];
  /** e.g. "Product_Sales_Return_Report" */
  fileBase: string;
  /** Excel sheet name, e.g. "Product Returns" */
  sheetName: string;
  /** e.g. "Product-Wise Sales Return Report" */
  reportTitle: string;
}

const sumProductTotals = (
  products: { totalQuantity: number; totalAmount: number; returnCount: number }[]
) =>
  products.reduce(
    (acc, p) => {
      acc.totalQuantity += p.totalQuantity;
      acc.totalAmount += p.totalAmount;
      acc.totalVouchers += p.returnCount;
      return acc;
    },
    { totalQuantity: 0, totalAmount: 0, totalVouchers: 0 }
  );

type ProductSummaryRow = { totalQuantity: number; totalAmount: number; returnCount: number };

export async function exportProductReturnsExcel<T extends ProductSummaryRow>(
  products: T[],
  meta: ReportCompanyMeta,
  visibleColumns: Record<string, boolean> | undefined,
  opts: ProductReturnExportOptions<T>
): Promise<number> {
  if (!products || products.length === 0) {
    throw new Error("No product return records available to export");
  }

  const totals = sumProductTotals(products);
  const themeRgb = argbToRgbTuple(resolveThemeArgb());
  const columns = opts.buildColumns(totals.totalAmount, themeRgb);
  const { rows, totalRow, totalSummarySpan } = buildDynamicExcelPayload(
    products,
    columns,
    totals,
    `TOTAL SUMMARY (${products.length} Products)`,
    visibleColumns
  );

  await buildAndDownloadExcel(rows, totalRow, {
    ...meta,
    fileName: `${opts.fileBase}_${moment().format("YYYY-MM-DD")}.xlsx`,
    sheetName: opts.sheetName,
    reportTitle: opts.reportTitle,
    totalLabel: "Total Products",
    totalSummarySpan,
    includeSignatures: true,
  });

  return rows.length;
}

export async function downloadProductReturnsPdf<T extends ProductSummaryRow>(
  products: T[],
  meta: ReportCompanyMeta,
  visibleColumns: Record<string, boolean> | undefined,
  opts: ProductReturnExportOptions<T>
): Promise<void> {
  if (!products || products.length === 0) {
    throw new Error("No product return records available to download PDF");
  }

  const totals = sumProductTotals(products);
  const themeRgb = argbToRgbTuple(resolveThemeArgb());
  const columns = opts.buildColumns(totals.totalAmount, themeRgb);
  const { headers, bodyRows, columnStyles } = buildDynamicPdfPayload(
    products,
    columns,
    totals,
    `TOTAL SUMMARY (${products.length} Products)`,
    { visibleColumns }
  );

  await generateAndDownloadCorporatePdf({
    fileName: `${opts.fileBase}_${moment().format("YYYY-MM-DD")}.pdf`,
    reportTitle: opts.reportTitle,
    metaRightLabel: `Total Products: ${products.length}`,
    headers,
    bodyRows,
    columnStyles,
    meta,
  });
}

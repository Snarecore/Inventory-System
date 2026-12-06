import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaPlus } from "react-icons/fa";

import PageHeader from "@/components/page-header/PageHeader";
import RefreshButton from "@/components/table-components/RefreshButton";
import Button from "@/components/button/Button";
import Search from "@/components/table-components/Search";
import DateRangePicker from "@/components/date-range-picker/DateRangePicker";
import DeleteModal from "@/components/modal/DeleteModal";
import EmptyState from "@/components/empty-state/EmptyState";
import TableSkeleton from "@/components/skeleton/TableSkeleton";
import {
  TableContainer,
  TableToolbar,
  TableScroll,
  Table,
  TableHead,
  TableTh,
  TableBody,
  TablePaginationFooter,
  TableActionButtons,
  TableFilterSelect,
} from "@/components/common";

import {
  useQuotationListQuery,
  useDeleteQuotationMutation,
} from "@/hooks/useQuotationQueries";
import {
  useWorkOrderListQuery,
  useDeleteWorkOrderMutation,
} from "@/hooks/useWorkOrderQueries";
import { useBusinessProfileQuery } from "@/hooks/useBusinessProfile";
import { useInvoiceProfileSetupQuery } from "@/hooks/useInvoiceProfileSetup";
import {
  openQuotationPdfPreview,
  openWorkOrderPdfPreview,
} from "@/utils/trade-invoice-pdf";
import { showErrorToast } from "@/utils/toast-utils";
import { formatMoney } from "@/utils/formatters";
import { useDebounce } from "@/hooks/useDebounce";
import type { TradeDocumentType } from "@/components/trade/TradeDocumentForm";

/**
 * Shared list page for Quotations and Work Orders.
 * All per-document differences live in TRADE_DOCUMENT_LIST_CONFIG.
 */
type PdfExtras = { businessProfile: any; invoiceSetup: any; autoPrint?: boolean };

interface TradeDocumentListConfig {
  partyPrefix: "customer" | "supplier";
  dateField: "quotationDate" | "orderDate";
  detailsField: "quotationDetails" | "workOrderDetails";
  hasDeliveryDate: boolean;
  createPath: string;
  editPath: (id: number | string | undefined) => string;
  tableMinWidth: number;
  columnCount: number;
  useListQuery: () => any;
  useDeleteMutation: () => any;
  openPdf: (item: any, extras: PdfExtras) => Promise<unknown>;
  /** Fallback text for a missing party name; translated when `translate` is true. */
  emptyPartyName: { text: string; translate: boolean };
  text: {
    headerTitle: string;
    headerDescription: string;
    newLabel: string;
    searchPlaceholder: string;
    refreshError: string;
    loadError: string;
    emptyTitle: string;
    emptyDescription: string;
    partyColumn: string;
    dateColumn: string;
    viewTitle: string;
    printTitle: string;
    entityLabel: string;
    deleteTitle: string;
    deleteMessage: string;
    /** Lower-case label used in (untranslated) PDF error messages. */
    pdfLabel: string;
  };
}

const TRADE_DOCUMENT_LIST_CONFIG: Record<TradeDocumentType, TradeDocumentListConfig> = {
  quotation: {
    partyPrefix: "customer",
    dateField: "quotationDate",
    detailsField: "quotationDetails",
    hasDeliveryDate: false,
    createPath: "/admin/create-quotation",
    editPath: (id) => `/admin/edit-quotation/${id}`,
    tableMinWidth: 780,
    columnCount: 7,
    useListQuery: useQuotationListQuery,
    useDeleteMutation: useDeleteQuotationMutation,
    openPdf: (item, extras) => openQuotationPdfPreview({ quotation: item, ...extras }),
    emptyPartyName: { text: "Walk-in Customer", translate: true },
    text: {
      headerTitle: "Quotations",
      headerDescription: "Manage pricing quotations, client estimates and terms of sale",
      newLabel: "New Quotation",
      searchPlaceholder: "Search quotations...",
      refreshError: "Could not refresh quotations.",
      loadError: "Could not load quotations",
      emptyTitle: "No Quotations Found",
      emptyDescription: "There are no quotation records matching your search or filters.",
      partyColumn: "Customer",
      dateColumn: "Date",
      viewTitle: "View Quotation",
      printTitle: "Print Quotation",
      entityLabel: "quotations",
      deleteTitle: "Delete Quotation",
      deleteMessage:
        "Are you sure you want to delete this quotation? This action cannot be undone.",
      pdfLabel: "quotation",
    },
  },
  workOrder: {
    partyPrefix: "supplier",
    dateField: "orderDate",
    detailsField: "workOrderDetails",
    hasDeliveryDate: true,
    createPath: "/admin/create-work-order",
    editPath: (id) => `/admin/edit-work-order/${id}`,
    tableMinWidth: 820,
    columnCount: 8,
    useListQuery: useWorkOrderListQuery,
    useDeleteMutation: useDeleteWorkOrderMutation,
    openPdf: (item, extras) => openWorkOrderPdfPreview({ workOrder: item, ...extras }),
    emptyPartyName: { text: "—", translate: false },
    text: {
      headerTitle: "Work Orders",
      headerDescription:
        "Manage supplier purchase work orders, procurement schedules and supply terms",
      newLabel: "New Work Order",
      searchPlaceholder: "Search work orders...",
      refreshError: "Could not refresh work orders.",
      loadError: "Could not load work orders",
      emptyTitle: "No Work Orders Found",
      emptyDescription: "There are no work order records matching your search or filters.",
      partyColumn: "Supplier",
      dateColumn: "Order Date",
      viewTitle: "View Work Order",
      printTitle: "Print Work Order",
      entityLabel: "work orders",
      deleteTitle: "Delete Work Order",
      deleteMessage:
        "Are you sure you want to delete this work order? This action cannot be undone.",
      pdfLabel: "work order",
    },
  },
};

export interface TradeDocumentListProps {
  docType: TradeDocumentType;
}

export const TradeDocumentList: React.FC<TradeDocumentListProps> = ({ docType }) => {
  const cfg = TRADE_DOCUMENT_LIST_CONFIG[docType];
  const { text, dateField, partyPrefix } = cfg;
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    data: documentList = [],
    isLoading,
    isRefetching,
    refetch,
    isError,
    error,
  } = cfg.useListQuery();
  const { data: businessProfile } = useBusinessProfileQuery();
  const { data: invoiceSetup } = useInvoiceProfileSetupQuery();
  const deleteMutation = cfg.useDeleteMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("latest");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [documentToDelete, setDocumentToDelete] = useState<any | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const handleViewDocument = async (item: any) => {
    try {
      await cfg.openPdf(item, { businessProfile, invoiceSetup });
    } catch (err) {
      console.error(`Failed to generate ${text.pdfLabel} PDF preview:`, err);
      showErrorToast(`Could not generate ${text.pdfLabel} PDF preview`);
    }
  };

  const handlePrintDocument = async (item: any) => {
    try {
      await cfg.openPdf(item, { businessProfile, invoiceSetup, autoPrint: true });
    } catch (err) {
      console.error(`Failed to generate ${text.pdfLabel} PDF for printing:`, err);
      showErrorToast(`Could not generate ${text.pdfLabel} PDF for printing`);
    }
  };

  const partyName = (item: any): string | undefined => item[`${partyPrefix}Name`];
  const partyPhone = (item: any): string | undefined => item[`${partyPrefix}Phone`];

  // Filter & Sort directly without useMemo
  let filteredList: any[] = [...documentList];
  if (debouncedSearch.trim()) {
    const q = debouncedSearch.toLowerCase().trim();
    filteredList = filteredList.filter(
      (item) =>
        String(item.id || "").includes(q) ||
        String(item.localId || "").includes(q) ||
        (partyName(item) && partyName(item)!.toLowerCase().includes(q)) ||
        (partyPhone(item) && partyPhone(item)!.includes(q))
    );
  }

  if (customStartDate || customEndDate) {
    const start = customStartDate ? moment(customStartDate).startOf("day") : null;
    const end = customEndDate ? moment(customEndDate).endOf("day") : null;
    filteredList = filteredList.filter((item) => {
      if (!item[dateField]) return false;
      const d = moment(item[dateField]);
      if (start && d.isBefore(start)) return false;
      if (end && d.isAfter(end)) return false;
      return true;
    });
  }

  if (sortBy === "latest") {
    filteredList.sort(
      (a, b) =>
        new Date(b[dateField] || 0).getTime() -
        new Date(a[dateField] || 0).getTime()
    );
  } else if (sortBy === "oldest") {
    filteredList.sort(
      (a, b) =>
        new Date(a[dateField] || 0).getTime() -
        new Date(b[dateField] || 0).getTime()
    );
  } else if (sortBy === "deliveryAsc" && cfg.hasDeliveryDate) {
    filteredList.sort(
      (a, b) =>
        new Date(a.deliveryDate || 0).getTime() -
        new Date(b.deliveryDate || 0).getTime()
    );
  } else if (sortBy === "amountDesc") {
    filteredList.sort(
      (a, b) => Number(b.totalAmount || 0) - Number(a.totalAmount || 0)
    );
  } else if (sortBy === "amountAsc") {
    filteredList.sort(
      (a, b) => Number(a.totalAmount || 0) - Number(b.totalAmount || 0)
    );
  }

  const totalItems = filteredList.length;
  const pageCount = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const start = (currentPage - 1) * itemsPerPage;
  const paginatedList = filteredList.slice(start, start + itemsPerPage);

  const handleConfirmDelete = async () => {
    if (!documentToDelete?.id) return;
    try {
      await deleteMutation.mutateAsync(documentToDelete.id);
    } catch {
      // The mutation hook reports the error; keep the confirmation open.
      return;
    }
    setIsDeleteModalOpen(false);
    setDocumentToDelete(null);
  };

  const sortOptions = [
    { value: "latest", label: t("Latest First") },
    { value: "oldest", label: t("Oldest First") },
    ...(cfg.hasDeliveryDate ? [{ value: "deliveryAsc", label: t("Delivery Date") }] : []),
    { value: "amountDesc", label: t("Highest Value") },
    { value: "amountAsc", label: t("Lowest Value") },
  ];

  return (
    <div className="space-y-3 p-2 sm:p-3">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <PageHeader
          headerTitle={text.headerTitle}
          headerDescription={text.headerDescription}
        />
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <RefreshButton onClick={() => refetch()} isLoading={isLoading || isRefetching} />
          <Button
            label={t(text.newLabel)}
            onClick={() => navigate(cfg.createPath)}
            color="var(--primary-color)"
            hoverColor="var(--primary-color-hover)"
            icon={<FaPlus className="text-white text-xs" />}
          />
        </div>
      </div>

      {/* Table Section */}
      <TableContainer>
        <TableToolbar>
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <div className="w-full sm:w-48 md:w-56 shrink-0">
              <Search
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                onSearchChange={(val) => {
                  setSearchQuery(val);
                  setCurrentPage(1);
                }}
                placeholder={t(text.searchPlaceholder)}
              />
            </div>

            <div className="w-[calc(50%-4px)] sm:w-40 lg:w-44 shrink-0 z-50">
              <DateRangePicker
                startDate={customStartDate}
                endDate={customEndDate}
                selectedPreset={dateFilter}
                onPresetChange={(preset) => {
                  setDateFilter(preset);
                  setCurrentPage(1);
                }}
                onChange={({ startDate, endDate, label }) => {
                  setCustomStartDate(startDate);
                  setCustomEndDate(endDate);
                  setDateFilter(label || "custom");
                  setCurrentPage(1);
                }}
                size="sm"
                inputClassName="!h-8 !rounded-lg !py-0"
              />
            </div>

            <TableFilterSelect
              value={sortBy}
              onChange={(val) => {
                setSortBy(val);
                setCurrentPage(1);
              }}
              className="w-[calc(50%-4px)] sm:w-36 shrink-0"
              options={sortOptions}
            />
          </div>
        </TableToolbar>

        {isError && documentList.length > 0 && (
          <div
            role="alert"
            className="mx-3 mt-2 rounded-md border border-[var(--ui-danger-border)] bg-[var(--ui-danger-light)] px-3 py-2 text-sm text-[var(--ui-danger-dark)]"
          >
            {error instanceof Error
              ? error.message
              : t(text.refreshError)}
          </div>
        )}

        <TableScroll>
          {isLoading ? (
            <TableSkeleton columnCount={cfg.columnCount} rowCount={8} />
          ) : isError && documentList.length === 0 ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center py-10 text-center"
            >
              <p className="font-semibold text-lg">
                {t(text.loadError)}
              </p>
              <p className="text-[var(--ui-text-muted)] text-sm">
                {error instanceof Error
                  ? error.message
                  : t("Please try again.")}
              </p>
            </div>
          ) : paginatedList.length === 0 ? (
            <EmptyState
              title={t(text.emptyTitle)}
              description={t(text.emptyDescription)}
            />
          ) : (
            <Table minWidth={cfg.tableMinWidth}>
              <TableHead rowClassName="!bg-[var(--primary-color-dark)] [&>th]:!text-[var(--ui-surface)] [&>th]:!text-[11px] [&>th]:!py-2 [&>th]:!px-2.5">
                <TableTh align="center" width={40}>
                  {t("SL")}
                </TableTh>
                <TableTh align="left">{t("Ref No")}</TableTh>
                <TableTh align="left">{t(text.partyColumn)}</TableTh>
                <TableTh align="left">{t("Phone")}</TableTh>
                <TableTh align="left">{t(text.dateColumn)}</TableTh>
                {cfg.hasDeliveryDate && (
                  <TableTh align="left">{t("Delivery Date")}</TableTh>
                )}
                <TableTh align="center">{t("Items")}</TableTh>
                <TableTh align="right">{t("Total (৳)")}</TableTh>
                <TableTh align="center" width={100}>
                  {t("Actions")}
                </TableTh>
              </TableHead>
              <TableBody>
                {paginatedList.map((item, index) => {
                  const sl = (currentPage - 1) * itemsPerPage + index + 1;
                  const itemsCount = item[cfg.detailsField]?.length || 0;
                  return (
                    <tr
                      key={item.id ?? index}
                      className="hover:bg-[var(--primary-color-light)]/40 transition-colors"
                    >
                      <td className="py-2 px-2.5 text-center text-[11px] font-normal text-[var(--ui-text-muted)]">
                        {sl}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-semibold tabular-nums text-[var(--ui-text)] whitespace-nowrap">
                        {item.localId ?? item.local_id ?? "—"}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {partyName(item) ||
                          (cfg.emptyPartyName.translate
                            ? t(cfg.emptyPartyName.text)
                            : cfg.emptyPartyName.text)}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text-muted)] whitespace-nowrap">
                        {partyPhone(item) || "—"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item[dateField]
                          ? moment(item[dateField]).format("DD MMM, YYYY")
                          : "—"}
                      </td>
                      {cfg.hasDeliveryDate && (
                        <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text)] whitespace-nowrap">
                          {item.deliveryDate ? (
                            <span className="flex items-center gap-1 text-[var(--ui-info)] font-medium">
                              {moment(item.deliveryDate).format("DD MMM, YYYY")}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                      <td className="py-2 px-2.5 text-center">
                        <span className="inline-block px-1.5 py-0.5 bg-[var(--ui-surface-sunken)] text-[var(--ui-text)] rounded text-[11px] font-normal">
                          {itemsCount}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right text-xs font-medium text-[var(--ui-text)] whitespace-nowrap">
                        ৳ {formatMoney(Number(item.totalAmount) || 0)}
                      </td>
                      <td className="py-1.5 px-2.5 text-center whitespace-nowrap">
                        <TableActionButtons
                          onView={() => handleViewDocument(item)}
                          onPrint={() => handlePrintDocument(item)}
                          onEdit={() => navigate(cfg.editPath(item.id))}
                          onDelete={() => {
                            setDocumentToDelete(item);
                            setIsDeleteModalOpen(true);
                          }}
                          viewTitle={t(text.viewTitle)}
                          printTitle={t(text.printTitle)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableScroll>

        {!isLoading && (
          <TablePaginationFooter
            totalCount={totalItems}
            pageCount={pageCount}
            currentPageNumber={currentPage}
            dataLimit={itemsPerPage}
            setDataLimit={setItemsPerPage}
            setCurrentPageNumber={setCurrentPage}
            handlePagination={({ selected }) => setCurrentPage(selected + 1)}
            entityLabel={t(text.entityLabel)}
          />
        )}
      </TableContainer>

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDocumentToDelete(null);
        }}
        onDelete={handleConfirmDelete}
        title={t(text.deleteTitle)}
        message={t(text.deleteMessage)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};

export default TradeDocumentList;

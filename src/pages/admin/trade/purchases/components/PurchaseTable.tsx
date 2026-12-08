import React, { useState, useRef, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FiChevronDown, FiCopy, FiCheck } from "react-icons/fi";
import Search from "@/components/table-components/Search";
import DateRangePicker from "@/components/date-range-picker/DateRangePicker";
import EmptyState from "@/components/empty-state/EmptyState";
import TableSkeleton from "@/components/skeleton/TableSkeleton";
import Pagination from "@/components/pagination";
import {
  TableContainer,
  TableToolbar,
  TableScroll,
  Table,
  TableHead,
  TableTh,
  TableBody,
  TableRow,
  TableCell,
  TablePaginationFooter,
  TableActionButtons,
  TableFilterSelect,
} from "@/components/common";
import ColumnVisibilityDropdown, { type ColumnItem } from "@/components/table-components/ColumnVisibilityDropdown";
import type { PurchaseItem, PartyItem } from "@/types";
import { FaPhone, FaCalendarAlt, FaSearch, FaFileExcel } from "react-icons/fa";
import { exportPurchasesToExcel } from "@/utils/excel-export";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";
import { formatMoney } from "@/utils/formatters";
import { usePermission } from "@/hooks/usePermission";
import { getCleanOrderNo } from "@/pages/admin/trade/sales/hooks/useSalesQueries";

interface PurchaseTableProps {
  purchases: PurchaseItem[];
  exportablePurchases?: PurchaseItem[];
  totalCount: number;
  isLoading?: boolean;
  isFetching?: boolean;
  returnedInvoiceSet?: Set<string>;
  pageCount: number;
  currentPageNumber: number;
  setCurrentPageNumber: React.Dispatch<React.SetStateAction<number>>;
  dataLimit: number;
  setDataLimit: React.Dispatch<React.SetStateAction<number>>;
  handlePagination: (paginationData: { selected: number }) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  paymentMethodFilter: string;
  setPaymentMethodFilter: (method: string) => void;
  supplierFilter: string;
  setSupplierFilter: (supplierId: string) => void;
  suppliersList?: PartyItem[];
  dateFilter?: string;
  setDateFilter?: (filter: string) => void;
  customStartDate?: string;
  setCustomStartDate?: (date: string) => void;
  customEndDate?: string;
  setCustomEndDate?: (date: string) => void;
  sortBy?: string;
  setSortBy?: (sort: string) => void;
  onView?: (purchase: PurchaseItem) => void;
  onEdit: (purchase: PurchaseItem) => void;
  onPrint: (purchase: PurchaseItem) => void;
  onReturn?: (purchase: PurchaseItem) => void;
  onDelete?: (purchase: PurchaseItem) => void;
  onExport?: () => void;
}

export const PurchaseTable: React.FC<PurchaseTableProps> = ({
  purchases,
  exportablePurchases,
  totalCount,
  isLoading,
  returnedInvoiceSet,
  pageCount,
  currentPageNumber,
  setCurrentPageNumber,
  dataLimit,
  setDataLimit,
  handlePagination,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  paymentMethodFilter,
  setPaymentMethodFilter,
  supplierFilter,
  setSupplierFilter,
  suppliersList = [],
  dateFilter = "all",
  setDateFilter,
  customStartDate = "",
  setCustomStartDate,
  customEndDate = "",
  setCustomEndDate,
  sortBy = "latest",
  setSortBy,
  onView,
  onEdit,
  onPrint,
  onReturn,
  onDelete,
  onExport,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canUpdate, canCreate, canDelete } = usePermission();
  const [isSupplierDropdownOpen, setIsSupplierDropdownOpen] = useState<boolean>(false);
  const [supplierSearchQuery, setSupplierSearchQuery] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const handleCopyOrderId = (text?: string, id?: string | number) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    if (id !== undefined) setCopiedId(id);
    showSuccessToast(`Copied Order ID: ${text}`);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const supplierRef = useRef<HTMLDivElement>(null);

  const handleExport = () => {
    if (onExport) {
      onExport();
      return;
    }
    const dataToExport = exportablePurchases && exportablePurchases.length > 0 ? exportablePurchases : purchases;
    if (!dataToExport || dataToExport.length === 0) {
      showErrorToast("No purchase records available to export");
      return;
    }
    try {
      exportPurchasesToExcel(dataToExport);
      showSuccessToast(`Successfully exported ${dataToExport.length} purchases to Excel!`);
    } catch (err: any) {
      showErrorToast(err?.message || "Failed to export Excel file");
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (supplierRef.current && !supplierRef.current.contains(event.target as Node)) {
        setIsSupplierDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered suppliers for searchable dropdown
  const filteredSupplierOptions = useMemo(() => {
    if (!supplierSearchQuery.trim()) return suppliersList;
    const q = supplierSearchQuery.toLowerCase().trim();
    return suppliersList.filter((s) => {
      const name = (s.name || "").toLowerCase();
      const phone = (s.phone || "").toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [suppliersList, supplierSearchQuery]);

  const selectedSupplierObj = supplierFilter
    ? suppliersList.find((s) => String(s.id ?? s.name ?? "") === String(supplierFilter)) || null
    : null;

  const currentSupplierLabel = selectedSupplierObj
    ? (selectedSupplierObj.name || t("Supplier"))
    : t("All Suppliers");

  // Lightweight sort header render helper with small black chevron
  const renderSortHeader = (label: string, activeKey: "supplier" | "amount") => {
    const isAsc =
      sortBy === (activeKey === "supplier" ? "supplier_a_to_z" : "amount_low_to_high") ||
      (activeKey === "amount" && sortBy === "amount_low");
    const isDesc =
      sortBy === (activeKey === "supplier" ? "supplier_z_to_a" : "amount_high_to_low") ||
      (activeKey === "amount" && sortBy === "amount_high");

    const handleClick = () => {
      if (!setSortBy) return;
      if (activeKey === "supplier") {
        setSortBy(isAsc ? "supplier_z_to_a" : isDesc ? "latest" : "supplier_a_to_z");
      } else {
        setSortBy(isAsc ? "amount_high_to_low" : isDesc ? "latest" : "amount_low_to_high");
      }
      setCurrentPageNumber(1);
    };

    return (
      <span
        onClick={setSortBy ? handleClick : undefined}
        className={`inline-flex items-center gap-1 select-none text-current ${
          setSortBy ? "cursor-pointer" : ""
        }`}
      >
        <span>{label}</span>
        <FiChevronDown
          size={11}
          className={`text-current transition-transform duration-200 ${
            isAsc ? "rotate-180" : ""
          }`}
        />
      </span>
    );
  };

  // Column Visibility Configuration
  const availableColumns: ColumnItem[] = useMemo(
    () => [
      { key: "sl", label: t("SL") },
      { key: "orderId", label: t("Order ID") },
      { key: "supplier", label: t("Supplier") },
      { key: "phone", label: t("Phone") },
      { key: "date", label: t("Date") },
      { key: "items", label: t("Items") },
      { key: "total", label: t("Total (৳)") },
      { key: "paid", label: t("Paid (৳)") },
      { key: "due", label: t("Due (৳)") },
      { key: "method", label: t("Method") },
      { key: "status", label: t("Payment Status") },
      { key: "actions", label: t("Actions") },
    ],
    [t]
  );

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("purchase_table_columns");
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return {};
  });

  const isColVisible = (key: string) => visibleColumns[key] !== false;

  const handleToggleColumn = (key: string) => {
    setVisibleColumns((prev) => {
      const currentlyVisible = prev[key] !== false;
      const willBeVisible = !currentlyVisible;
      const countAfter = availableColumns.filter((c) =>
        c.key === key ? willBeVisible : prev[c.key] !== false
      ).length;
      if (countAfter === 0) return prev;

      const next = { ...prev, [key]: willBeVisible };
      try {
        localStorage.setItem("purchase_table_columns", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleResetColumns = () => {
    const resetState: Record<string, boolean> = {};
    availableColumns.forEach((c) => {
      resetState[c.key] = true;
    });
    setVisibleColumns(resetState);
    try {
      localStorage.removeItem("purchase_table_columns");
    } catch {}
  };

  const activeVisibleColumnCount = availableColumns.filter((c) => isColVisible(c.key)).length;

  return (
    <TableContainer>
      {/* Search and Filters Bar - Fully Responsive Layout */}
      <TableToolbar>
        {/* Left Section: Compact Search Box + Filters Group */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          {/* Compact Search Box */}
          <div className="w-full sm:w-44 md:w-48 lg:w-52 shrink-0">
            <Search
              searchQuery={searchQuery}
              onSearchChange={(val) => {
                setSearchQuery(val);
                setCurrentPageNumber(1);
              }}
              setSearchQuery={setSearchQuery}
              placeholder={t("Search purchases...")}
            />
          </div>

          {/* Date Filter Dropdown with Quick Filters + Start/End Date Inputs */}
          <div className="w-[calc(50%-4px)] sm:w-40 lg:w-44 shrink-0 z-50">
            <DateRangePicker
              startDate={customStartDate}
              endDate={customEndDate}
              selectedPreset={dateFilter}
              onPresetChange={(preset) => {
                if (setDateFilter) setDateFilter(preset);
                setCurrentPageNumber(1);
              }}
              onChange={({ startDate, endDate, label }) => {
                if (setCustomStartDate) setCustomStartDate(startDate);
                if (setCustomEndDate) setCustomEndDate(endDate);
                if (setDateFilter) setDateFilter(label || "custom");
                setCurrentPageNumber(1);
              }}
              size="sm"
              inputClassName="!h-8 !rounded-lg !py-0"
            />
          </div>

          {/* Searchable Supplier Filter */}
          {suppliersList.length > 0 && (
            <div className="relative w-[calc(50%-4px)] sm:w-36 shrink-0 z-50" ref={supplierRef}>
              <button
                type="button"
                onClick={() => setIsSupplierDropdownOpen(!isSupplierDropdownOpen)}
                className="w-full h-8 px-2 flex items-center justify-between text-xs border border-[var(--ui-border)] rounded-lg bg-[var(--ui-surface-muted)]/50 hover:bg-[var(--ui-surface)] text-[var(--ui-text)] font-medium focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
              >
                <span className="truncate flex-1 text-left">{currentSupplierLabel}</span>
                <FiChevronDown className="text-[var(--ui-text-muted)] shrink-0 ml-1 text-xs" size={13} />
              </button>

              {isSupplierDropdownOpen && (
                <div className="absolute left-0 top-full mt-1 w-64 max-w-[calc(100vw-2rem)] bg-[var(--ui-surface)] rounded-lg shadow-2xl border border-[var(--ui-border)] p-2 z-[99999]">
                  <div className="relative mb-2">
                    <FaSearch className="absolute left-2.5 top-2.5 text-[var(--ui-text-subtle)] text-xs" />
                    <input
                      type="text"
                      placeholder={t("Search supplier name, phone...")}
                      value={supplierSearchQuery}
                      onChange={(e) => setSupplierSearchQuery(e.target.value)}
                      className="w-full pl-7 pr-2 py-1.5 text-xs border border-[var(--color-primary)] rounded-md focus:outline-none focus:border-[var(--color-primary)] text-[var(--ui-text)]"
                      autoFocus
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto divide-y divide-[var(--ui-border)]">
                    <div
                      onClick={() => {
                        setSupplierFilter("");
                        setIsSupplierDropdownOpen(false);
                        setSupplierSearchQuery("");
                        setCurrentPageNumber(1);
                      }}
                      className={`p-2 hover:bg-[var(--primary-color-light)] cursor-pointer rounded-md transition-colors text-xs font-medium ${
                        !supplierFilter ? "bg-[var(--primary-color-light)] text-[var(--color-primary)] font-semibold" : "text-[var(--ui-text)]"
                      }`}
                    >
                      {t("All Suppliers")}
                    </div>

                    {filteredSupplierOptions.length > 0 ? (
                      filteredSupplierOptions.map((s) => {
                        const sVal = String(s.id ?? s.name ?? "");
                        const isSelected = supplierFilter === sVal;
                        const sName = s.name || "Supplier";
                        const sPhone = s.phone || "";

                        return (
                          <div
                            key={s.id ?? s.name}
                            onClick={() => {
                              setSupplierFilter(sVal);
                              setIsSupplierDropdownOpen(false);
                              setSupplierSearchQuery("");
                              setCurrentPageNumber(1);
                            }}
                            className={`p-2 hover:bg-[var(--primary-color-light)] cursor-pointer rounded-md transition-colors text-xs flex justify-between items-center ${
                              isSelected ? "bg-[var(--primary-color-light)] text-[var(--color-primary)] font-semibold" : "text-[var(--ui-text)]"
                            }`}
                          >
                            <span className="truncate">{sName}</span>
                            {sPhone && (
                              <span className="text-[10px] text-[var(--ui-text-muted)] shrink-0 ml-1">
                                ({sPhone})
                              </span>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-[var(--ui-text-subtle)] text-xs">{t("No supplier found")}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status Filter */}
          <TableFilterSelect
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setCurrentPageNumber(1);
            }}
            className="w-[calc(50%-4px)] sm:w-28 shrink-0"
            options={[
              { value: "", label: t("All Status") },
              { value: "COMPLETED", label: t("Completed") },
              { value: "PARTIAL", label: t("Partial") },
              { value: "PENDING", label: t("Pending") },
            ]}
          />

          {/* Payment Method Filter */}
          <TableFilterSelect
            value={paymentMethodFilter}
            onChange={(val) => {
              setPaymentMethodFilter(val);
              setCurrentPageNumber(1);
            }}
            className="w-[calc(50%-4px)] sm:w-28 shrink-0"
            options={[
              { value: "all", label: t("All Methods") },
              { value: "CASH", label: t("Cash") },
              { value: "CREDIT", label: t("Due / Credit") },
            ]}
          />
        </div>

        {/* Right Actions: Column Visibility, Export */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-[var(--ui-border)]">
          {/* Column Visibility Menu */}
          <ColumnVisibilityDropdown
            columns={availableColumns}
            visibleColumns={visibleColumns}
            onToggle={handleToggleColumn}
            onReset={handleResetColumns}
          />

            {/* Export to Excel Button */}
            <button
              type="button"
              onClick={handleExport}
              title={t("Download Excel Report")}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 h-8 text-[11px] sm:text-xs font-semibold text-[var(--ui-success-dark)] bg-[var(--ui-success-light)] hover:bg-[var(--ui-success-border)] border border-[var(--ui-success-border)] rounded-lg transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <FaFileExcel className="text-[var(--ui-success)] shrink-0" size={12} />
              <span>{t("Export")}</span>
            </button>
          </div>
        </TableToolbar>

        {/* Main Table Content */}
        <TableScroll>
          {isLoading ? (
            <TableSkeleton columnCount={activeVisibleColumnCount} rowCount={8} />
          ) : purchases.length === 0 ? (
            <EmptyState
              title={t("No Purchases Found")}
              description={t("There are no purchase records matching your selected search or filters.")}
            />
          ) : (
            <Table>
              <TableHead>
                {isColVisible("sl") && <TableTh align="center" width={40}>{t("SL")}</TableTh>}
                {isColVisible("orderId") && <TableTh className="whitespace-nowrap">{t("Order ID")}</TableTh>}
                {isColVisible("supplier") && (
                  <TableTh>
                    {renderSortHeader(t("Supplier"), "supplier")}
                  </TableTh>
                )}
                {isColVisible("phone") && <TableTh>{t("Phone")}</TableTh>}
                {isColVisible("date") && <TableTh>{t("Date")}</TableTh>}
                {isColVisible("items") && <TableTh align="center">{t("Items")}</TableTh>}
                {isColVisible("total") && (
                  <TableTh align="right">
                    <div className="flex justify-end">
                      {renderSortHeader(t("Total (৳)"), "amount")}
                    </div>
                  </TableTh>
                )}
                {isColVisible("paid") && <TableTh align="right">{t("Paid (৳)")}</TableTh>}
                {isColVisible("due") && <TableTh align="right">{t("Due (৳)")}</TableTh>}
                {isColVisible("method") && <TableTh align="center">{t("Method")}</TableTh>}
                {isColVisible("status") && <TableTh align="center">{t("Payment Status")}</TableTh>}
                {isColVisible("actions") && <TableTh align="center" className="w-28">{t("Actions")}</TableTh>}
              </TableHead>
              <TableBody>
                {purchases.map((purchase, index) => {
                  const serialNumber = (currentPageNumber - 1) * dataLimit + index + 1;
                  const itemsCount = Array.isArray(purchase.purchaseDetails) && purchase.purchaseDetails.length > 0
                    ? purchase.purchaseDetails.length
                    : 1;

                  const grandTotal = Number(purchase.grandTotal ?? 0);
                  const paidAmount = Number(purchase.paidAmount ?? 0);
                  const dueAmount = Number(purchase.dueAmount ?? 0);
                  const paymentType = (purchase.paymentType || "CASH").toUpperCase();
                  const displayOrderId = getCleanOrderNo(
                    purchase.orderNo,
                    purchase.invoiceNo || (purchase as any).purchaseInvoiceNo,
                    purchase.id || (purchase as any).purchaseId
                  );

                  let statusBadge = "COMPLETED";
                  let statusBg = "bg-[var(--ui-success-border)] text-[var(--ui-success-dark)] border-[var(--ui-success-border)] font-semibold";
                  if (dueAmount > 0 && paidAmount > 0) {
                    statusBadge = "PARTIAL";
                    statusBg = "bg-[var(--ui-warning-border)] text-[var(--ui-warning-dark)] border-[var(--ui-warning-border)] font-semibold";
                  } else if (dueAmount > 0 && paidAmount === 0) {
                    statusBadge = "PENDING";
                    statusBg = "bg-[var(--ui-danger-border)] text-[var(--ui-danger-dark)] border-[var(--ui-danger-border)] font-semibold";
                  }

                  const invKey = String(purchase.invoiceNo || (purchase as any).purchaseInvoiceNo || "").trim().toLowerCase();
                  const ordKey = String(purchase.orderNo || "").trim().toLowerCase();
                  const chnKey = String(purchase.challanNo || "").trim().toLowerCase();
                  const purIdKey = purchase.id ? String(purchase.id).trim().toLowerCase() : "";

                  const pStatusUpper = String(purchase.status || "").trim().toUpperCase();
                  const pReturnTypeUpper = String((purchase as any).returnType || (purchase as any).return_type || "").trim().toUpperCase();
                  const isStatusReturn =
                    pStatusUpper === "RETURN" ||
                    pStatusUpper === "RETURNED" ||
                    pStatusUpper === "FULL_RETURN" ||
                    pStatusUpper === "FULL RETURN" ||
                    pStatusUpper === "PARTIAL_RETURN" ||
                    pStatusUpper === "PARTIAL RETURN" ||
                    pReturnTypeUpper === "FULL" ||
                    pReturnTypeUpper === "RETURN";

                  const isAlreadyReturned = Boolean(
                    purchase.hasReturn ||
                    isStatusReturn ||
                    (returnedInvoiceSet && (
                      (invKey && invKey !== "-" && returnedInvoiceSet.has(invKey)) ||
                      (ordKey && ordKey !== "-" && returnedInvoiceSet.has(ordKey)) ||
                      (chnKey && chnKey !== "-" && returnedInvoiceSet.has(chnKey)) ||
                      (purIdKey && purIdKey !== "-" && returnedInvoiceSet.has(purIdKey))
                    ))
                  );

                  return (
                    <tr
                      key={purchase.id}
                      className="hover:bg-[var(--primary-color-light)]/40 transition-colors group"
                    >
                      {/* SL */}
                      {isColVisible("sl") && (
                        <td className="py-2.5 px-3 text-center text-[var(--ui-text)] text-xs font-normal">
                          {serialNumber}
                        </td>
                      )}

                      {/* Order ID */}
                      {isColVisible("orderId") && (
                        <td className="py-2.5 px-3 text-[var(--ui-text)] text-xs font-normal whitespace-nowrap">
                          <div className="flex items-center gap-1.5 group/ord">
                            <span className="font-medium">
                              {displayOrderId ? `#${displayOrderId}` : ""}
                            </span>
                            {displayOrderId && (
                              <button
                                type="button"
                                onClick={() => handleCopyOrderId(displayOrderId, purchase.id)}
                                title="Copy Order ID"
                                className="p-1 text-[var(--ui-text-subtle)] hover:text-[var(--primary-color)] transition-colors opacity-0 group-hover/ord:opacity-100 cursor-pointer"
                              >
                                {copiedId === purchase.id ? (
                                  <FiCheck className="text-[var(--ui-success)] text-xs" />
                                ) : (
                                  <FiCopy size={12} />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Supplier */}
                      {isColVisible("supplier") && (
                        <td className="py-2.5 px-3 text-[var(--ui-text)] text-xs font-normal whitespace-nowrap">
                          {purchase.supplierName || "Direct Supplier"}
                        </td>
                      )}

                      {/* Phone */}
                      {isColVisible("phone") && (
                        <td className="py-2.5 px-3 text-[var(--ui-text)] text-xs font-normal whitespace-nowrap">
                          {purchase.supplierPhone || "-"}
                        </td>
                      )}

                      {/* Date */}
                      {isColVisible("date") && (
                        <td className="py-2.5 px-3 text-[var(--ui-text)] text-xs font-normal whitespace-nowrap">
                          <span className="flex items-center gap-1 text-[11px] text-[var(--ui-text)] font-normal">
                            {purchase.purchaseDate || (purchase.createdAt ? purchase.createdAt.substring(0, 10) : "N/A")}
                          </span>
                        </td>
                      )}

                      {/* Items */}
                      {isColVisible("items") && (
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-block px-1.5 py-0.5 bg-[var(--ui-surface-sunken)] text-[var(--ui-text)] rounded text-[11px] font-normal">
                            {itemsCount}
                          </span>
                        </td>
                      )}

                      {/* Grand Total */}
                      {isColVisible("total") && (
                        <td className="py-2.5 px-3 text-right text-[var(--ui-text)] text-xs font-normal">
                          ৳ {formatMoney(grandTotal)}
                        </td>
                      )}

                      {/* Paid */}
                      {isColVisible("paid") && (
                        <td className="py-2.5 px-3 text-right text-[var(--ui-text)] text-xs font-normal">
                          ৳ {formatMoney(paidAmount)}
                        </td>
                      )}

                      {/* Due */}
                      {isColVisible("due") && (
                        <td className="py-2.5 px-3 text-right text-[var(--ui-text)] text-xs font-normal">
                          ৳ {formatMoney(dueAmount)}
                        </td>
                      )}

                      {/* Method */}
                      {isColVisible("method") && (
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-[var(--primary-color-muted)] text-[var(--primary-color-dark)] border border-[var(--primary-color-muted)] rounded-md">
                            {t(paymentType)}
                          </span>
                        </td>
                      )}

                      {/* Status */}
                      {isColVisible("status") && (
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[10px] border rounded-md ${statusBg}`}
                          >
                            {t(statusBadge)}
                          </span>
                        </td>
                      )}

                      {/* Actions */}
                      {isColVisible("actions") && (
                        <td className="py-2 px-3 text-center">
                          <TableActionButtons
                            onView={onView ? () => onView(purchase) : undefined}
                            onPrint={() => onPrint(purchase)}
                            onEdit={canUpdate("purchase") ? () => onEdit(purchase) : undefined}
                            onDelete={canDelete("purchase") && onDelete ? () => onDelete(purchase) : undefined}
                            viewTitle={t("View Purchase Details")}
                            printTitle={t("Print Invoice")}
                            editTitle={t("Edit Purchase")}
                            deleteTitle={t("Delete Purchase")}
                            onReturn={
                              (canCreate("purchase_return") || canCreate("purchase"))
                                ? () => {
                                    if (onReturn) {
                                      onReturn(purchase);
                                    } else {
                                      navigate("/admin/create-purchase-return", {
                                        state: { purchase },
                                      });
                                    }
                                  }
                                : undefined
                            }
                            isReturnDisabled={isAlreadyReturned}
                            returnDisabledTitle="Already Returned"
                            isEditDisabled={isAlreadyReturned}
                            editDisabledTitle="Returned purchase cannot be edited / ফেরত হওয়া পারচেজ এডিট করা যাবে না"
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableScroll>

      {/* Pagination Footer */}
      {!isLoading && (
        <TablePaginationFooter
          totalCount={totalCount}
          pageCount={pageCount}
          currentPageNumber={currentPageNumber}
          dataLimit={dataLimit}
          setDataLimit={setDataLimit}
          setCurrentPageNumber={setCurrentPageNumber}
          handlePagination={handlePagination}
          entityLabel={t("purchases")}
        />
      )}
    </TableContainer>
  );
};

export default PurchaseTable;

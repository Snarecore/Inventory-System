import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaPlus, FaFileInvoiceDollar, FaCalendarAlt } from "react-icons/fa";

import PageHeader from "@/components/page-header/PageHeader";
import RefreshButton from "@/components/table-components/RefreshButton";
import Button from "@/components/button/Button";
import Search from "@/components/table-components/Search";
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
import { TradeStatsCards, type StatCardItem } from "@/components/trade/TradeStatsCards";

import QuotationInvoiceModal from "./components/QuotationInvoiceModal";
import {
  useQuotationListQuery,
  useDeleteQuotationMutation,
} from "@/hooks/useQuotationQueries";
import type { QuotationItem } from "@/types/quotation.types";
import { formatMoney } from "@/utils/formatters";
import { useDebounce } from "@/hooks/useDebounce";

export const QuotationList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { data: quotationList = [], isLoading, isRefetching, refetch } =
    useQuotationListQuery();
  const deleteMutation = useDeleteQuotationMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [dateRange, setDateRange] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("latest");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [selectedForInvoice, setSelectedForInvoice] =
    useState<QuotationItem | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [quotationToDelete, setQuotationToDelete] =
    useState<QuotationItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Filter & Sort directly without useMemo
  let filteredList = [...quotationList];
  if (debouncedSearch.trim()) {
    const q = debouncedSearch.toLowerCase().trim();
    filteredList = filteredList.filter(
      (item) =>
        String(item.id || "").includes(q) ||
        String(item.localId || "").includes(q) ||
        (item.customerName && item.customerName.toLowerCase().includes(q)) ||
        (item.customerPhone && item.customerPhone.includes(q))
    );
  }

  if (dateRange !== "all") {
    const now = moment();
    filteredList = filteredList.filter((item) => {
      if (!item.quotationDate) return false;
      const d = moment(item.quotationDate);
      if (dateRange === "today") return d.isSame(now, "day");
      if (dateRange === "7days") return d.isAfter(moment().subtract(7, "days"));
      if (dateRange === "30days") return d.isAfter(moment().subtract(30, "days"));
      if (dateRange === "thisMonth") return d.isSame(now, "month");
      return true;
    });
  }

  if (sortBy === "latest") {
    filteredList.sort(
      (a, b) =>
        new Date(b.quotationDate || 0).getTime() -
        new Date(a.quotationDate || 0).getTime()
    );
  } else if (sortBy === "oldest") {
    filteredList.sort(
      (a, b) =>
        new Date(a.quotationDate || 0).getTime() -
        new Date(b.quotationDate || 0).getTime()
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

  const totalAmountSum = quotationList.reduce(
    (sum, item) => sum + (Number(item.totalAmount) || 0),
    0
  );
  const thisMonthCount = quotationList.filter(
    (item) =>
      item.quotationDate &&
      item.quotationDate.startsWith(moment().format("YYYY-MM"))
  ).length;

  const handleConfirmDelete = async () => {
    if (!quotationToDelete?.id) return;
    await deleteMutation.mutateAsync(quotationToDelete.id);
    setIsDeleteModalOpen(false);
    setQuotationToDelete(null);
  };

  const statCards: StatCardItem[] = [
    {
      title: "Total Quotations",
      value: quotationList.length,
      icon: FaFileInvoiceDollar,
      color: "text-[var(--primary-color)]",
      bg: "bg-[var(--primary-color-light)]/60 border-[var(--primary-color-muted)] hover:border-[var(--primary-color-muted)]",
      iconBg: "bg-[var(--primary-color-muted)] text-[var(--primary-color)]",
    },
    {
      title: "Total Value",
      value: `৳ ${formatMoney(totalAmountSum)}`,
      icon: FaFileInvoiceDollar,
      color: "text-[var(--ui-success)]",
      bg: "bg-[var(--ui-success-light)]/60 border-[var(--ui-success-border)] hover:border-[var(--ui-success-border)]",
      iconBg: "bg-[var(--ui-success-border)] text-[var(--ui-success)]",
    },
    {
      title: "This Month",
      value: thisMonthCount,
      icon: FaCalendarAlt,
      color: "text-[var(--ui-info)]",
      bg: "bg-[var(--ui-info-light)]/60 border-[var(--ui-info-border)] hover:border-[var(--ui-info-border)]",
      iconBg: "bg-[var(--ui-info-border)] text-[var(--ui-info)]",
    },
  ];

  return (
    <div className="space-y-3 p-2 sm:p-3">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <PageHeader
          headerTitle="Quotations (কোটেশন)"
          headerDescription="Manage pricing quotations, client estimates and terms of sale"
        />
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <RefreshButton onClick={() => refetch()} isLoading={isLoading || isRefetching} />
          <Button
            label="New Quotation"
            onClick={() => navigate("/admin/create-quotation")}
            color="var(--primary-color)"
            hoverColor="var(--primary-color-hover)"
            icon={<FaPlus className="text-white text-xs" />}
          />
        </div>
      </div>

      {/* KPI Stats Cards */}
      <TradeStatsCards cards={statCards} />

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
                placeholder={t("Search quotations...")}
              />
            </div>

            <TableFilterSelect
              value={dateRange}
              onChange={(val) => {
                setDateRange(val);
                setCurrentPage(1);
              }}
              className="w-[calc(50%-4px)] sm:w-36 shrink-0"
              options={[
                { value: "all", label: "All Dates" },
                { value: "today", label: "Today" },
                { value: "7days", label: "Last 7 Days" },
                { value: "30days", label: "Last 30 Days" },
                { value: "thisMonth", label: "This Month" },
              ]}
            />

            <TableFilterSelect
              value={sortBy}
              onChange={(val) => {
                setSortBy(val);
                setCurrentPage(1);
              }}
              className="w-[calc(50%-4px)] sm:w-36 shrink-0"
              options={[
                { value: "latest", label: "Latest First" },
                { value: "oldest", label: "Oldest First" },
                { value: "amountDesc", label: "Highest Value" },
                { value: "amountAsc", label: "Lowest Value" },
              ]}
            />
          </div>
        </TableToolbar>

        <TableScroll>
          {isLoading ? (
            <TableSkeleton columnCount={8} rowCount={8} />
          ) : paginatedList.length === 0 ? (
            <EmptyState
              title="No Quotations Found"
              description="There are no quotation records matching your search or filters."
            />
          ) : (
            <Table minWidth={760}>
              <TableHead rowClassName="!bg-[var(--primary-color-dark)] [&>th]:!text-[var(--ui-surface)] [&>th]:!text-[11px] [&>th]:!py-2 [&>th]:!px-2.5">
                <TableTh align="center" width={40}>
                  SL
                </TableTh>
                <TableTh align="left">Ref / ID</TableTh>
                <TableTh align="left">Customer</TableTh>
                <TableTh align="left">Phone</TableTh>
                <TableTh align="left">Date</TableTh>
                <TableTh align="center">Items</TableTh>
                <TableTh align="right">Total (৳)</TableTh>
                <TableTh align="center" width={100}>
                  Actions
                </TableTh>
              </TableHead>
              <TableBody>
                {paginatedList.map((item, index) => {
                  const sl = (currentPage - 1) * itemsPerPage + index + 1;
                  const itemsCount = item.quotationDetails?.length || 0;
                  return (
                    <tr
                      key={item.id ?? index}
                      className="hover:bg-[var(--primary-color-light)]/40 transition-colors"
                    >
                      <td className="py-2 px-2.5 text-center text-[11px] font-normal text-[var(--ui-text-muted)]">
                        {sl}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-semibold text-[var(--primary-color)] whitespace-nowrap">
                        #{item.localId ?? (item as any).local_id ?? item.id ?? "—"}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item.customerName || "Walk-in Customer"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text-muted)] whitespace-nowrap">
                        {item.customerPhone || "—"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item.quotationDate
                          ? moment(item.quotationDate).format("DD MMM, YYYY")
                          : "—"}
                      </td>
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
                          onView={() => {
                            setSelectedForInvoice(item);
                            setIsInvoiceModalOpen(true);
                          }}
                          onPrint={() => {
                            setSelectedForInvoice(item);
                            setIsInvoiceModalOpen(true);
                          }}
                          onEdit={() => navigate(`/admin/edit-quotation/${item.id}`)}
                          onDelete={() => {
                            setQuotationToDelete(item);
                            setIsDeleteModalOpen(true);
                          }}
                          viewTitle="View Quotation"
                          printTitle="Print Quotation"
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
            entityLabel="quotations"
          />
        )}
      </TableContainer>

      {/* Invoice Preview Modal */}
      <QuotationInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setSelectedForInvoice(null);
        }}
        quotation={selectedForInvoice}
      />

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setQuotationToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title={t("Delete Quotation")}
        message={t(
          "Are you sure you want to delete this quotation? This action cannot be undone."
        )}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};

export default QuotationList;

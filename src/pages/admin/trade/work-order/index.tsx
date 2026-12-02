import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaPlus } from "react-icons/fa";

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

import WorkOrderInvoiceModal from "./components/WorkOrderInvoiceModal";
import {
  useWorkOrderListQuery,
  useDeleteWorkOrderMutation,
} from "@/hooks/useWorkOrderQueries";
import { useBusinessProfileQuery } from "@/hooks/useBusinessProfile";
import { useInvoiceProfileSetupQuery } from "@/hooks/useInvoiceProfileSetup";
import { openWorkOrderPdfPreview } from "@/utils/trade-invoice-pdf";
import { showErrorToast } from "@/utils/toast-utils";
import type { WorkOrderItem } from "@/types/work-order.types";
import { formatMoney } from "@/utils/formatters";
import { useDebounce } from "@/hooks/useDebounce";

export const WorkOrderList: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    data: workOrderList = [],
    isLoading,
    isRefetching,
    refetch,
    isError,
    error,
  } = useWorkOrderListQuery();
  const { data: businessProfile } = useBusinessProfileQuery();
  const { data: invoiceSetup } = useInvoiceProfileSetupQuery();
  const deleteMutation = useDeleteWorkOrderMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 200);
  const [dateRange, setDateRange] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("latest");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [selectedForInvoice, setSelectedForInvoice] =
    useState<WorkOrderItem | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [autoPrintInvoiceModal, setAutoPrintInvoiceModal] = useState(false);
  const [orderToDelete, setOrderToDelete] =
    useState<WorkOrderItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const handleViewWorkOrder = async (item: WorkOrderItem) => {
    try {
      await openWorkOrderPdfPreview({
        workOrder: item,
        businessProfile,
        invoiceSetup,
      });
    } catch (err) {
      console.error("Failed to generate work order PDF preview:", err);
      showErrorToast("Could not generate work order PDF preview");
    }
  };

  const handlePrintWorkOrder = (item: WorkOrderItem) => {
    setSelectedForInvoice(item);
    setAutoPrintInvoiceModal(true);
    setIsInvoiceModalOpen(true);
  };

  // Filter & Sort directly without useMemo
  let filteredList = [...workOrderList];
  if (debouncedSearch.trim()) {
    const q = debouncedSearch.toLowerCase().trim();
    filteredList = filteredList.filter(
      (item) =>
        String(item.id || "").includes(q) ||
        String(item.localId || "").includes(q) ||
        (item.supplierName && item.supplierName.toLowerCase().includes(q)) ||
        (item.supplierPhone && item.supplierPhone.includes(q))
    );
  }

  if (dateRange !== "all") {
    const now = moment();
    filteredList = filteredList.filter((item) => {
      if (!item.orderDate) return false;
      const d = moment(item.orderDate);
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
        new Date(b.orderDate || 0).getTime() -
        new Date(a.orderDate || 0).getTime()
    );
  } else if (sortBy === "oldest") {
    filteredList.sort(
      (a, b) =>
        new Date(a.orderDate || 0).getTime() -
        new Date(b.orderDate || 0).getTime()
    );
  } else if (sortBy === "deliveryAsc") {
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
    if (!orderToDelete?.id) return;
    try {
      await deleteMutation.mutateAsync(orderToDelete.id);
    } catch {
      // The mutation hook reports the error; keep the confirmation open.
      return;
    }
    setIsDeleteModalOpen(false);
    setOrderToDelete(null);
  };

  return (
    <div className="space-y-3 p-2 sm:p-3">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <PageHeader
          headerTitle="Work Orders"
          headerDescription="Manage supplier purchase work orders, procurement schedules and supply terms"
        />
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <RefreshButton onClick={() => refetch()} isLoading={isLoading || isRefetching} />
          <Button
            label={t("New Work Order")}
            onClick={() => navigate("/admin/create-work-order")}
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
                placeholder={t("Search work orders...")}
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
                { value: "all", label: t("All Dates") },
                { value: "today", label: t("Today") },
                { value: "7days", label: t("Last 7 Days") },
                { value: "30days", label: t("Last 30 Days") },
                { value: "thisMonth", label: t("This Month") },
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
                { value: "latest", label: t("Latest First") },
                { value: "oldest", label: t("Oldest First") },
                { value: "deliveryAsc", label: t("Delivery Date") },
                { value: "amountDesc", label: t("Highest Value") },
                { value: "amountAsc", label: t("Lowest Value") },
              ]}
            />
          </div>
        </TableToolbar>

        {isError && workOrderList.length > 0 && (
          <div
            role="alert"
            className="mx-3 mt-2 rounded-md border border-[var(--ui-danger-border)] bg-[var(--ui-danger-light)] px-3 py-2 text-sm text-[var(--ui-danger-dark)]"
          >
            {error instanceof Error
              ? error.message
              : t("Could not refresh work orders.")}
          </div>
        )}

        <TableScroll>
          {isLoading ? (
            <TableSkeleton columnCount={8} rowCount={8} />
          ) : isError && workOrderList.length === 0 ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center py-10 text-center"
            >
              <p className="font-semibold text-lg">
                {t("Could not load work orders")}
              </p>
              <p className="text-[var(--ui-text-muted)] text-sm">
                {error instanceof Error
                  ? error.message
                  : t("Please try again.")}
              </p>
            </div>
          ) : paginatedList.length === 0 ? (
            <EmptyState
              title={t("No Work Orders Found")}
              description={t("There are no work order records matching your search or filters.")}
            />
          ) : (
            <Table minWidth={760}>
              <TableHead rowClassName="!bg-[var(--primary-color-dark)] [&>th]:!text-[var(--ui-surface)] [&>th]:!text-[11px] [&>th]:!py-2 [&>th]:!px-2.5">
                <TableTh align="center" width={40}>
                  {t("SL")}
                </TableTh>
                <TableTh align="left">{t("Supplier")}</TableTh>
                <TableTh align="left">{t("Phone")}</TableTh>
                <TableTh align="left">{t("Order Date")}</TableTh>
                <TableTh align="left">{t("Delivery Date")}</TableTh>
                <TableTh align="center">{t("Items")}</TableTh>
                <TableTh align="right">{t("Total (৳)")}</TableTh>
                <TableTh align="center" width={100}>
                  {t("Actions")}
                </TableTh>
              </TableHead>
              <TableBody>
                {paginatedList.map((item, index) => {
                  const sl = (currentPage - 1) * itemsPerPage + index + 1;
                  const itemsCount = item.workOrderDetails?.length || 0;
                  return (
                    <tr
                      key={item.id ?? index}
                      className="hover:bg-[var(--primary-color-light)]/40 transition-colors"
                    >
                      <td className="py-2 px-2.5 text-center text-[11px] font-normal text-[var(--ui-text-muted)]">
                        {sl}
                      </td>
                      <td className="py-2 px-2.5 text-xs font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item.supplierName || "—"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text-muted)] whitespace-nowrap">
                        {item.supplierPhone || "—"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item.orderDate
                          ? moment(item.orderDate).format("DD MMM, YYYY")
                          : "—"}
                      </td>
                      <td className="py-2 px-2.5 text-[11px] font-normal text-[var(--ui-text)] whitespace-nowrap">
                        {item.deliveryDate ? (
                          <span className="flex items-center gap-1 text-[var(--ui-info)] font-medium">
                            {moment(item.deliveryDate).format("DD MMM, YYYY")}
                          </span>
                        ) : (
                          "—"
                        )}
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
                          onView={() => handleViewWorkOrder(item)}
                          onPrint={() => handlePrintWorkOrder(item)}
                          onEdit={() => navigate(`/admin/edit-work-order/${item.id}`)}
                          onDelete={() => {
                            setOrderToDelete(item);
                            setIsDeleteModalOpen(true);
                          }}
                          viewTitle={t("View Work Order")}
                          printTitle={t("Print Work Order")}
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
            entityLabel={t("work orders")}
          />
        )}
      </TableContainer>

      {/* Invoice Preview Modal */}
      <WorkOrderInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setAutoPrintInvoiceModal(false);
          setSelectedForInvoice(null);
        }}
        workOrder={selectedForInvoice}
        autoPrint={autoPrintInvoiceModal}
      />

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setOrderToDelete(null);
        }}
        onDelete={handleConfirmDelete}
        title={t("Delete Work Order")}
        message={t(
          "Are you sure you want to delete this work order? This action cannot be undone."
        )}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};

export default WorkOrderList;

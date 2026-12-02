import React, { useMemo, useState } from "react";
import { FaUndoAlt, FaBoxes, FaUserFriends, FaTruckLoading } from "react-icons/fa";
import PageHeader from "@/components/page-header/PageHeader";
import RefreshButton from "@/components/table-components/RefreshButton";
import TradeReturnStats from "@/components/trade/TradeReturnStats";
import { useReportDateRange } from "@/utils/trade-report-helpers";

import SalesReturnInvoiceModal from "@/pages/admin/trade/sales-return/components/SalesReturnInvoiceModal";
import { useSalesAndReturnsQuery } from "@/pages/admin/trade/sales/hooks/useSalesQueries";
import SalesReturnVouchersTable from "@/pages/admin/trade/sales-return-report/components/SalesReturnVouchersTable";
import ProductReturnReportTable from "@/pages/admin/trade/sales-return-report/components/ProductReturnReportTable";
import CustomerReturnReportTable from "@/pages/admin/trade/sales-return-report/components/CustomerReturnReportTable";
import {
  extractNormalizedSalesReturns,
  computeSalesReturnKpis,
} from "@/pages/admin/trade/sales-return-report/utils/sales-return-report-helpers";

import PurchaseReturnInvoiceModal from "@/pages/admin/trade/purchase-return/components/PurchaseReturnInvoiceModal";
import { usePurchaseAndReturnsQuery } from "@/pages/admin/trade/purchases/hooks/usePurchaseQueries";
import PurchaseReturnVouchersTable from "@/pages/admin/trade/purchase-return-report/components/PurchaseReturnVouchersTable";
import ProductPurchaseReturnReportTable from "@/pages/admin/trade/purchase-return-report/components/ProductPurchaseReturnReportTable";
import SupplierReturnReportTable from "@/pages/admin/trade/purchase-return-report/components/SupplierReturnReportTable";
import {
  extractNormalizedPurchaseReturns,
  computePurchaseReturnKpis,
} from "@/pages/admin/trade/purchase-return-report/utils/purchase-return-report-helpers";

/**
 * Shared page shell for the Sales Return and Purchase Return reports.
 * Domain-specific data hooks, tables and the voucher modal come from RETURN_REPORT_CONFIG;
 * each domain keeps its own table components (their designs differ).
 */
export type ReturnReportDomain = "sales" | "purchase";

interface ReturnReportConfig {
  title: string;
  description: string;
  partyTabKey: "customers" | "suppliers";
  partyTabLabel: string;
  PartyTabIcon: React.ComponentType<{ size?: number }>;
  useUnifiedRecordsQuery: () => any;
  extractReturns: (records: any[], startDate: string, endDate: string) => any[];
  computeKpis: (records: any[]) => {
    totalCount: number;
    totalRefundAmount: number;
    totalCashRefund: number;
    totalCreditAdjust: number;
  };
  VouchersTable: React.ComponentType<any>;
  ProductTable: React.ComponentType<any>;
  PartyTable: React.ComponentType<any>;
  /** Customer table also receives the full unified record list. */
  partyTableGetsUnifiedRecords: boolean;
  VoucherModal: React.ComponentType<any>;
}

const RETURN_REPORT_CONFIG: Record<ReturnReportDomain, ReturnReportConfig> = {
  sales: {
    title: "Sales Return Report",
    description:
      "Returned sales vouchers, cash refunds, due adjustments, and product return analytics",
    partyTabKey: "customers",
    partyTabLabel: "Customer-Wise Returns",
    PartyTabIcon: FaUserFriends,
    useUnifiedRecordsQuery: useSalesAndReturnsQuery,
    extractReturns: extractNormalizedSalesReturns,
    computeKpis: computeSalesReturnKpis,
    VouchersTable: SalesReturnVouchersTable,
    ProductTable: ProductReturnReportTable,
    PartyTable: CustomerReturnReportTable,
    partyTableGetsUnifiedRecords: true,
    VoucherModal: SalesReturnInvoiceModal,
  },
  purchase: {
    title: "Purchase Return Report",
    description:
      "Returned purchase vouchers, cash refunds, payable adjustments, and product return analytics",
    partyTabKey: "suppliers",
    partyTabLabel: "Supplier-Wise Returns",
    PartyTabIcon: FaTruckLoading,
    useUnifiedRecordsQuery: usePurchaseAndReturnsQuery,
    extractReturns: extractNormalizedPurchaseReturns,
    computeKpis: computePurchaseReturnKpis,
    VouchersTable: PurchaseReturnVouchersTable,
    ProductTable: ProductPurchaseReturnReportTable,
    PartyTable: SupplierReturnReportTable,
    partyTableGetsUnifiedRecords: false,
    VoucherModal: PurchaseReturnInvoiceModal,
  },
};

const tabClass = (active: boolean) =>
  `flex items-center gap-1.5 px-3 sm:px-3.5 py-1 text-xs font-bold transition-all border-b-2 cursor-pointer ${
    active
      ? "border-[var(--color-primary)] text-[var(--color-primary)] bg-[var(--primary-color-light)]/50 rounded-t-md"
      : "border-transparent text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] rounded-t-md"
  }`;

export interface ReturnReportPageProps {
  domain: ReturnReportDomain;
}

export const ReturnReportPage: React.FC<ReturnReportPageProps> = ({ domain }) => {
  const cfg = RETURN_REPORT_CONFIG[domain];
  const { VouchersTable, ProductTable, PartyTable, VoucherModal, PartyTabIcon } = cfg;

  const { startDate, endDate, datePickerProps } = useReportDateRange("all");
  const [activeTab, setActiveTab] = useState<string>("returns");

  // Single return voucher preview modal state (reuses the existing return invoice modal)
  const [selectedReturn, setSelectedReturn] = useState<any | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isAutoPrint, setIsAutoPrint] = useState(false);

  const {
    data: unifiedRecords = [],
    isLoading: isQueryLoading,
    isFetching,
    refetch,
  } = cfg.useUnifiedRecordsQuery();

  const returnRecords = useMemo(
    () => cfg.extractReturns(unifiedRecords, startDate, endDate),
    [cfg, unifiedRecords, startDate, endDate]
  );

  const isLoading = isQueryLoading || isFetching;
  const kpis = useMemo(() => cfg.computeKpis(returnRecords), [cfg, returnRecords]);

  const handlePrint = (item: any) => {
    setSelectedReturn(item);
    setIsAutoPrint(true);
    setIsVoucherModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-4 sm:py-2 max-w-[1600px] mx-auto w-full">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
        <PageHeader headerTitle={cfg.title} headerDescription={cfg.description} />

        <div className="flex items-center flex-wrap sm:flex-nowrap gap-2 self-start md:self-auto shrink-0">
          <RefreshButton onClick={() => refetch()} isLoading={isLoading} />
        </div>
      </div>

      <TradeReturnStats
        totalCount={kpis.totalCount}
        totalRefundAmount={kpis.totalRefundAmount}
        totalCashRefund={kpis.totalCashRefund}
        totalCreditAdjust={kpis.totalCreditAdjust}
      />

      <div className="flex items-center gap-1.5 border-b border-[var(--ui-border)]/90 -my-0.5">
        <button
          type="button"
          onClick={() => setActiveTab("returns")}
          className={tabClass(activeTab === "returns")}
        >
          <FaUndoAlt size={11} />
          <span>Return Vouchers ({returnRecords.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={tabClass(activeTab === "products")}
        >
          <FaBoxes size={11} />
          <span>Product-Wise Returns</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab(cfg.partyTabKey)}
          className={tabClass(activeTab === cfg.partyTabKey)}
        >
          <PartyTabIcon size={11} />
          <span>{cfg.partyTabLabel}</span>
        </button>
      </div>

      <div className="w-full">
        {activeTab === "returns" && (
          <VouchersTable
            records={returnRecords}
            isLoading={isLoading}
            {...datePickerProps}
            onPrint={handlePrint}
          />
        )}

        {activeTab === "products" && (
          <ProductTable
            records={returnRecords}
            isLoading={isLoading}
            {...datePickerProps}
          />
        )}

        {activeTab === cfg.partyTabKey && (
          <PartyTable
            records={returnRecords}
            {...(cfg.partyTableGetsUnifiedRecords ? { allUnifiedRecords: unifiedRecords } : {})}
            isLoading={isLoading}
            {...datePickerProps}
            onPrint={handlePrint}
          />
        )}
      </div>

      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => {
          setIsVoucherModalOpen(false);
          setSelectedReturn(null);
          setIsAutoPrint(false);
        }}
        returnData={selectedReturn}
        autoPrint={isAutoPrint}
      />
    </div>
  );
};

export default ReturnReportPage;

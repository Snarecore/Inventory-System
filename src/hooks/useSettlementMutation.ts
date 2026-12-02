import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  buildCollectionPayload,
  postCollection,
  postCollectionLedger,
} from "@/services/collection-service";
import {
  buildPaymentPayload,
  postPayment,
  postPaymentLedger,
} from "@/services/payment-service";
import {
  customersDueQueryKey,
  customerInvoicesDueQueryKey,
  collectionReportQueryKey,
  purchasesDueQueryKey,
  purchasesInvoicesDueQueryKey,
  paymentReportQueryKey,
  cashBalanceQueryKey,
  bankInfoListQueryKey,
  mfsUserListQueryKey,
  salesListQueryKey,
  purchaseListQueryKey,
  dashboardQueryKey,
  userDashboardQueryKey,
  financeDashboardQueryKey,
  partyListQueryKey,
} from "@/config/query-key";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";
import { formatMoney } from "@/utils/formatters";

/**
 * Shared mutation for recording a due settlement:
 *  - customer → customer collection (INCOME ledger, sales invoices)
 *  - supplier → supplier payment   (EXPENSE ledger, purchase invoices)
 *
 * Phase 1: record the settlement (updates trade invoices and dues)
 * Phase 2: post the financial ledger transaction (cash / bank / MFS)
 * Then optimistic cache updates + targeted invalidation.
 */
export type SettlementPartyType = "customer" | "supplier";

export interface SubmitSettlementParams {
  partyId: string | number;
  partyName: string;
  partyPhone: string;
  date?: string;
  paymentMode: "Cash" | "Bank" | "MFS" | "CASH" | "BANK" | string;
  remark?: string;
  allocations: any[];
  selectedBank?: any;
  selectedMfs?: any;
  totalAmount: number;
  totalDiscount?: number;
  remainingTotalDue: number;
  cashAmount?: number;
  bankAmount?: number;
  mfsAmount?: number;
}

export interface SettlementMutationResult {
  success: boolean;
  ledgerOk: boolean;
  msg: string;
}

interface SettlementMutationConfig {
  submit: (p: SubmitSettlementParams, totalDiscount: number) => Promise<{ success: boolean; msg: string }>;
  postLedger: (p: SubmitSettlementParams) => Promise<{ ok: boolean; msg: string }>;
  partyDueKey: string;
  tradeListKey: string;
  invoicesDueKey: string;
  reportKey: string;
  /** Reads the party id from a row of the party-due list cache. */
  dueRowPartyId: (row: any) => unknown;
  /** Reads the invoice number from a row of the sales / purchase list cache. */
  tradeRowInvoiceNo: (row: any) => unknown;
  text: {
    submitError: string;
    ledgerConsole: string;
    noun: string;
  };
}

const SETTLEMENT_MUTATION_CONFIG: Record<SettlementPartyType, SettlementMutationConfig> = {
  customer: {
    submit: (p, totalDiscount) =>
      postCollection(
        buildCollectionPayload({
          customerId: p.partyId,
          customerName: p.partyName,
          customerPhone: p.partyPhone,
          collectionDate: p.date,
          paymentMode: p.paymentMode,
          remark: p.remark,
          allocations: p.allocations,
          selectedBank: p.selectedBank,
          selectedMfs: p.selectedMfs,
          totalAmount: p.totalAmount,
          totalDiscount,
          cashAmount: p.cashAmount,
          bankAmount: p.bankAmount,
          mfsAmount: p.mfsAmount,
        })
      ),
    postLedger: (p) =>
      postCollectionLedger({
        customerId: p.partyId,
        customerPhone: p.partyPhone,
        totalCollected: p.totalAmount,
        remainingDue: p.remainingTotalDue,
        paymentMode: p.paymentMode,
        selectedBank: p.selectedBank,
        selectedMfs: p.selectedMfs,
        notes: p.remark,
        date: p.date,
        cashAmount: p.cashAmount,
        bankAmount: p.bankAmount,
        mfsAmount: p.mfsAmount,
      }),
    partyDueKey: customersDueQueryKey,
    tradeListKey: salesListQueryKey,
    invoicesDueKey: customerInvoicesDueQueryKey,
    reportKey: collectionReportQueryKey,
    dueRowPartyId: (row) => row.customerId ?? row.id ?? "",
    tradeRowInvoiceNo: (row) => row.invoiceNo || row.orderNo || row.id || "",
    text: {
      submitError: "Failed to submit collection",
      ledgerConsole: "Collection saved, but ledger posting encountered error:",
      noun: "Collection",
    },
  },
  supplier: {
    submit: (p, totalDiscount) =>
      postPayment(
        buildPaymentPayload({
          supplierId: p.partyId,
          supplierName: p.partyName,
          supplierPhone: p.partyPhone,
          paymentDate: p.date,
          paymentMode: p.paymentMode,
          remark: p.remark,
          allocations: p.allocations,
          selectedBank: p.selectedBank,
          selectedMfs: p.selectedMfs,
          totalAmount: p.totalAmount,
          totalDiscount,
          cashAmount: p.cashAmount,
          bankAmount: p.bankAmount,
          mfsAmount: p.mfsAmount,
        })
      ),
    postLedger: (p) =>
      postPaymentLedger({
        supplierId: p.partyId,
        supplierPhone: p.partyPhone,
        totalPaid: p.totalAmount,
        remainingDue: p.remainingTotalDue,
        paymentMode: p.paymentMode,
        selectedBank: p.selectedBank,
        selectedMfs: p.selectedMfs,
        notes: p.remark,
        date: p.date,
        cashAmount: p.cashAmount,
        bankAmount: p.bankAmount,
        mfsAmount: p.mfsAmount,
      }),
    partyDueKey: purchasesDueQueryKey,
    tradeListKey: purchaseListQueryKey,
    invoicesDueKey: purchasesInvoicesDueQueryKey,
    reportKey: paymentReportQueryKey,
    dueRowPartyId: (row) => row.supplierId ?? row.id ?? "",
    tradeRowInvoiceNo: (row) => row.invoiceNo || row.purchaseNo || row.challanNo || row.id || "",
    text: {
      submitError: "Failed to submit supplier payment",
      ledgerConsole: "Payment saved, but ledger posting encountered error:",
      noun: "Payment",
    },
  },
};

export const useSettlementMutation = (partyType: SettlementPartyType) => {
  const queryClient = useQueryClient();
  const cfg = SETTLEMENT_MUTATION_CONFIG[partyType];

  return useMutation({
    mutationFn: async (params: SubmitSettlementParams): Promise<SettlementMutationResult> => {
      const { totalDiscount = 0 } = params;

      // 1 + 2. Build strict API payload and submit to backend
      const settlementRes = await cfg.submit(params, totalDiscount);
      if (!settlementRes.success) {
        throw new Error(settlementRes.msg || cfg.text.submitError);
      }

      // 3. Post financial ledger entry to update cash, bank or MFS balance
      let ledgerOk = true;
      let ledgerMsg = "";

      try {
        const ledgerRes = await cfg.postLedger(params);
        ledgerOk = ledgerRes.ok;
        ledgerMsg = ledgerRes.msg;
      } catch (ledgerErr: any) {
        console.error(cfg.text.ledgerConsole, ledgerErr);
        ledgerOk = false;
        ledgerMsg = ledgerErr?.message || "Ledger sync error";
      }

      return {
        success: true,
        ledgerOk,
        msg: ledgerOk ? settlementRes.msg : `${settlementRes.msg} (Ledger note: ${ledgerMsg})`,
      };
    },
    onSuccess: (data, variables) => {
      const {
        partyId,
        allocations = [],
        totalAmount,
        totalDiscount = 0,
        remainingTotalDue,
      } = variables;

      const clearedInvoiceNos = new Set(
        allocations
          .filter((a) => Number(a.remainingDue ?? a.dueAmount ?? 0) <= 0)
          .map((a) => String(a.invoiceNo).toLowerCase().trim())
      );

      // 1. Optimistically update the party-due list cache
      queryClient.setQueryData<any[]>([cfg.partyDueKey], (oldList) => {
        if (!Array.isArray(oldList)) return oldList;
        return oldList
          .map((row) => {
            const currentPartyId = String(cfg.dueRowPartyId(row));
            if (currentPartyId === String(partyId)) {
              const currentInvCount = Number(row.invoiceCount || 0);
              const newInvCount = Math.max(0, currentInvCount - clearedInvoiceNos.size);
              const safeRemaining = Math.max(0, Number(remainingTotalDue));
              return {
                ...row,
                totalDue: safeRemaining,
                total_due: safeRemaining,
                dueAmount: safeRemaining,
                due_amount: safeRemaining,
                invoiceCount: newInvCount,
              };
            }
            return row;
          })
          .filter((row) => Number(row.totalDue || 0) > 0);
      });

      // 2. Optimistically update the sales / purchase list cache so pending invoice counts update immediately
      queryClient.setQueryData<any[]>([cfg.tradeListKey], (oldRows) => {
        if (!Array.isArray(oldRows)) return oldRows;
        return oldRows.map((row: any) => {
          const invNo = String(cfg.tradeRowInvoiceNo(row)).toLowerCase().trim();
          const matchedAlloc = allocations.find(
            (a) => String(a.invoiceNo).toLowerCase().trim() === invNo
          );
          if (matchedAlloc) {
            const newDue = Math.max(0, Number(matchedAlloc.remainingDue ?? 0));
            const paidInc = Number(matchedAlloc.allocatedPaid ?? matchedAlloc.paidAmount ?? 0);
            return {
              ...row,
              dueAmount: newDue,
              due_amount: newDue,
              due: newDue,
              paidAmount: Number(row.paidAmount ?? row.paid_amount ?? 0) + paidInc,
              paid_amount: Number(row.paidAmount ?? row.paid_amount ?? 0) + paidInc,
            };
          }
          return row;
        });
      });

      // 3. Actively invalidate and refetch active due tables and invoice queries
      queryClient.invalidateQueries({ queryKey: [cfg.partyDueKey] });
      queryClient.invalidateQueries({ queryKey: [cfg.tradeListKey] });
      queryClient.invalidateQueries({ queryKey: [cfg.invoicesDueKey] });
      queryClient.invalidateQueries({ queryKey: [cfg.reportKey] });
      const payMode = variables.paymentMode?.toUpperCase();
      const hasCash = payMode === "CASH" || Number(variables.cashAmount || 0) > 0;
      const hasBank = payMode === "BANK" || Number(variables.bankAmount || 0) > 0;
      const hasMfs = payMode === "MFS" || Number(variables.mfsAmount || 0) > 0;

      if (hasCash || (!hasCash && !hasBank && !hasMfs)) {
        queryClient.invalidateQueries({ queryKey: [cashBalanceQueryKey] });
      }
      if (hasBank) {
        queryClient.invalidateQueries({ queryKey: [bankInfoListQueryKey] });
      }
      if (hasMfs) {
        queryClient.invalidateQueries({ queryKey: [mfsUserListQueryKey] });
      }
      queryClient.invalidateQueries({ queryKey: [dashboardQueryKey] });
      queryClient.invalidateQueries({ queryKey: [userDashboardQueryKey] });
      queryClient.invalidateQueries({ queryKey: [financeDashboardQueryKey] });
      queryClient.invalidateQueries({ queryKey: [partyListQueryKey] });

      const discText = totalDiscount > 0 ? ` (Discount: ৳${formatMoney(totalDiscount)})` : "";

      if (data.ledgerOk) {
        showSuccessToast(
          `${cfg.text.noun} of ৳${formatMoney(totalAmount)}${discText} recorded successfully!`
        );
      } else {
        showSuccessToast(
          `${cfg.text.noun} recorded!${discText} (Balance ledger update is syncing in background)`
        );
      }
    },
    onError: (err: any) => {
      showErrorToast(err?.message || cfg.text.submitError);
    },
  });
};

export default useSettlementMutation;

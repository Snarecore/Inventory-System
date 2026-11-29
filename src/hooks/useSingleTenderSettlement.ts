import { useState, useMemo, useCallback } from "react";
import moment from "moment";
import { computeFIFOAllocations } from "@/components/settlement/settlement-utils";
import type { BankAccountItem, MfsAccountItem } from "@/hooks/useFinancialAccounts";
import type { GenericDueInvoice } from "@/components/settlement/TradeDueInvoiceAllocationTable";

export interface UseSingleTenderSettlementOptions<TInvoice extends GenericDueInvoice> {
  invoices: TInvoice[];
  totalDue?: number;
  bankAccounts: BankAccountItem[];
  mfsAccounts: MfsAccountItem[];
  initialDate?: string;
}

export function useSingleTenderSettlement<TInvoice extends GenericDueInvoice>({
  invoices,
  totalDue = 0,
  bankAccounts,
  mfsAccounts,
  initialDate,
}: UseSingleTenderSettlementOptions<TInvoice>) {
  const [amountInput, setAmountInput] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"Cash" | "Bank" | "MFS">("Cash");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [selectedMfsId, setSelectedMfsId] = useState<string>("");
  const [date, setDate] = useState<string>(
    initialDate || moment().format("YYYY-MM-DD")
  );
  const [remark, setRemark] = useState<string>("");
  const [selectedInvoiceNos, setSelectedInvoiceNos] = useState<Set<string>>(() => new Set());

  // Derive active Bank object purely (fallback to first bank if none explicitly selected)
  const selectedBankObj = useMemo(() => {
    if (!bankAccounts || bankAccounts.length === 0) return null;
    if (selectedBankId) {
      return (
        bankAccounts.find(
          (b) => String(b.id || b.bankId) === String(selectedBankId)
        ) || bankAccounts[0]
      );
    }
    return bankAccounts[0];
  }, [bankAccounts, selectedBankId]);

  // Derive active MFS object purely (fallback to first mfs if none explicitly selected)
  const selectedMfsObj = useMemo(() => {
    if (!mfsAccounts || mfsAccounts.length === 0) return null;
    if (selectedMfsId) {
      return (
        mfsAccounts.find((m) => String(m.id) === String(selectedMfsId)) ||
        mfsAccounts[0]
      );
    }
    return mfsAccounts[0];
  }, [mfsAccounts, selectedMfsId]);

  // Effective Bank and MFS IDs for select inputs
  const effectiveBankId = selectedBankObj ? String(selectedBankObj.id || selectedBankObj.bankId || "") : "";
  const effectiveMfsId = selectedMfsObj ? String(selectedMfsObj.id || "") : "";

  // Dues & Selection Calculations
  const totalDueFromInvoices = useMemo(() => {
    if (invoices.length > 0) {
      return invoices.reduce((sum, inv) => sum + Number(inv.dueAmount || 0), 0);
    }
    return Number(totalDue || 0);
  }, [invoices, totalDue]);

  const hasManualSelection = selectedInvoiceNos.size > 0;
  const selectedInvoicesDue = useMemo(() => {
    if (!hasManualSelection) return 0;
    return invoices
      .filter((inv) => selectedInvoiceNos.has(inv.invoiceNo))
      .reduce((sum, inv) => sum + Number(inv.dueAmount || 0), 0);
  }, [invoices, selectedInvoiceNos, hasManualSelection]);

  const effectiveTotalDue = hasManualSelection ? selectedInvoicesDue : totalDueFromInvoices;
  const effectiveInvoices = useMemo(() => {
    return hasManualSelection
      ? invoices.filter((inv) => selectedInvoiceNos.has(inv.invoiceNo))
      : invoices;
  }, [invoices, selectedInvoiceNos, hasManualSelection]);

  const enteredAmount = Math.max(0, parseFloat(amountInput) || 0);

  // FIFO Allocation Engine
  const allocations = useMemo(() => {
    return computeFIFOAllocations(effectiveInvoices, enteredAmount);
  }, [effectiveInvoices, enteredAmount]);

  const allocatedAmount = useMemo(() => {
    return Number(
      allocations.reduce((sum, a) => sum + (a.allocatedAmount || 0), 0).toFixed(2)
    );
  }, [allocations]);

  const remainingDue = Math.max(0, Number((effectiveTotalDue - allocatedAmount).toFixed(2)));

  const allocatedPct =
    effectiveTotalDue > 0
      ? Math.min(100, Math.round((allocatedAmount / effectiveTotalDue) * 100))
      : 0;

  const isAllSelected = invoices.length > 0 && selectedInvoiceNos.size === invoices.length;

  const handleToggleInvoice = useCallback((invoiceNo: string) => {
    setSelectedInvoiceNos((prev) => {
      const next = new Set(prev);
      if (next.has(invoiceNo)) next.delete(invoiceNo);
      else next.add(invoiceNo);
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setSelectedInvoiceNos((prev) => {
      if (invoices.length > 0 && prev.size === invoices.length) {
        return new Set();
      }
      return new Set(invoices.map((inv) => inv.invoiceNo));
    });
  }, [invoices]);

  const numCash = paymentMode === "Cash" ? allocatedAmount : 0;
  const numBank = paymentMode === "Bank" ? allocatedAmount : 0;
  const numMfs = paymentMode === "MFS" ? allocatedAmount : 0;

  const reset = useCallback(() => {
    setAmountInput("");
    setPaymentMode("Cash");
    setSelectedBankId("");
    setSelectedMfsId("");
    setDate(initialDate || moment().format("YYYY-MM-DD"));
    setRemark("");
    setSelectedInvoiceNos(new Set());
  }, [initialDate]);

  return {
    amountInput,
    setAmountInput,
    paymentMode,
    setPaymentMode,
    selectedBankId: effectiveBankId,
    setSelectedBankId,
    selectedBankObj,
    selectedMfsId: effectiveMfsId,
    setSelectedMfsId,
    selectedMfsObj,
    date,
    setDate,
    remark,
    setRemark,
    selectedInvoiceNos,
    handleToggleInvoice,
    handleToggleSelectAll,
    isAllSelected,
    hasManualSelection,
    effectiveTotalDue,
    allocations,
    allocatedAmount,
    remainingDue,
    allocatedPct,
    numCash,
    numBank,
    numMfs,
    reset,
  };
}

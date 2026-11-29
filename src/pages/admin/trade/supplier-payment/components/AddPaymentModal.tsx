import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import DatePicker from "@/components/common/DatePicker";
import { usePurchasesInvoicesDueQuery as useSupplierInvoicesDueQuery } from "@/hooks/usePurchasesInvoicesDue";
import { useFinancialAccounts } from "@/hooks/useFinancialAccounts";
import { usePaymentMutation } from "@/hooks/usePaymentMutation";
import { sortInvoicesFIFO } from "@/services/collection-service";
import DuePurchaseInvoiceAllocationTable from "./DuePurchaseInvoiceAllocationTable";
import type { SupplierDueItem, PaymentReceiptData } from "@/types/payment.types";
import { formatMoney } from "@/utils/formatters";
import { showErrorToast } from "@/utils/toast-utils";
import { usePermission } from "@/hooks/usePermission";
import TradePartyInfoStrip from "@/components/settlement/TradePartyInfoStrip";
import TradeQuickAmountSection from "@/components/settlement/TradeQuickAmountSection";
import TradePaymentTenderSection from "@/components/settlement/TradePaymentTenderSection";
import { useSingleTenderSettlement } from "@/hooks/useSingleTenderSettlement";

export interface AddPaymentModalProps {
  isOpen: boolean;
  supplier: SupplierDueItem | null;
  onClose: () => void;
  onSuccess?: (receiptData: PaymentReceiptData) => void;
}

export const AddPaymentModal: React.FC<AddPaymentModalProps> = ({
  isOpen,
  supplier,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const { canCreate } = usePermission();
  const supplierId = supplier?.supplierId ? String(supplier.supplierId) : "";

  // 1. Fetch Invoices Due for Supplier
  const {
    data: rawInvoices = [],
    isLoading: isInvoicesLoading,
    isError: isInvoicesError,
    refetch: refetchInvoices,
  } = useSupplierInvoicesDueQuery(supplierId, {
    enabled: Boolean(isOpen && supplierId),
  });

  const invoices = sortInvoicesFIFO(rawInvoices);

  // 2. Fetch Bank & MFS Accounts
  const {
    activeBankAccounts: registeredBankAccounts,
    activeMfsAccounts: registeredMfsAccounts,
    isLoading: isAccountsLoading,
  } = useFinancialAccounts();

  // 3. Payment Mutation
  const paymentMutation = usePaymentMutation();

  // 4. Shared Settlement State & Pure Calculations
  const {
    amountInput,
    setAmountInput,
    paymentMode,
    setPaymentMode,
    selectedBankId,
    setSelectedBankId,
    selectedBankObj,
    selectedMfsId,
    setSelectedMfsId,
    selectedMfsObj,
    date: paymentDate,
    setDate: setPaymentDate,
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
  } = useSingleTenderSettlement({
    invoices,
    totalDue: Number(supplier?.totalDue || 0),
    bankAccounts: registeredBankAccounts,
    mfsAccounts: registeredMfsAccounts,
  });

  // Reset form when modal opens or supplier changes
  useEffect(() => {
    if (isOpen) {
      reset();
    }
  }, [isOpen, supplierId, reset]);

  // Form Submission Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMutation.isPending) return;

    if (!supplier) {
      showErrorToast("No supplier selected");
      return;
    }

    if (!canCreate("supplier_payment")) {
      showErrorToast("You do not have permission to record supplier payment.");
      return;
    }

    if (!allocatedAmount || allocatedAmount <= 0) {
      showErrorToast("Please enter a valid payment amount");
      return;
    }

    if (allocatedAmount > effectiveTotalDue) {
      showErrorToast(
        hasManualSelection
          ? "Payment amount cannot be greater than the selected bills' due"
          : "Payment amount cannot be greater than total due"
      );
      return;
    }

    if (paymentMode === "Bank" && !selectedBankObj) {
      showErrorToast("Please select a valid bank account");
      return;
    }

    if (paymentMode === "MFS" && !selectedMfsObj) {
      showErrorToast("Please select a valid MFS account");
      return;
    }

    const activeAllocations = allocations.filter((a) => (a.allocatedAmount || 0) > 0);
    if (invoices.length > 0 && activeAllocations.length === 0) {
      showErrorToast("No due purchase invoices were allocated with this amount");
      return;
    }

    try {
      const result = await paymentMutation.mutateAsync({
        supplierId: supplier.supplierId || supplier.id || "",
        supplierName: supplier.supplierName || "Supplier",
        supplierPhone: supplier.supplierPhone || "",
        paymentDate,
        paymentMode,
        remark: remark.trim(),
        allocations: activeAllocations,
        selectedBank: selectedBankObj,
        selectedMfs: selectedMfsObj,
        totalPaid: allocatedAmount,
        totalDiscount: 0,
        remainingTotalDue: remainingDue,
        cashAmount: numCash,
        bankAmount: numBank,
        mfsAmount: numMfs,
      });

      if (result.success) {
        if (onSuccess) {
          const receiptData: PaymentReceiptData = {
            receiptNo: `PAY-${Date.now().toString().slice(-6)}`,
            paymentDate,
            supplierName: supplier.supplierName || "Supplier",
            supplierPhone: supplier.supplierPhone || "",
            supplierId: supplier.supplierId || supplier.id || "",
            totalAmount: allocatedAmount,
            totalDiscount: 0,
            paymentMode,
            cashAmount: numCash,
            bankAmount: numBank,
            mfsAmount: numMfs,
            bankDetails: selectedBankObj
              ? {
                  bankName: selectedBankObj.bankName,
                  accountNumber: selectedBankObj.accountNo,
                  accountHolderName: selectedBankObj.bankAccountName,
                }
              : null,
            mfsDetails: selectedMfsObj
              ? {
                  mfsName: selectedMfsObj.mfsName,
                  mfsPhone: selectedMfsObj.mfsPhone,
                }
              : null,
            remark: remark.trim(),
            allocations: activeAllocations.map((a) => ({
              invoiceNo: a.invoiceNo,
              paidAmount: a.allocatedAmount || 0,
              dueAmount: a.dueAmount || 0,
            })),
          };

          onSuccess(receiptData);
        }

        onClose();
      }
    } catch (err: any) {
      console.error("Payment submission failed:", err);
      showErrorToast(err?.message || "Failed to submit supplier payment");
    }
  };

  if (!isOpen || !supplier) return null;

  return (
    <Modal
      isOpen={isOpen}
      title={t("Supplier Due Payment")}
      onClose={onClose}
      width="w-full max-w-[740px]"
      className="!pt-2 !pb-2.5 sm:!pt-2.5 sm:!pb-3.5"
      headerClassName="!pb-1.5"
      bodyClassName="!mt-1"
    >
      <form onSubmit={handleSubmit} className="space-y-2">
        {/* Supplier Information Strip & Payment Amount in one row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <TradePartyInfoStrip
            name={supplier.supplierName}
            phone={supplier.supplierPhone}
            totalDue={effectiveTotalDue}
            partyType="supplier"
          />

          <TradeQuickAmountSection
            label={t("Payment Amount")}
            placeholder={t("Enter payment amount (e.g. 500)")}
            amountInput={amountInput}
            onAmountChange={setAmountInput}
            effectiveTotalDue={effectiveTotalDue}
            allocatedAmount={allocatedAmount}
            allocatedPct={allocatedPct}
          />
        </div>

        {/* Due Purchase Bills Error Banner */}
        {isInvoicesError && (
          <div className="p-2 text-xs text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-md flex items-center justify-between">
            <span>{t("Failed to load due purchase bills.")}</span>
            <button
              type="button"
              onClick={() => refetchInvoices()}
              className="text-xs font-semibold underline hover:opacity-80 cursor-pointer"
            >
              {t("Retry")}
            </button>
          </div>
        )}

        {/* Due Purchase Bills Allocation Table */}
        <DuePurchaseInvoiceAllocationTable
          invoices={invoices}
          isLoading={isInvoicesLoading}
          selectedInvoiceNos={selectedInvoiceNos}
          onToggleInvoice={handleToggleInvoice}
          onToggleSelectAll={handleToggleSelectAll}
          isAllSelected={isAllSelected}
          allocations={allocations}
        />

        {/* Payment Tender Selector (Cash, Bank, MFS) */}
        <TradePaymentTenderSection
          paymentMode={paymentMode}
          onPaymentModeChange={setPaymentMode}
          bankAccounts={registeredBankAccounts}
          selectedBankId={selectedBankId}
          onBankChange={setSelectedBankId}
          mfsAccounts={registeredMfsAccounts}
          selectedMfsId={selectedMfsId}
          onMfsChange={setSelectedMfsId}
          isAccountsLoading={isAccountsLoading}
        />

        {/* Date and Remark Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
          <div>
            <label className="text-[11px] font-semibold text-[var(--ui-text)] mb-0.5 block">
              {t("Payment Date")} <span className="text-red-500">*</span>
            </label>
            <DatePicker
              value={paymentDate}
              onChange={(date: string) => setPaymentDate(date)}
              className="w-full text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[var(--ui-text)] mb-0.5 block">
              {t("Remark / Note (Optional)")}
            </label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={t("e.g. Supplier payment via bank transfer")}
              className="w-full px-2.5 py-1.5 text-xs bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-md focus:border-[var(--primary-color)] focus:ring-1 focus:ring-[var(--primary-color)] outline-none text-[var(--ui-text)]"
            />
          </div>
        </div>

        {/* Summary Footer & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ui-border)] mt-2">
          <div className="flex items-center gap-3 text-xs">
            <div>
              <span className="text-[10px] text-[var(--ui-text-muted)] block">{t("Remaining Due")}</span>
              <span className="font-bold text-[var(--ui-text)]">৳{formatMoney(remainingDue)}</span>
            </div>
            <div className="h-6 w-px bg-[var(--ui-border)]" />
            <div>
              <span className="text-[10px] text-[var(--ui-text-muted)] block">{t("Paying Now")}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                ৳{formatMoney(allocatedAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={paymentMutation.isPending}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={paymentMutation.isPending || allocatedAmount <= 0}
              className="bg-[var(--primary-color)] text-white hover:opacity-90"
            >
              {paymentMutation.isPending
                ? t("Recording...")
                : `${t("Pay")} ৳${formatMoney(allocatedAmount)}`}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default AddPaymentModal;

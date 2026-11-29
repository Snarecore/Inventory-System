import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import DatePicker from "@/components/common/DatePicker";
import { useCustomerInvoicesDueQuery } from "@/hooks/useCustomerInvoicesDue";
import { useFinancialAccounts } from "@/hooks/useFinancialAccounts";
import { useCollectionMutation } from "@/hooks/useCollectionMutation";
import { sortInvoicesFIFO } from "@/services/collection-service";
import DueInvoiceAllocationTable from "./DueInvoiceAllocationTable";
import type { CollectionReceiptData } from "./CollectionReceiptModal";
import { formatMoney } from "@/utils/formatters";
import { showErrorToast } from "@/utils/toast-utils";
import type { CustomerDueItem } from "@/types/collection.types";
import { usePermission } from "@/hooks/usePermission";
import TradePartyInfoStrip from "@/components/settlement/TradePartyInfoStrip";
import TradeQuickAmountSection from "@/components/settlement/TradeQuickAmountSection";
import TradePaymentTenderSection from "@/components/settlement/TradePaymentTenderSection";
import { useSingleTenderSettlement } from "@/hooks/useSingleTenderSettlement";

export interface AddCollectionModalProps {
  isOpen: boolean;
  customer: CustomerDueItem | null;
  onClose: () => void;
  onSuccess?: (receiptData: CollectionReceiptData) => void;
}

export const AddCollectionModal: React.FC<AddCollectionModalProps> = ({
  isOpen,
  customer,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const { canCreate } = usePermission();
  const customerId = customer?.customerId ? String(customer.customerId) : "";

  // 1. Fetch Invoices Due for Customer
  const {
    data: rawInvoices = [],
    isLoading: isInvoicesLoading,
    isError: isInvoicesError,
    refetch: refetchInvoices,
  } = useCustomerInvoicesDueQuery(customerId, {
    enabled: Boolean(isOpen && customerId),
  });

  const invoices = sortInvoicesFIFO(rawInvoices);

  // 2. Fetch Bank & MFS Accounts
  const {
    activeBankAccounts: registeredBankAccounts,
    activeMfsAccounts: registeredMfsAccounts,
    isLoading: isAccountsLoading,
  } = useFinancialAccounts();

  // 3. Collection Mutation
  const collectionMutation = useCollectionMutation();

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
    date: collectionDate,
    setDate: setCollectionDate,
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
    totalDue: Number(customer?.totalDue || 0),
    bankAccounts: registeredBankAccounts,
    mfsAccounts: registeredMfsAccounts,
  });

  // Reset form when modal opens or customer changes
  useEffect(() => {
    if (isOpen) {
      reset();
    }
  }, [isOpen, customerId, reset]);

  // Form Submission Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (collectionMutation.isPending) return;

    if (!customer) {
      showErrorToast("No customer selected");
      return;
    }

    if (!canCreate("customer_collection")) {
      showErrorToast("You do not have permission to record customer collection.");
      return;
    }

    if (!allocatedAmount || allocatedAmount <= 0) {
      showErrorToast("Please enter a valid collection amount");
      return;
    }

    if (allocatedAmount > effectiveTotalDue) {
      showErrorToast(
        hasManualSelection
          ? "Collection amount cannot be greater than the selected bills' due"
          : "Collection amount cannot be greater than total due"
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
      showErrorToast("No due invoices were allocated with this amount");
      return;
    }

    try {
      const result = await collectionMutation.mutateAsync({
        customerId: customer.customerId || customer.id || "",
        customerName: customer.customerName || "Customer",
        customerPhone: customer.customerPhone || "",
        collectionDate,
        paymentMode,
        remark: remark.trim(),
        allocations: activeAllocations,
        selectedBank: selectedBankObj,
        selectedMfs: selectedMfsObj,
        totalCollected: allocatedAmount,
        totalDiscount: 0,
        remainingTotalDue: remainingDue,
        cashAmount: numCash,
        bankAmount: numBank,
        mfsAmount: numMfs,
      });

      if (result.success) {
        if (onSuccess) {
          const receiptData: CollectionReceiptData = {
            receiptNo: `REC-${Date.now().toString().slice(-6)}`,
            collectionDate,
            customerName: customer.customerName || "Customer",
            customerPhone: customer.customerPhone || "",
            customerId: customer.customerId || customer.id || "",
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
      console.error("Collection submission failed:", err);
      showErrorToast(err?.message || "Failed to submit customer collection");
    }
  };

  if (!isOpen || !customer) return null;

  return (
    <Modal
      isOpen={isOpen}
      title={t("Customer Collection")}
      onClose={onClose}
      width="w-full max-w-[740px]"
      className="!pt-2 !pb-2.5 sm:!pt-2.5 sm:!pb-3.5"
      headerClassName="!pb-1.5"
      bodyClassName="!mt-1"
    >
      <form onSubmit={handleSubmit} className="space-y-2">
        {/* Customer Information Strip & Collection Amount in one row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <TradePartyInfoStrip
            name={customer.customerName}
            phone={customer.customerPhone}
            totalDue={effectiveTotalDue}
            partyType="customer"
          />

          <TradeQuickAmountSection
            label={t("Collection Amount")}
            placeholder={t("Enter collection amount (e.g. 500)")}
            amountInput={amountInput}
            onAmountChange={setAmountInput}
            effectiveTotalDue={effectiveTotalDue}
            allocatedAmount={allocatedAmount}
            allocatedPct={allocatedPct}
          />
        </div>

        {/* Due Invoices Error Banner */}
        {isInvoicesError && (
          <div className="p-2 text-xs text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-md flex items-center justify-between">
            <span>{t("Failed to load due invoices.")}</span>
            <button
              type="button"
              onClick={() => refetchInvoices()}
              className="text-xs font-semibold underline hover:opacity-80 cursor-pointer"
            >
              {t("Retry")}
            </button>
          </div>
        )}

        {/* Due Invoices Allocation Table */}
        <DueInvoiceAllocationTable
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
              {t("Collection Date")} <span className="text-red-500">*</span>
            </label>
            <DatePicker
              value={collectionDate}
              onChange={(date: string) => setCollectionDate(date)}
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
              placeholder={t("e.g. Received via bKash personal")}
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
              <span className="text-[10px] text-[var(--ui-text-muted)] block">{t("Collecting Now")}</span>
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
              disabled={collectionMutation.isPending}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={collectionMutation.isPending || allocatedAmount <= 0}
              className="bg-[var(--primary-color)] text-white hover:opacity-90"
            >
              {collectionMutation.isPending
                ? t("Recording...")
                : `${t("Collect")} ৳${formatMoney(allocatedAmount)}`}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default AddCollectionModal;

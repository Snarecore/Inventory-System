import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import DatePicker from "@/components/common/DatePicker";
import { useCustomerInvoicesDueQuery } from "@/hooks/useCustomerInvoicesDue";
import { usePurchasesInvoicesDueQuery } from "@/hooks/usePurchasesInvoicesDue";
import { useFinancialAccounts } from "@/hooks/useFinancialAccounts";
import { useSettlementMutation, type SettlementPartyType } from "@/hooks/useSettlementMutation";
import { sortInvoicesFIFO } from "@/services/collection-service";
import TradeDueInvoiceAllocationTable from "@/components/settlement/TradeDueInvoiceAllocationTable";
import { formatMoney } from "@/utils/formatters";
import { showErrorToast } from "@/utils/toast-utils";
import { usePermission } from "@/hooks/usePermission";
import TradePartyInfoStrip from "@/components/settlement/TradePartyInfoStrip";
import TradeQuickAmountSection from "@/components/settlement/TradeQuickAmountSection";
import TradePaymentTenderSection from "@/components/settlement/TradePaymentTenderSection";
import { useSingleTenderSettlement } from "@/hooks/useSingleTenderSettlement";

/**
 * Shared "record due settlement" modal:
 *  - customer → Customer Collection
 *  - supplier → Supplier Due Payment
 * All per-party differences live in SETTLEMENT_MODAL_CONFIG.
 */
interface SettlementModalConfig {
  useInvoicesDueQuery: (partyId: string, options: { enabled: boolean }) => any;
  permissionModule: string;
  fallbackPartyName: string;
  receiptPrefix: string;
  /** Receipt field name for the settlement date. */
  receiptDateField: "collectionDate" | "paymentDate";
  text: {
    noParty: string;
    noPermission: string;
    invalidAmount: string;
    overSelectedDue: string;
    overTotalDue: string;
    noAllocation: string;
    consoleFailed: string;
    submitFailed: string;
    title: string;
    amountLabel: string;
    amountPlaceholder: string;
    invoicesLoadError: string;
    dateLabel: string;
    remarkPlaceholder: string;
    nowLabel: string;
    actionLabel: string;
  };
}

const SETTLEMENT_MODAL_CONFIG: Record<SettlementPartyType, SettlementModalConfig> = {
  customer: {
    useInvoicesDueQuery: useCustomerInvoicesDueQuery,
    permissionModule: "customer_collection",
    fallbackPartyName: "Customer",
    receiptPrefix: "REC",
    receiptDateField: "collectionDate",
    text: {
      noParty: "No customer selected",
      noPermission: "You do not have permission to record customer collection.",
      invalidAmount: "Please enter a valid collection amount",
      overSelectedDue: "Collection amount cannot be greater than the selected bills' due",
      overTotalDue: "Collection amount cannot be greater than total due",
      noAllocation: "No due invoices were allocated with this amount",
      consoleFailed: "Collection submission failed:",
      submitFailed: "Failed to submit customer collection",
      title: "Customer Collection",
      amountLabel: "Collection Amount",
      amountPlaceholder: "Enter collection amount (e.g. 500)",
      invoicesLoadError: "Failed to load due invoices.",
      dateLabel: "Collection Date",
      remarkPlaceholder: "e.g. Received via bKash personal",
      nowLabel: "Collecting Now",
      actionLabel: "Collect",
    },
  },
  supplier: {
    useInvoicesDueQuery: usePurchasesInvoicesDueQuery,
    permissionModule: "supplier_payment",
    fallbackPartyName: "Supplier",
    receiptPrefix: "PAY",
    receiptDateField: "paymentDate",
    text: {
      noParty: "No supplier selected",
      noPermission: "You do not have permission to record supplier payment.",
      invalidAmount: "Please enter a valid payment amount",
      overSelectedDue: "Payment amount cannot be greater than the selected bills' due",
      overTotalDue: "Payment amount cannot be greater than total due",
      noAllocation: "No due purchase invoices were allocated with this amount",
      consoleFailed: "Payment submission failed:",
      submitFailed: "Failed to submit supplier payment",
      title: "Supplier Due Payment",
      amountLabel: "Payment Amount",
      amountPlaceholder: "Enter payment amount (e.g. 500)",
      invoicesLoadError: "Failed to load due purchase bills.",
      dateLabel: "Payment Date",
      remarkPlaceholder: "e.g. Supplier payment via bank transfer",
      nowLabel: "Paying Now",
      actionLabel: "Pay",
    },
  },
};

export interface SettlementModalProps {
  partyType: SettlementPartyType;
  isOpen: boolean;
  /** A CustomerDueItem (customer) or SupplierDueItem (supplier). */
  party: any | null;
  onClose: () => void;
  /** Receives CollectionReceiptData (customer) or PaymentReceiptData (supplier). */
  onSuccess?: (receiptData: any) => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({
  partyType,
  isOpen,
  party,
  onClose,
  onSuccess,
}) => {
  const cfg = SETTLEMENT_MODAL_CONFIG[partyType];
  const { text } = cfg;
  const { t } = useTranslation();
  const { canCreate } = usePermission();

  // customerId / supplierId, customerName / supplierName, ...
  const rawPartyId = party?.[`${partyType}Id`];
  const partyName: string | undefined = party?.[`${partyType}Name`];
  const partyPhone: string | undefined = party?.[`${partyType}Phone`];
  const partyId = rawPartyId ? String(rawPartyId) : "";

  // 1. Fetch Invoices Due for the party
  const {
    data: rawInvoices = [],
    isLoading: isInvoicesLoading,
    isError: isInvoicesError,
    refetch: refetchInvoices,
  } = cfg.useInvoicesDueQuery(partyId, {
    enabled: Boolean(isOpen && partyId),
  });

  const invoices = sortInvoicesFIFO(rawInvoices);

  // 2. Fetch Bank & MFS Accounts
  const {
    activeBankAccounts: registeredBankAccounts,
    activeMfsAccounts: registeredMfsAccounts,
    isLoading: isAccountsLoading,
  } = useFinancialAccounts();

  // 3. Settlement Mutation
  const settlementMutation = useSettlementMutation(partyType);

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
    date: settlementDate,
    setDate: setSettlementDate,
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
    totalDue: Number(party?.totalDue || 0),
    bankAccounts: registeredBankAccounts,
    mfsAccounts: registeredMfsAccounts,
  });

  // Reset form when modal opens or party changes
  useEffect(() => {
    if (isOpen) {
      reset();
    }
  }, [isOpen, partyId, reset]);

  // Form Submission Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settlementMutation.isPending) return;

    if (!party) {
      showErrorToast(text.noParty);
      return;
    }

    if (!canCreate(cfg.permissionModule)) {
      showErrorToast(text.noPermission);
      return;
    }

    if (!allocatedAmount || allocatedAmount <= 0) {
      showErrorToast(text.invalidAmount);
      return;
    }

    if (allocatedAmount > effectiveTotalDue) {
      showErrorToast(hasManualSelection ? text.overSelectedDue : text.overTotalDue);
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
      showErrorToast(text.noAllocation);
      return;
    }

    const resolvedPartyId = rawPartyId || party.id || "";
    const resolvedPartyName = partyName || cfg.fallbackPartyName;
    const resolvedPartyPhone = partyPhone || "";

    try {
      const result = await settlementMutation.mutateAsync({
        partyId: resolvedPartyId,
        partyName: resolvedPartyName,
        partyPhone: resolvedPartyPhone,
        date: settlementDate,
        paymentMode,
        remark: remark.trim(),
        allocations: activeAllocations,
        selectedBank: selectedBankObj,
        selectedMfs: selectedMfsObj,
        totalAmount: allocatedAmount,
        totalDiscount: 0,
        remainingTotalDue: remainingDue,
        cashAmount: numCash,
        bankAmount: numBank,
        mfsAmount: numMfs,
      });

      if (result.success) {
        if (onSuccess) {
          const receiptData = {
            receiptNo: `${cfg.receiptPrefix}-${Date.now().toString().slice(-6)}`,
            [cfg.receiptDateField]: settlementDate,
            [`${partyType}Name`]: resolvedPartyName,
            [`${partyType}Phone`]: resolvedPartyPhone,
            [`${partyType}Id`]: resolvedPartyId,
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
      console.error(text.consoleFailed, err);
      showErrorToast(err?.message || text.submitFailed);
    }
  };

  if (!isOpen || !party) return null;

  return (
    <Modal
      isOpen={isOpen}
      title={t(text.title)}
      onClose={onClose}
      width="w-full max-w-[740px]"
      className="!pt-2 !pb-2.5 sm:!pt-2.5 sm:!pb-3.5"
      headerClassName="!pb-1.5"
      bodyClassName="!mt-1"
    >
      <form onSubmit={handleSubmit} className="space-y-2">
        {/* Party Information Strip & Amount in one row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <TradePartyInfoStrip
            name={partyName}
            phone={partyPhone}
            totalDue={effectiveTotalDue}
            partyType={partyType}
          />

          <TradeQuickAmountSection
            label={t(text.amountLabel)}
            placeholder={t(text.amountPlaceholder)}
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
            <span>{t(text.invoicesLoadError)}</span>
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
        <TradeDueInvoiceAllocationTable
          partyType={partyType}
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
              {t(text.dateLabel)} <span className="text-red-500">*</span>
            </label>
            <DatePicker
              value={settlementDate}
              onChange={(date: string) => setSettlementDate(date)}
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
              placeholder={t(text.remarkPlaceholder)}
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
              <span className="text-[10px] text-[var(--ui-text-muted)] block">{t(text.nowLabel)}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                ৳{formatMoney(allocatedAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              data-nav-skip="true"
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={settlementMutation.isPending}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={settlementMutation.isPending || allocatedAmount <= 0}
              className="bg-[var(--primary-color)] text-white hover:opacity-90"
            >
              {settlementMutation.isPending
                ? t("Recording...")
                : `${t(text.actionLabel)} ৳${formatMoney(allocatedAmount)}`}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default SettlementModal;

import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { FiPrinter } from "react-icons/fi";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import { formatMoney } from "@/utils/formatters";
import type { PaymentReceiptData } from "@/types/payment.types";
import { openPaymentReceiptPdfPreview } from "@/utils/trade-invoice-pdf";

interface PaymentReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: PaymentReceiptData | null;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  onClose,
  receiptData,
}) => {
  const { t } = useTranslation();
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !receiptData) return null;

  const handlePrint = () => {
    void openPaymentReceiptPdfPreview({ receiptData });
  };

  return (
    <Modal
      isOpen={isOpen}
      title={t("Payment Voucher")}
      onClose={onClose}
      width="w-full max-w-[620px]"
      className="!pt-2.5 !pb-3"
      headerClassName="!pb-1"
      bodyClassName="!mt-1.5"
    >
      <div className="space-y-2.5 text-xs">
        {/* Printable Preview Container */}
        <div
          ref={printAreaRef}
          className="p-3 bg-white border border-gray-200 rounded-lg space-y-2 shadow-xs"
        >
          {/* Header Banner */}
          <div className="text-center pb-2 border-b border-gray-200">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-900">
              {t("Supplier Payment Voucher")}
            </h3>
            <p className="text-[11px] text-gray-500 font-medium">
              {t("Official Trade Disbursement Voucher")}
            </p>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-2 p-2 bg-gray-50 rounded-md border border-gray-100 text-[11px]">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">{t("Voucher No:")}</span>
                <span className="font-bold text-gray-900">
                  {receiptData.receiptNo}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">{t("Payment Date:")}</span>
                <span className="font-medium text-gray-800">
                  {receiptData.paymentDate}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">{t("Payment Mode:")}</span>
                <span className="font-bold text-emerald-800">
                  {t(receiptData.paymentMode)}
                </span>
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1 truncate">
                <span className="text-gray-500 font-medium">{t("Supplier:")}</span>
                <span className="font-bold text-gray-900 truncate">
                  {receiptData.supplierName}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">{t("Phone:")}</span>
                <span className="font-medium text-gray-800">
                  {receiptData.supplierPhone || "-"}
                </span>
              </div>
              {receiptData.bankDetails && (
                <div className="flex items-center gap-1 truncate text-sky-900 font-medium text-[10px]">
                  <span>{t("Bank")}: {receiptData.bankDetails.bankName}</span>
                  <span>({receiptData.bankDetails.accountNumber})</span>
                </div>
              )}
              {receiptData.mfsDetails && (
                <div className="flex items-center gap-1 truncate text-purple-900 font-medium text-[10px]">
                  <span>{t("MFS")}: {receiptData.mfsDetails.mfsName}</span>
                  <span>({receiptData.mfsDetails.mfsPhone})</span>
                </div>
              )}
            </div>
          </div>

          {/* Allocation Table */}
          {receiptData.allocations.length > 0 && (
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-[var(--table-header-bg,var(--primary-color))] text-[var(--table-header-text,var(--ui-on-accent,#ffffff))] font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-1 px-2 w-7">#</th>
                    <th className="py-1 px-2">{t("Invoice No")}</th>
                    <th className="py-1 px-2 text-right">{t("Paid (৳)")}</th>
                    <th className="py-1 px-2 text-right">{t("Discount (৳)")}</th>
                    <th className="py-1 px-2 text-right">{t("Remaining (৳)")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {receiptData.allocations.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="py-1 px-2 text-gray-400 text-[10px]">
                        {idx + 1}
                      </td>
                      <td className="py-1 px-2 font-bold text-gray-800">
                        {item.invoiceNo}
                      </td>
                      <td className="py-1 px-2 text-right font-bold text-emerald-700">
                        ৳ {formatMoney(item.paidAmount)}
                      </td>
                      <td className="py-1 px-2 text-right text-amber-700">
                        ৳ {formatMoney(item.discountAmount || 0)}
                      </td>
                      <td className="py-1 px-2 text-right text-gray-700">
                        ৳ {formatMoney(item.dueAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Summary Box */}
          <div className="flex justify-end pt-1">
            <div className="w-56 space-y-1 text-xs">
              <div className="flex justify-between py-0.5 text-gray-600">
                <span>{t("Paid Amount:")}</span>
                <span className="font-bold text-gray-900">
                  ৳ {formatMoney(receiptData.totalAmount)}
                </span>
              </div>
              {(receiptData.totalDiscount || 0) > 0 && (
                <div className="flex justify-between py-0.5 text-amber-800">
                  <span>{t("Discount Availed:")}</span>
                  <span className="font-bold">
                    ৳ {formatMoney(receiptData.totalDiscount || 0)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-t border-gray-300 font-bold text-gray-900 text-sm">
                <span>{t("Total Settled:")}</span>
                <span className="text-emerald-800 font-bold">
                  ৳ {formatMoney((receiptData.totalAmount || 0) + (receiptData.totalDiscount || 0))}
                </span>
              </div>
            </div>
          </div>

          {receiptData.remark && (
            <div className="p-1.5 bg-gray-50 rounded border border-gray-200 text-[11px] text-gray-600">
              <span className="font-bold text-gray-700">{t("Note:")} </span>
              {receiptData.remark}
            </div>
          )}
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-200">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="cursor-pointer"
          >
            {t("Close")}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handlePrint}
            className="flex items-center gap-1.5 cursor-pointer bg-[var(--primary-color)]"
          >
            <FiPrinter size={13} />
            <span>{t("Print Voucher")}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default PaymentReceiptModal;

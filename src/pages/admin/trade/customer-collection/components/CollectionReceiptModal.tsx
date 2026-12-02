import React, { useRef } from "react";
import { FiPrinter } from "react-icons/fi";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import { formatMoney } from "@/utils/formatters";
import { openCollectionReceiptPdfPreview } from "@/utils/trade-invoice-pdf";

export interface CollectionReceiptData {
  receiptNo?: string;
  collectionDate: string;
  customerName: string;
  customerPhone: string;
  customerId: string | number;
  totalAmount: number;
  totalDiscount?: number;
  paymentMode: string;
  bankDetails?: {
    bankName?: string;
    accountNumber?: string;
    accountHolderName?: string;
  } | null;
  mfsDetails?: {
    mfsName?: string;
    mfsPhone?: string;
  } | null;
  remark?: string;
  cashAmount?: number;
  bankAmount?: number;
  mfsAmount?: number;
  allocations: {
    invoiceNo: string;
    paidAmount: number;
    discountAmount?: number;
    dueAmount: number;
  }[];
  businessName?: string;
  businessPhone?: string;
}

interface CollectionReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: CollectionReceiptData | null;
}

export const CollectionReceiptModal: React.FC<CollectionReceiptModalProps> = ({
  isOpen,
  onClose,
  receiptData,
}) => {
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !receiptData) return null;

  const formattedDate = receiptData.collectionDate
    ? String(receiptData.collectionDate).replace("T", " ").split(" ")[0]
    : "-";

  const handlePrint = () => {
    void openCollectionReceiptPdfPreview({ receiptData });
  };

  const hasMultipleTenders =
    (Number(receiptData.cashAmount || 0) > 0 ? 1 : 0) +
      (Number(receiptData.bankAmount || 0) > 0 ? 1 : 0) +
      (Number(receiptData.mfsAmount || 0) > 0 ? 1 : 0) >
    1;

  return (
    <Modal
      isOpen={isOpen}
      title="Collection Voucher"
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
              Customer Collection Voucher
            </h3>
            <p className="text-[11px] text-gray-500 font-medium">
              Official Trade Collection Voucher
            </p>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-2 p-2 bg-gray-50 rounded-md border border-gray-100 text-[11px]">
            <div className="space-y-0.5">
              {receiptData.receiptNo && (
                <div className="flex items-center gap-1">
                  <span className="text-gray-500 font-medium">Voucher No:</span>
                  <span className="font-bold text-gray-900">
                    {receiptData.receiptNo}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">Collection Date:</span>
                <span className="font-medium text-gray-800">
                  {formattedDate}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">Payment Mode:</span>
                <span className="font-bold text-emerald-800">
                  {receiptData.paymentMode}
                </span>
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1 truncate">
                <span className="text-gray-500 font-medium">Customer:</span>
                <span className="font-bold text-gray-900 truncate">
                  {receiptData.customerName}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-500 font-medium">Phone:</span>
                <span className="font-medium text-gray-800">
                  {receiptData.customerPhone || "-"}
                </span>
              </div>
              {receiptData.bankDetails && (
                <div className="flex items-center gap-1 truncate text-sky-900 font-medium text-[10px]">
                  <span>Bank: {receiptData.bankDetails.bankName}</span>
                  <span>({receiptData.bankDetails.accountNumber})</span>
                </div>
              )}
              {receiptData.mfsDetails && (
                <div className="flex items-center gap-1 truncate text-purple-900 font-medium text-[10px]">
                  <span>MFS: {receiptData.mfsDetails.mfsName}</span>
                  {receiptData.mfsDetails.mfsPhone && (
                    <span>({receiptData.mfsDetails.mfsPhone})</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Tender Breakdown if multiple methods used */}
          {hasMultipleTenders && (
            <div className="flex flex-wrap items-center gap-3 px-2 py-1.5 bg-gray-50 border border-gray-200 rounded text-[11px] text-gray-700">
              <span className="font-semibold text-gray-900">Payment Split:</span>
              {Number(receiptData.cashAmount || 0) > 0 && (
                <span>
                  Cash:{" "}
                  <strong className="text-emerald-700">
                    ৳ {formatMoney(receiptData.cashAmount || 0)}
                  </strong>
                </span>
              )}
              {Number(receiptData.bankAmount || 0) > 0 && (
                <span>
                  Bank:{" "}
                  <strong className="text-sky-700">
                    ৳ {formatMoney(receiptData.bankAmount || 0)}
                  </strong>
                </span>
              )}
              {Number(receiptData.mfsAmount || 0) > 0 && (
                <span>
                  MFS:{" "}
                  <strong className="text-purple-700">
                    ৳ {formatMoney(receiptData.mfsAmount || 0)}
                  </strong>
                </span>
              )}
            </div>
          )}

          {/* Allocation Table */}
          {receiptData.allocations.length > 0 && (
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-[var(--table-header-bg,var(--primary-color))] text-[var(--table-header-text,var(--ui-on-accent,#ffffff))] font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-1 px-2 w-7">#</th>
                    <th className="py-1 px-2">Invoice No</th>
                    <th className="py-1 px-2 text-right">Paid (৳)</th>
                    <th className="py-1 px-2 text-right">Discount (৳)</th>
                    <th className="py-1 px-2 text-right">Remaining (৳)</th>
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
                <span>Received Amount:</span>
                <span className="font-bold text-gray-900">
                  ৳ {formatMoney(receiptData.totalAmount)}
                </span>
              </div>
              {(receiptData.totalDiscount || 0) > 0 && (
                <div className="flex justify-between py-0.5 text-amber-800">
                  <span>Discount Allowed:</span>
                  <span className="font-bold">
                    ৳ {formatMoney(receiptData.totalDiscount || 0)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-t border-gray-300 font-bold text-gray-900 text-sm">
                <span>Total Settled:</span>
                <span className="text-emerald-800 font-bold">
                  ৳ {formatMoney((receiptData.totalAmount || 0) + (receiptData.totalDiscount || 0))}
                </span>
              </div>
            </div>
          </div>

          {receiptData.remark && (
            <div className="p-1.5 bg-gray-50 rounded border border-gray-200 text-[11px] text-gray-600">
              <span className="font-bold text-gray-700">Note: </span>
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
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handlePrint}
            className="flex items-center gap-1.5 cursor-pointer bg-[var(--primary-color)]"
          >
            <FiPrinter size={13} />
            <span>Print Voucher</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default CollectionReceiptModal;

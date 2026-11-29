import React, { useRef, useEffect } from "react";
import { FaPrint } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import type { WorkOrderItem } from "@/types/work-order.types";
import { useBusinessProfileQuery } from "@/hooks/useBusinessProfile";
import { formatMoney } from "@/utils/formatters";
import moment from "moment";

export interface WorkOrderInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  workOrder: WorkOrderItem | null;
  autoPrint?: boolean;
}

export const WorkOrderInvoiceModal: React.FC<WorkOrderInvoiceModalProps> = ({
  isOpen,
  onClose,
  workOrder,
  autoPrint = false,
}) => {
  const { t } = useTranslation();
  const printRef = useRef<HTMLDivElement>(null);
  const { data: businessProfile } = useBusinessProfileQuery();

  const handlePrint = () => {
    const invoiceElement = printRef.current;
    if (!invoiceElement) {
      window.print();
      return;
    }

    const printWindow = window.open("", "_blank", "width=880,height=960");
    if (!printWindow) {
      window.print();
      return;
    }

    const refNo = workOrder ? (workOrder.localId ?? (workOrder as any).local_id ?? workOrder.id ?? "1") : "";
    const doc = printWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Work Order #${refNo}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 10mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              margin: 0;
              padding: 12px;
              color: #000;
              background: #fff;
            }
            * {
              box-sizing: border-box;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            th, td {
              border: 1px solid #cbd5e1;
              padding: 6px 8px;
              font-size: 11px;
            }
            th {
              background-color: #f1f5f9;
              color: #000;
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          ${invoiceElement.innerHTML}
        </body>
      </html>
    `);
    doc.close();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
    printWindow.onafterprint = () => {
      printWindow.close();
    };
    if (autoPrint) onClose();
  };

  useEffect(() => {
    if (isOpen && autoPrint && workOrder) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint, workOrder]);

  if (!isOpen || !workOrder) return null;

  const businessName =
    businessProfile?.businessName ||
    businessProfile?.name ||
    "Cash Boi Business";
  const businessAddress = businessProfile?.address || "";
  const businessPhone = businessProfile?.phone || "";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-[var(--ui-text)]">
            {t("Work Order Preview")}
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--primary-color-light)] text-[var(--primary-color)]">
            #{workOrder.localId ?? (workOrder as any).local_id ?? workOrder.id ?? "1"}
          </span>
        </div>
      }
      footerButtons={
        <div className="flex items-center gap-2 justify-end w-full">
          <Button
            type="button"
            variant="outline"
            label={t("Close")}
            onClick={onClose}
          />
          <Button
            type="button"
            label={t("Print / PDF")}
            color="var(--primary-color)"
            hoverColor="var(--primary-color-hover)"
            icon={<FaPrint className="text-white text-xs" />}
            onClick={handlePrint}
          />
        </div>
      }
      size="3xl"
    >
      <div ref={printRef} className="space-y-3.5 text-[var(--ui-text)]">
        {/* Printable Work Order Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-3 pb-3 border-b border-[var(--ui-border)]">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--primary-color)]">
              {businessName}
            </h1>
            {businessAddress && (
              <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                {businessAddress}
              </p>
            )}
            {businessPhone && (
              <p className="text-[11px] text-[var(--ui-text-muted)]">
                {t("Phone")}: {businessPhone}
              </p>
            )}
          </div>
          <div className="sm:text-right">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-[var(--primary-color-light)] text-[var(--primary-color)] rounded-md">
              {t("WORK ORDER")}
            </span>
            <p className="text-xs font-semibold text-[var(--ui-text)] mt-1">
              {t("WO Ref")}: #{workOrder.localId ?? (workOrder as any).local_id ?? workOrder.id ?? "1"}
            </p>
            <p className="text-[11px] text-[var(--ui-text-muted)]">
              {t("Order Date")}:{" "}
              {workOrder.orderDate
                ? moment(workOrder.orderDate).format("DD MMM, YYYY")
                : moment().format("DD MMM, YYYY")}
            </p>
            {workOrder.deliveryDate && (
              <p className="text-[11px] font-semibold text-[var(--ui-info)] mt-0.5">
                {t("Delivery Deadline")}:{" "}
                {moment(workOrder.deliveryDate).format("DD MMM, YYYY")}
              </p>
            )}
          </div>
        </div>

        {/* Supplier Information Box */}
        <div className="p-2.5 rounded-lg bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-[var(--ui-text-muted)] mb-0.5">
            {t("Issued To (Supplier)")}
          </h3>
          <p className="font-semibold text-xs text-[var(--ui-text)]">
            {workOrder.supplierName || "—"}
          </p>
          {workOrder.supplierPhone && (
            <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
              {t("Phone")}: {workOrder.supplierPhone}
            </p>
          )}
          {workOrder.supplierAddress && (
            <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
              {t("Address")}: {workOrder.supplierAddress}
            </p>
          )}
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto border border-[var(--ui-border)] rounded-lg">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-[var(--primary-color-dark)] text-[var(--ui-surface)] uppercase">
              <tr>
                <th className="py-1.5 px-2.5 w-10 text-center">#</th>
                <th className="py-1.5 px-2.5">{t("Material / Item & Code")}</th>
                <th className="py-1.5 px-2.5 text-center w-16">{t("Unit")}</th>
                <th className="py-1.5 px-2.5 text-right w-20">{t("Qty")}</th>
                <th className="py-1.5 px-2.5 text-right w-24">{t("Unit Price")}</th>
                <th className="py-1.5 px-2.5 text-right w-28">{t("Total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-border)]">
              {workOrder.workOrderDetails.map((item, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-[var(--ui-surface-subtle)] transition-colors"
                >
                  <td className="py-1.5 px-2.5 text-center text-[var(--ui-text-muted)]">
                    {idx + 1}
                  </td>
                  <td className="py-1.5 px-2.5">
                    <div className="font-medium text-[var(--ui-text)]">
                      {item.productName}
                    </div>
                    {item.productCode && (
                      <div className="text-[10px] text-[var(--ui-text-muted)] font-mono">
                        {item.productCode}
                      </div>
                    )}
                  </td>
                  <td className="py-1.5 px-2.5 text-center text-[var(--ui-text-muted)]">
                    {item.unit || "Kg"}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-medium text-[var(--ui-text)]">
                    {item.quantity}
                  </td>
                  <td className="py-1.5 px-2.5 text-right text-[var(--ui-text)]">
                    ৳ {formatMoney(item.unitPrice)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-semibold text-[var(--ui-text)]">
                    ৳ {formatMoney(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Calculation Summary & Supply Terms */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-3 pt-1">
          <div className="w-full sm:w-3/5 space-y-2">
            {workOrder.termsAndConditions && (
              <div className="p-2.5 bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] rounded-lg text-[11px] space-y-1">
                <span className="font-bold text-[var(--ui-text)] block uppercase tracking-wider text-[10px]">
                  {t("Supply Terms & Conditions")}:
                </span>
                <p className="whitespace-pre-line text-[var(--ui-text-muted)] leading-relaxed">
                  {workOrder.termsAndConditions}
                </p>
              </div>
            )}
          </div>

          <div className="w-full sm:w-2/5 border border-[var(--ui-border)] rounded-lg divide-y divide-[var(--ui-border)] text-xs bg-[var(--ui-surface)]">
            <div className="flex justify-between px-3 py-1.5 text-[var(--ui-text-muted)] text-[11px]">
              <span>{t("Subtotal")}:</span>
              <span className="font-medium text-[var(--ui-text)]">
                ৳ {formatMoney(workOrder.subtotal)}
              </span>
            </div>
            {Number(workOrder.vat || 0) > 0 && (
              <div className="flex justify-between px-3 py-1.5 text-[var(--ui-text-muted)] text-[11px]">
                <span>{t("VAT")}:</span>
                <span className="font-medium text-[var(--ui-text)]">
                  +৳ {formatMoney(workOrder.vat)}
                </span>
              </div>
            )}
            {Number(workOrder.deliveryCharge || 0) > 0 && (
              <div className="flex justify-between px-3 py-1.5 text-[var(--ui-text-muted)] text-[11px]">
                <span>{t("Delivery Charge")}:</span>
                <span className="font-medium text-[var(--ui-text)]">
                  +৳ {formatMoney(workOrder.deliveryCharge)}
                </span>
              </div>
            )}
            {Number(workOrder.discount || 0) > 0 && (
              <div className="flex justify-between px-3 py-1.5 text-[var(--ui-success)] text-[11px] font-medium">
                <span>{t("Discount")}:</span>
                <span>-৳ {formatMoney(workOrder.discount)}</span>
              </div>
            )}
            <div className="flex justify-between px-3 py-2 bg-[var(--primary-color-light)] text-[var(--primary-color)] font-bold text-xs rounded-b-lg">
              <span>{t("Total Amount")}:</span>
              <span>৳ {formatMoney(workOrder.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Authorization Signatures */}
        <div className="pt-6 flex justify-between items-end text-[11px] text-[var(--ui-text-muted)]">
          <div className="text-center w-36 border-t border-[var(--ui-border-strong)] pt-1">
            <p className="font-medium text-[var(--ui-text)]">
              {t("Supplier Acceptance")}
            </p>
          </div>
          <div className="text-center w-40 border-t border-[var(--ui-border-strong)] pt-1">
            <p className="font-bold text-[var(--ui-text)]">
              {workOrder.signatureName || t("Procurement Manager")}
            </p>
            <p className="text-[var(--ui-text-muted)] text-[10px]">
              {workOrder.signatureDesignation || t("Head of Purchase")}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default WorkOrderInvoiceModal;

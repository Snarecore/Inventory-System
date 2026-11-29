import { useRef, useCallback, useEffect } from "react";

export interface UseTradeInvoicePrintOptions {
  title: string;
  isOpen: boolean;
  autoPrint?: boolean;
  hasData?: boolean;
  onClose?: () => void;
}

export const DEFAULT_TRADE_PRINT_CSS = `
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
`;

/**
 * Shared hook for trade invoice / voucher popup printing with automatic timer cleanup.
 */
export const useTradeInvoicePrint = ({
  title,
  isOpen,
  autoPrint = false,
  hasData = true,
  onClose,
}: UseTradeInvoicePrintOptions) => {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useCallback(() => {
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

    const doc = printWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title}</title>
          <style>
            ${DEFAULT_TRADE_PRINT_CSS}
          </style>
        </head>
        <body>
          ${invoiceElement.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    const triggerTimer = setTimeout(() => {
      try {
        printWindow.focus();
        printWindow.print();
      } catch (err) {
        console.error("Print trigger failed:", err);
      }
    }, 250);

    printWindow.onafterprint = () => {
      clearTimeout(triggerTimer);
      printWindow.close();
      if (autoPrint && onClose) {
        onClose();
      }
    };
  }, [title, autoPrint, onClose]);

  useEffect(() => {
    if (isOpen && autoPrint && hasData) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint, hasData, handlePrint]);

  return { printRef, handlePrint };
};

export default useTradeInvoicePrint;

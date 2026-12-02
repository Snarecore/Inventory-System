import React from "react";
import SettlementModal from "@/components/settlement/SettlementModal";
import type { SupplierDueItem, PaymentReceiptData } from "@/types/payment.types";

export interface AddPaymentModalProps {
  isOpen: boolean;
  supplier: SupplierDueItem | null;
  onClose: () => void;
  onSuccess?: (receiptData: PaymentReceiptData) => void;
}

export const AddPaymentModal: React.FC<AddPaymentModalProps> = ({ supplier, ...rest }) => (
  <SettlementModal partyType="supplier" party={supplier} {...rest} />
);

export default AddPaymentModal;

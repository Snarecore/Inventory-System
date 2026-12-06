import React from "react";
import SettlementModal from "@/components/settlement/SettlementModal";
import type { CollectionReceiptData } from "./CollectionReceiptModal";
import type { CustomerDueItem } from "@/types/collection.types";

export interface AddCollectionModalProps {
  isOpen: boolean;
  customer: CustomerDueItem | null;
  onClose: () => void;
  onSuccess?: (receiptData: CollectionReceiptData) => void;
}

export const AddCollectionModal: React.FC<AddCollectionModalProps> = ({ customer, ...rest }) => (
  <SettlementModal partyType="customer" party={customer} {...rest} />
);

export default AddCollectionModal;

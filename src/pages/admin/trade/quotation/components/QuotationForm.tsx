import React from "react";
import type { QuotationItem } from "@/types/quotation.types";
import TradeDocumentForm from "@/components/trade/TradeDocumentForm";

export interface QuotationFormProps {
  initialData?: QuotationItem | null;
  onSuccess?: () => void;
}

export const QuotationForm: React.FC<QuotationFormProps> = (props) => (
  <TradeDocumentForm docType="quotation" {...props} />
);

export default QuotationForm;

import React from "react";
import type { WorkOrderItem } from "@/types/work-order.types";
import TradeDocumentForm from "@/components/trade/TradeDocumentForm";

export interface WorkOrderFormProps {
  initialData?: WorkOrderItem | null;
  onSuccess?: () => void;
}

export const WorkOrderForm: React.FC<WorkOrderFormProps> = (props) => (
  <TradeDocumentForm docType="workOrder" {...props} />
);

export default WorkOrderForm;

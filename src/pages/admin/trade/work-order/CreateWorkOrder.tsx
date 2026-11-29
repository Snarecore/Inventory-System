import React from "react";
import { useParams, useLocation } from "react-router-dom";
import WorkOrderForm from "./components/WorkOrderForm";
import { useWorkOrderListQuery } from "@/hooks/useWorkOrderQueries";
import type { WorkOrderItem } from "@/types/work-order.types";

export const CreateWorkOrder: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const location = useLocation();
  const { data: workOrderList = [], isLoading } = useWorkOrderListQuery();

  // Look for work order to edit: either from location state or from workOrderList
  const stateWorkOrder = (location.state as any)?.workOrder as
    | WorkOrderItem
    | undefined;
  const initialWorkOrder =
    stateWorkOrder ||
    (id ? workOrderList.find((w) => String(w.id) === String(id)) : null);

  if (id && isLoading && !initialWorkOrder) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-[var(--primary-color)] border-t-transparent" />
      </div>
    );
  }

  return <WorkOrderForm initialData={initialWorkOrder} />;
};

export default CreateWorkOrder;

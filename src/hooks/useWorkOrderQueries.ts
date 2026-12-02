import { workOrderListQueryKey } from "@/config/query-key";
import {
  fetchWorkOrderList,
  saveWorkOrder,
  updateWorkOrder,
  deleteWorkOrder,
} from "@/services/work-order-service";
import type {
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  WorkOrderApiResponse,
} from "@/types/work-order.types";
import { createTradeDocumentHooks } from "@/hooks/useTradeDocumentQueries";

const workOrderHooks = createTradeDocumentHooks<
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  WorkOrderApiResponse
>({
  queryKey: workOrderListQueryKey,
  service: {
    fetchList: fetchWorkOrderList,
    save: saveWorkOrder,
    update: updateWorkOrder,
    remove: deleteWorkOrder,
  },
  title: "Work Order",
  label: "work order",
});

export const useWorkOrderListQuery = workOrderHooks.useListQuery;
export const useSaveWorkOrderMutation = workOrderHooks.useSaveMutation;
export const useUpdateWorkOrderMutation = workOrderHooks.useUpdateMutation;
export const useDeleteWorkOrderMutation = workOrderHooks.useDeleteMutation;

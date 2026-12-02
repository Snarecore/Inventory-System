import apiConfig from "@/config/api.json";
import { createTradeDocumentService } from "@/services/trade-document-service";
import type {
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  WorkOrderApiResponse,
} from "@/types/work-order.types";

const workOrderService = createTradeDocumentService<
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  WorkOrderApiResponse
>({
  urls: {
    view: apiConfig.workOrder.viewWorkOrderUrl,
    save: apiConfig.workOrder.saveWorkOrderUrl,
    update: apiConfig.workOrder.updateWorkOrderUrl,
    delete: apiConfig.workOrder.deleteWorkOrderUrl,
  },
  listKey: "workOrderList",
  label: "work order",
  pluralLabel: "work orders",
});

export const fetchWorkOrderList = workOrderService.fetchList;
export const saveWorkOrder = workOrderService.save;
export const updateWorkOrder = workOrderService.update;
export const deleteWorkOrder = workOrderService.remove;

import apiConfig from "@/config/api.json";
import { postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";
import type {
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  DeleteWorkOrderPayload,
  WorkOrderApiResponse,
} from "@/types/work-order.types";

export const fetchWorkOrderList = async (): Promise<WorkOrderItem[]> => {
  const res: any = await postData({
    url: apiConfig.workOrder.viewWorkOrderUrl,
    body: { accessUser: buildAccessUser() },
  });

  const list = res?.workOrderList || res?.data || (Array.isArray(res) ? res : []);
  return Array.isArray(list) ? list : [];
};

export const saveWorkOrder = async (
  payload: Omit<SaveWorkOrderPayload, "accessUser">
): Promise<WorkOrderApiResponse> => {
  return postData({
    url: apiConfig.workOrder.saveWorkOrderUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
};

export const updateWorkOrder = async (
  payload: Omit<UpdateWorkOrderPayload, "accessUser">
): Promise<WorkOrderApiResponse> => {
  return postData({
    url: apiConfig.workOrder.updateWorkOrderUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
};

export const deleteWorkOrder = async (id: number): Promise<WorkOrderApiResponse> => {
  return postData({
    url: apiConfig.workOrder.deleteWorkOrderUrl,
    body: {
      accessUser: buildAccessUser(),
      id,
    },
  });
};

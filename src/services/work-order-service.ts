import apiConfig from "@/config/api.json";
import { assertApiSuccess, postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";
import type {
  WorkOrderItem,
  SaveWorkOrderPayload,
  UpdateWorkOrderPayload,
  WorkOrderApiResponse,
} from "@/types/work-order.types";

export const fetchWorkOrderList = async (): Promise<WorkOrderItem[]> => {
  const response = await postData<WorkOrderApiResponse | WorkOrderItem[]>({
    url: apiConfig.workOrder.viewWorkOrderUrl,
    body: { accessUser: buildAccessUser() },
  });

  const res = Array.isArray(response)
    ? response
    : assertApiSuccess<WorkOrderApiResponse>(
        response,
        "Failed to fetch work orders"
      );
  const list = Array.isArray(res)
    ? res
    : res.workOrderList || res.data || [];
  return Array.isArray(list) ? list : [];
};

export const saveWorkOrder = async (
  payload: Omit<SaveWorkOrderPayload, "accessUser">
): Promise<WorkOrderApiResponse> => {
  const response = await postData<WorkOrderApiResponse>({
    url: apiConfig.workOrder.saveWorkOrderUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
  return assertApiSuccess<WorkOrderApiResponse>(
    response,
    "Failed to save work order"
  );
};

export const updateWorkOrder = async (
  payload: Omit<UpdateWorkOrderPayload, "accessUser">
): Promise<WorkOrderApiResponse> => {
  const response = await postData<WorkOrderApiResponse>({
    url: apiConfig.workOrder.updateWorkOrderUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
  return assertApiSuccess<WorkOrderApiResponse>(
    response,
    "Failed to update work order"
  );
};

export const deleteWorkOrder = async (id: number): Promise<WorkOrderApiResponse> => {
  const response = await postData<WorkOrderApiResponse>({
    url: apiConfig.workOrder.deleteWorkOrderUrl,
    body: {
      accessUser: buildAccessUser(),
      id,
    },
  });
  return assertApiSuccess<WorkOrderApiResponse>(
    response,
    "Failed to delete work order"
  );
};

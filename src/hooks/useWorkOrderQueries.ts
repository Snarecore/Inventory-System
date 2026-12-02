import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
} from "@/types/work-order.types";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";

export const useWorkOrderListQuery = () => {
  return useQuery<WorkOrderItem[]>({
    queryKey: [workOrderListQueryKey],
    queryFn: fetchWorkOrderList,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });
};

export const useSaveWorkOrderMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<SaveWorkOrderPayload, "accessUser">) => saveWorkOrder(payload),
    onSuccess: (res) => {
      showSuccessToast(res?.msg || "Work Order saved successfully!");
      queryClient.invalidateQueries({ queryKey: [workOrderListQueryKey] });
    },
    onError: (err: Error) => {
      showErrorToast(err?.message || "Failed to save work order");
    },
  });
};

export const useUpdateWorkOrderMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<UpdateWorkOrderPayload, "accessUser">) => updateWorkOrder(payload),
    onSuccess: (res) => {
      showSuccessToast(res?.msg || "Work Order updated successfully!");
      queryClient.invalidateQueries({ queryKey: [workOrderListQueryKey] });
    },
    onError: (err: Error) => {
      showErrorToast(err?.message || "Failed to update work order");
    },
  });
};

export const useDeleteWorkOrderMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteWorkOrder(id),
    onSuccess: (res) => {
      showSuccessToast(res?.msg || "Work Order deleted successfully!");
      queryClient.invalidateQueries({ queryKey: [workOrderListQueryKey] });
    },
    onError: (err: Error) => {
      showErrorToast(err?.message || "Failed to delete work order");
    },
  });
};

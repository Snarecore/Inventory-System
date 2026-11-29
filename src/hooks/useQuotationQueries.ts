import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { quotationListQueryKey } from "@/config/query-key";
import {
  fetchQuotationList,
  saveQuotation,
  updateQuotation,
  deleteQuotation,
} from "@/services/quotation-service";
import type {
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
} from "@/types/quotation.types";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";

export const useQuotationListQuery = () => {
  return useQuery<QuotationItem[]>({
    queryKey: [quotationListQueryKey],
    queryFn: fetchQuotationList,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });
};

export const useSaveQuotationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<SaveQuotationPayload, "accessUser">) => saveQuotation(payload),
    onSuccess: (res: any) => {
      if (res?.error) {
        showErrorToast(res?.msg || "Failed to save quotation");
      } else {
        showSuccessToast(res?.msg || "Quotation saved successfully!");
        queryClient.invalidateQueries({ queryKey: [quotationListQueryKey] });
      }
    },
    onError: (err: any) => {
      showErrorToast(err?.message || "Failed to save quotation");
    },
  });
};

export const useUpdateQuotationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<UpdateQuotationPayload, "accessUser">) => updateQuotation(payload),
    onSuccess: (res: any) => {
      if (res?.error) {
        showErrorToast(res?.msg || "Failed to update quotation");
      } else {
        showSuccessToast(res?.msg || "Quotation updated successfully!");
        queryClient.invalidateQueries({ queryKey: [quotationListQueryKey] });
      }
    },
    onError: (err: any) => {
      showErrorToast(err?.message || "Failed to update quotation");
    },
  });
};

export const useDeleteQuotationMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteQuotation(id),
    onSuccess: (res: any) => {
      if (res?.error) {
        showErrorToast(res?.msg || "Failed to delete quotation");
      } else {
        showSuccessToast(res?.msg || "Quotation deleted successfully!");
        queryClient.invalidateQueries({ queryKey: [quotationListQueryKey] });
      }
    },
    onError: (err: any) => {
      showErrorToast(err?.message || "Failed to delete quotation");
    },
  });
};

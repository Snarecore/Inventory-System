import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";

/**
 * Generic React Query hooks for simple trade documents (quotation, work order).
 */
interface TradeDocumentHooksConfig<TItem, TSave, TUpdate, TResponse> {
  queryKey: string;
  service: {
    fetchList: () => Promise<TItem[]>;
    save: (payload: Omit<TSave, "accessUser">) => Promise<TResponse>;
    update: (payload: Omit<TUpdate, "accessUser">) => Promise<TResponse>;
    remove: (id: number) => Promise<TResponse>;
  };
  /** Title-case label for success toasts, e.g. "Work Order". */
  title: string;
  /** Lower-case label for error toasts, e.g. "work order". */
  label: string;
}

export function createTradeDocumentHooks<
  TItem,
  TSave,
  TUpdate,
  TResponse extends { msg?: string }
>({ queryKey, service, title, label }: TradeDocumentHooksConfig<TItem, TSave, TUpdate, TResponse>) {
  const useListQuery = () =>
    useQuery<TItem[]>({
      queryKey: [queryKey],
      queryFn: service.fetchList,
      staleTime: 1000 * 60 * 2,
      refetchOnWindowFocus: false,
    });

  const useSaveMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (payload: Omit<TSave, "accessUser">) => service.save(payload),
      onSuccess: (res) => {
        showSuccessToast(res?.msg || `${title} saved successfully!`);
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      },
      onError: (err: Error) => {
        showErrorToast(err?.message || `Failed to save ${label}`);
      },
    });
  };

  const useUpdateMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (payload: Omit<TUpdate, "accessUser">) => service.update(payload),
      onSuccess: (res) => {
        showSuccessToast(res?.msg || `${title} updated successfully!`);
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      },
      onError: (err: Error) => {
        showErrorToast(err?.message || `Failed to update ${label}`);
      },
    });
  };

  const useDeleteMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: (id: number) => service.remove(id),
      onSuccess: (res) => {
        showSuccessToast(res?.msg || `${title} deleted successfully!`);
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      },
      onError: (err: Error) => {
        showErrorToast(err?.message || `Failed to delete ${label}`);
      },
    });
  };

  return { useListQuery, useSaveMutation, useUpdateMutation, useDeleteMutation };
}

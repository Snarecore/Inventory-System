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
  QuotationApiResponse,
} from "@/types/quotation.types";
import { createTradeDocumentHooks } from "@/hooks/useTradeDocumentQueries";

const quotationHooks = createTradeDocumentHooks<
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
  QuotationApiResponse
>({
  queryKey: quotationListQueryKey,
  service: {
    fetchList: fetchQuotationList,
    save: saveQuotation,
    update: updateQuotation,
    remove: deleteQuotation,
  },
  title: "Quotation",
  label: "quotation",
});

export const useQuotationListQuery = quotationHooks.useListQuery;
export const useSaveQuotationMutation = quotationHooks.useSaveMutation;
export const useUpdateQuotationMutation = quotationHooks.useUpdateMutation;
export const useDeleteQuotationMutation = quotationHooks.useDeleteMutation;

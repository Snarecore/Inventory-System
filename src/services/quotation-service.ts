import apiConfig from "@/config/api.json";
import { createTradeDocumentService } from "@/services/trade-document-service";
import type {
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
  QuotationApiResponse,
} from "@/types/quotation.types";

const quotationService = createTradeDocumentService<
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
  QuotationApiResponse
>({
  urls: {
    view: apiConfig.quotation.viewQuotationUrl,
    save: apiConfig.quotation.saveQuotationUrl,
    update: apiConfig.quotation.updateQuotationUrl,
    delete: apiConfig.quotation.deleteQuotationUrl,
  },
  listKey: "quotationList",
  label: "quotation",
  pluralLabel: "quotations",
});

export const fetchQuotationList = quotationService.fetchList;
export const saveQuotation = quotationService.save;
export const updateQuotation = quotationService.update;
export const deleteQuotation = quotationService.remove;

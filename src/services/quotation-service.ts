import apiConfig from "@/config/api.json";
import { postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";
import type {
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
  DeleteQuotationPayload,
  QuotationApiResponse,
} from "@/types/quotation.types";

export const fetchQuotationList = async (): Promise<QuotationItem[]> => {
  const res: any = await postData({
    url: apiConfig.quotation.viewQuotationUrl,
    body: { accessUser: buildAccessUser() },
  });

  const list = res?.quotationList || res?.data || (Array.isArray(res) ? res : []);
  return Array.isArray(list) ? list : [];
};

export const saveQuotation = async (
  payload: Omit<SaveQuotationPayload, "accessUser">
): Promise<QuotationApiResponse> => {
  return postData({
    url: apiConfig.quotation.saveQuotationUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
};

export const updateQuotation = async (
  payload: Omit<UpdateQuotationPayload, "accessUser">
): Promise<QuotationApiResponse> => {
  return postData({
    url: apiConfig.quotation.updateQuotationUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
};

export const deleteQuotation = async (id: number): Promise<QuotationApiResponse> => {
  return postData({
    url: apiConfig.quotation.deleteQuotationUrl,
    body: {
      accessUser: buildAccessUser(),
      id,
    },
  });
};

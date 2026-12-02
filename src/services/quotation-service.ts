import apiConfig from "@/config/api.json";
import { assertApiSuccess, postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";
import type {
  QuotationItem,
  SaveQuotationPayload,
  UpdateQuotationPayload,
  QuotationApiResponse,
} from "@/types/quotation.types";

export const fetchQuotationList = async (): Promise<QuotationItem[]> => {
  const response = await postData<QuotationApiResponse | QuotationItem[]>({
    url: apiConfig.quotation.viewQuotationUrl,
    body: { accessUser: buildAccessUser() },
  });

  const res = Array.isArray(response)
    ? response
    : assertApiSuccess<QuotationApiResponse>(
        response,
        "Failed to fetch quotations"
      );
  const list = Array.isArray(res) ? res : res.quotationList || res.data || [];
  return Array.isArray(list) ? list : [];
};

export const saveQuotation = async (
  payload: Omit<SaveQuotationPayload, "accessUser">
): Promise<QuotationApiResponse> => {
  const response = await postData<QuotationApiResponse>({
    url: apiConfig.quotation.saveQuotationUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
  return assertApiSuccess<QuotationApiResponse>(
    response,
    "Failed to save quotation"
  );
};

export const updateQuotation = async (
  payload: Omit<UpdateQuotationPayload, "accessUser">
): Promise<QuotationApiResponse> => {
  const response = await postData<QuotationApiResponse>({
    url: apiConfig.quotation.updateQuotationUrl,
    body: {
      ...payload,
      accessUser: buildAccessUser(),
    },
  });
  return assertApiSuccess<QuotationApiResponse>(
    response,
    "Failed to update quotation"
  );
};

export const deleteQuotation = async (id: number): Promise<QuotationApiResponse> => {
  const response = await postData<QuotationApiResponse>({
    url: apiConfig.quotation.deleteQuotationUrl,
    body: {
      accessUser: buildAccessUser(),
      id,
    },
  });
  return assertApiSuccess<QuotationApiResponse>(
    response,
    "Failed to delete quotation"
  );
};

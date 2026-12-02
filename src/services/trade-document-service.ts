import { assertApiSuccess, postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";

/**
 * Generic CRUD service for simple trade documents (quotation, work order)
 * that share the same request/response shape and differ only by URL,
 * list field name and error-message label.
 */
export interface TradeDocumentServiceConfig {
  urls: { view: string; save: string; update: string; delete: string };
  /** Field holding the list in the view response, e.g. "quotationList". */
  listKey: string;
  /** Lower-case label used in fallback error messages, e.g. "quotation". */
  label: string;
  /** Plural label used in the list error message, e.g. "quotations". */
  pluralLabel: string;
}

export function createTradeDocumentService<
  TItem,
  TSave extends { accessUser?: unknown },
  TUpdate extends { accessUser?: unknown },
  TResponse extends { data?: unknown }
>({ urls, listKey, label, pluralLabel }: TradeDocumentServiceConfig) {
  const fetchList = async (): Promise<TItem[]> => {
    const response = await postData<TResponse | TItem[]>({
      url: urls.view,
      body: { accessUser: buildAccessUser() },
    });

    const res = Array.isArray(response)
      ? response
      : assertApiSuccess<TResponse>(response, `Failed to fetch ${pluralLabel}`);
    const list = Array.isArray(res)
      ? res
      : (res as Record<string, unknown>)[listKey] || res.data || [];
    return Array.isArray(list) ? (list as TItem[]) : [];
  };

  const save = async (payload: Omit<TSave, "accessUser">): Promise<TResponse> => {
    const response = await postData<TResponse>({
      url: urls.save,
      body: {
        ...payload,
        accessUser: buildAccessUser(),
      },
    });
    return assertApiSuccess<TResponse>(response, `Failed to save ${label}`);
  };

  const update = async (payload: Omit<TUpdate, "accessUser">): Promise<TResponse> => {
    const response = await postData<TResponse>({
      url: urls.update,
      body: {
        ...payload,
        accessUser: buildAccessUser(),
      },
    });
    return assertApiSuccess<TResponse>(response, `Failed to update ${label}`);
  };

  const remove = async (id: number): Promise<TResponse> => {
    const response = await postData<TResponse>({
      url: urls.delete,
      body: {
        accessUser: buildAccessUser(),
        id,
      },
    });
    return assertApiSuccess<TResponse>(response, `Failed to delete ${label}`);
  };

  return { fetchList, save, update, remove };
}

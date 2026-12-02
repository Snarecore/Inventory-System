import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { collectionReportQueryKey } from "@/config/query-key";
import { pickArray } from "@/utils/api-response-utils";
import { toApiDate } from "@/utils/date-utils";
import { buildAccessUser } from "@/utils/access-user";
import { getUserInfo } from "@/utils/auth-storage";
import { fetchCollectionReportResponse } from "@/services/trade-finance-query-service";
import type { CollectionReportItem } from "@/types/collection.types";

export interface CollectionReportFilterParams {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

export const normalizeCollectionReport = (raw: any): CollectionReportItem[] => {
  if (!raw) return [];

  const list: any[] = pickArray(raw, ["data", "reportData", "collectionList"]);

  return list.map((item: any) => {
    const rawDetails = Array.isArray(item.details)
      ? item.details
      : Array.isArray(item.collectionDetails)
      ? item.collectionDetails
      : [];

    const details = rawDetails.map((d: any) => ({
      invoiceNo: d.invoiceNo || "-",
      paidAmount: Number(d.paidAmount ?? 0),
      dueAmount: Number(d.dueAmount ?? 0),
    }));

    const collectionNo = item.collectionNo || item.id || "";

    return {
      ...item,
      id: item.id || collectionNo,
      collectionNo,
      customerId: item.customerId ?? "",
      customerName: item.customerName || "Customer",
      customerPhone: item.customerPhone || "",
      collectionDate: item.collectionDate || item.date || "",
      addedDate: item.addedDate || item.createdAt || "",
      totalAmount: Number(item.totalAmount ?? item.amount ?? 0),
      totalDiscount: Number(item.totalDiscount ?? item.discount ?? 0),
      paymentMode: item.paymentMode || "Cash",
      remark: item.remark || item.notes || "",
      details,
      collectionDetails: details,
    };
  });
};

/**
 * Fetcher for collection report
 */
export const fetchCollectionReport = async (
  filters?: CollectionReportFilterParams
): Promise<CollectionReportItem[]> => {
  const userInfo = getUserInfo();
  const accessPhone = userInfo?.phone || userInfo?.phoneNumber || "";

  const payload: any = {
    accessUser: buildAccessUser(),
    accessPhone,
  };

  if (filters?.startDate) {
    payload.startDate = toApiDate(filters.startDate);
  }
  if (filters?.endDate) {
    payload.endDate = toApiDate(filters.endDate);
  }

  try {
    const res: any = await fetchCollectionReportResponse(payload);

    return normalizeCollectionReport(res);
  } catch (err) {
    console.error("Failed to fetch collection report:", err);
    return [];
  }
};

/**
 * TanStack Query hook for customer collection report & audit history
 */
export const useCollectionReportQuery = (
  filters?: CollectionReportFilterParams,
  options?: Omit<UseQueryOptions<CollectionReportItem[]>, "queryKey" | "queryFn">
) => {
  return useQuery({
    queryKey: [collectionReportQueryKey, filters?.startDate, filters?.endDate],
    queryFn: () => fetchCollectionReport(filters),
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    ...options,
  });
};

export default useCollectionReportQuery;

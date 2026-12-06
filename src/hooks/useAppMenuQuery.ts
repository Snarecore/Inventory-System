import { useQuery } from "@tanstack/react-query";
import { GLOBAL_STALE_TIME } from "@/api/query-client";
import { appMenuQueryKey } from "@/config/query-key";
import { fetchAppMenu } from "@/services/app-menu-service";
import { getUserInfo } from "@/utils/auth-storage";
import { useUserProfileQuery } from "@/hooks/useUserProfile";
import type { AppMenuAccountType } from "@/types";

function getAccountType(value?: string | null): Exclude<AppMenuAccountType, "ALL"> | null {
  const accountType = value?.trim().toUpperCase();
  return accountType === "PERSONAL" || accountType === "BUSINESS"
    ? accountType
    : null;
}

export function useAppMenuQuery() {
  const userInfo = getUserInfo();
  const userProfileQuery = useUserProfileQuery();
  const accountType =
    getAccountType(userInfo?.accountType) ??
    getAccountType(userProfileQuery.data?.accountType);
  const userId = userInfo?.userId ?? userProfileQuery.data?.userId ?? undefined;

  return useQuery({
    queryKey: [appMenuQueryKey, accountType ?? "missing", userId ?? null],
    queryFn: () => {
      if (!accountType) {
        throw userProfileQuery.error ??
          new Error("Your account type is missing from the user profile.");
      }
      return fetchAppMenu(accountType, userId);
    },
    enabled: Boolean(accountType) || !userProfileQuery.isPending,
    retry: false,
    staleTime: GLOBAL_STALE_TIME,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
}

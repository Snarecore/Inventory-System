import apiConfig from "@/config/api.json";
import { getData } from "./api-service";
import { getStoredToken } from "@/utils/auth-storage";
import type { AppMenuAccountType, AppMenuItem } from "@/types";

function isEnabled(value: boolean | string | number | null | undefined): boolean {
  return value === true || value === 1 ||
    (typeof value === "string" && ["true", "1"].includes(value.trim().toLowerCase()));
}

function isMenuForAccountType(
  item: AppMenuItem,
  accountType: AppMenuAccountType
): boolean {
  const menuAccountType = item.accountType;
  if (!menuAccountType) return true;

  if (Array.isArray(menuAccountType)) {
    const types = menuAccountType.map((type) => type.trim().toUpperCase());
    return accountType === "ALL" || types.includes(accountType) || types.includes("ALL");
  }

  if (typeof menuAccountType === "object") {
    const enabledTypes = Object.entries(menuAccountType)
      .filter(([, enabled]) => isEnabled(enabled))
      .map(([type]) => type.toUpperCase());
    return accountType === "ALL"
      ? enabledTypes.length > 0
      : enabledTypes.includes(accountType) || enabledTypes.includes("ALL");
  }

  const types = menuAccountType
    .split(/[,\s|]+/)
    .map((type) => type.trim().toUpperCase())
    .filter(Boolean);
  return accountType === "ALL" || types.includes(accountType) || types.includes("ALL");
}

function getMenuItems(response: unknown): AppMenuItem[] {
  if (!response || typeof response !== "object") {
    throw new Error("Invalid app menu response");
  }

  const result = response as {
    error?: boolean;
    status?: string;
    msg?: string;
    message?: string;
    menus?: unknown;
    data?: unknown;
  };
  if (result.error || result.status?.toLowerCase() === "error") {
    throw new Error(result.msg || result.message || "Failed to load app menu");
  }

  const data = result.data;
  const dataMenus =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as { menus?: unknown }).menus
      : data;
  const rawMenus = result.menus ?? dataMenus;

  if (!Array.isArray(rawMenus)) {
    throw new Error("App menu response does not contain a menus list");
  }

  return rawMenus.map((item, index) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as { menuNameEn?: unknown }).menuNameEn !== "string"
    ) {
      throw new Error(`Invalid app menu item at index ${index}`);
    }

    return item as AppMenuItem;
  });
}

export async function fetchAppMenu(
  accountType: AppMenuAccountType,
  userId?: string | number | null
): Promise<AppMenuItem[]> {
  const params = new URLSearchParams({ accountType });
  if (userId !== undefined && userId !== null && String(userId).trim()) {
    params.set("userId", String(userId));
  }

  const response = await getData<unknown>({
    url: `${apiConfig.appMenu.getAppMenuUrl}?${params.toString()}`,
    token: getStoredToken(),
  });

  return getMenuItems(response).filter((item) =>
    isMenuForAccountType(item, accountType)
  );
}

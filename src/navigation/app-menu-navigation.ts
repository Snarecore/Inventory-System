import type { AppMenuItem } from "@/types";
import type {
  NavigationMenuItem,
  NavigationSection,
  NavigationSubItem,
} from "./sidebar";

function normalizeMenuName(value?: string | null): string {
  const normalized = (value ?? "")
    .toLowerCase()
    .replace(/(screen|page|activity|component)$/i, "")
    .replace(/[^a-z0-9]/g, "");

  const aliases: Record<string, string> = {
    dailyexpense: "expense",
    collection: "customercollection",
    payment: "supplierpayment",
    sms: "sendsms",
  };
  if (aliases[normalized]) return aliases[normalized];
  if (normalized.endsWith("ies")) return `${normalized.slice(0, -3)}y`;
  if (
    normalized.endsWith("s") &&
    !normalized.endsWith("ss") &&
    !normalized.endsWith("sms")
  ) {
    return normalized.slice(0, -1);
  }
  return normalized;
}

function isMenuActive(item: AppMenuItem): boolean {
  return !item.status || item.status.trim().toUpperCase() === "ACTIVE";
}

function getApiMenuLabels(item: AppMenuItem) {
  return {
    apiNameEn: item.menuNameEn,
    apiNameBn: item.menuNameBn,
  };
}

function findApiMenuByNames(
  apiItems: AppMenuItem[],
  names: string[]
): AppMenuItem | undefined {
  const normalizedNames = new Set(names.map(normalizeMenuName));
  return apiItems.find((apiItem) =>
    [apiItem.menuNameEn, apiItem.activityName]
      .map(normalizeMenuName)
      .some((name) => normalizedNames.has(name))
  );
}

const reportDependencies: Record<string, string[]> = {
  "Sales Reports": ["Sale"],
  "Purchase Register": ["Purchase"],
  "Sales Return Report": ["Sale", "Sales Return"],
  "Purchase Return Report": ["Purchase", "Purchase Return"],
  "Customer Collection Report": ["Sale", "Collection"],
  "Supplier Payment Report": ["Purchase", "Payment"],
  "Inventory Reports": ["Product"],
  "Customer Reports": ["Customers"],
  "Supplier Reports": ["Suppliers"],
};

function mapDependentReports(
  item: NavigationMenuItem,
  apiItems: AppMenuItem[]
): NavigationMenuItem | null {
  const subItems = item.subItems
    .map((subItem): NavigationSubItem | null => {
      const dependencies = (reportDependencies[subItem.name] ?? [])
        .map((name) => findApiMenuByNames(apiItems, [name]))
        .filter((dependency): dependency is AppMenuItem => dependency !== undefined);
      if (dependencies.length === 0) return null;

      return {
        ...subItem,
        isLock: false,
      };
    })
    .filter((subItem): subItem is NavigationSubItem => subItem !== null)

  if (subItems.length === 0) return null;
  return {
    ...item,
    isLock: false,
    subItems,
  };
}

function takeApiMenuItem(
  item:
    | Pick<NavigationMenuItem, "name" | "title">
    | Pick<NavigationSubItem, "name" | "title">,
  availableApiItems: AppMenuItem[]
): AppMenuItem | undefined {
  const names = new Set(
    [item.name, item.title].map(normalizeMenuName).filter(Boolean)
  );
  const index = availableApiItems.findIndex((apiItem) => {
    return [apiItem.menuNameEn, apiItem.activityName]
      .map(normalizeMenuName)
      .some((name) => names.has(name));
  });
  return index < 0 ? undefined : availableApiItems.splice(index, 1)[0];
}

function mapSubItem(
  subItem: NavigationSubItem,
  availableApiItems: AppMenuItem[],
  parentAvailable: boolean
): NavigationSubItem | null {
  const apiItem = takeApiMenuItem(subItem, availableApiItems);
  if (!apiItem && !parentAvailable) return null;
  return {
    ...subItem,
    ...(apiItem ? getApiMenuLabels(apiItem) : {}),
    isLock: false,
  };
}

function mapMenuItem(
  item: NavigationMenuItem,
  availableApiItems: AppMenuItem[]
): NavigationMenuItem | null {
  const apiItem = takeApiMenuItem(item, availableApiItems);

  if (item.subItems.length > 0) {
    const subItems = item.subItems
      .map((subItem) =>
        mapSubItem(subItem, availableApiItems, apiItem !== undefined)
      )
      .filter((subItem): subItem is NavigationSubItem => subItem !== null);
    const resolvedSubItems = subItems;

    if (!apiItem && resolvedSubItems.length === 0) return null;
    return {
      ...item,
      ...(apiItem ? getApiMenuLabels(apiItem) : {}),
      isLock: false,
      subItems: resolvedSubItems,
    };
  }

  if (!apiItem) return null;
  return { ...item, ...getApiMenuLabels(apiItem), isLock: false };
}

export function mapAppMenuToNavigation(
  navigation: NavigationSection[],
  apiItems: AppMenuItem[]
): NavigationSection[] {
  const availableApiItems = apiItems.filter(isMenuActive);
  return navigation
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) =>
          item.name === "Reports"
            ? mapDependentReports(item, apiItems.filter(isMenuActive))
            : mapMenuItem(item, availableApiItems)
        )
        .filter((item): item is NavigationMenuItem => item !== null),
    }))
    .filter((section) => section.items.length > 0);
}

export function isRestrictedNavigationItem(item: { name: string; path: string }): boolean {
  const path = item.path.toLowerCase();
  const name = item.name.toLowerCase();
  return (
    path.includes("/branches") ||
    path.includes("/roles") ||
    path.includes("/users") ||
    name === "branch" ||
    name === "branches" ||
    name === "branch management" ||
    name === "administration" ||
    name === "roles" ||
    name === "role management" ||
    name === "roles & permissions"
  );
}

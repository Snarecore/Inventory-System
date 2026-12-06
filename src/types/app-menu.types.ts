export type AppMenuAccountType = "PERSONAL" | "BUSINESS" | "ALL";

export interface AppMenuItem {
  id: number | string;
  menuNameEn: string;
  menuNameBn?: string;
  menuIcone?: string | null;
  menuIcon?: string | null;
  activityName?: string | null;
  isMenuPaid?: boolean | string | number | null;
  isLock?: boolean | string | number | null;
  isPermissionOnly?: boolean | string | number | null;
  grantedToUser?: boolean | string | number | null;
  accountType?:
    | AppMenuAccountType
    | string
    | string[]
    | Record<string, boolean | string | number | null | undefined>
    | null;
  status?: string | null;
  sortOrder?: number | string | null;
}

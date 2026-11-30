import { useEffect, useState, useMemo } from "react";
import { RiArrowDropRightLine, RiArrowDropDownLine } from "react-icons/ri";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { menu } from "@/navigation/sidebar";
import { isUserAdmin } from "@/utils/branch-storage";
import { MotionDiv } from "@/utils/framer.motion";
import logoImg from "@/assets/logo.jpeg";

import { usePermission } from "@/hooks/usePermission";
import { useSubscription } from "@/hooks/useSubscription";
import { canAccessMenuItem } from "@/utils/permission-utils";
import { useTranslation } from "react-i18next";
import { FaBan } from "react-icons/fa";
import { FeatureUpgradeModal } from "@/components/common";

type SidebarProps = {
  sidebarClick: boolean;
  setSidebarClick: React.Dispatch<React.SetStateAction<boolean>>;
};

const Sidebar = ({ sidebarClick }: SidebarProps) => {
  const { t } = useTranslation();
  const location = useLocation();
  const pathname = location.pathname;
  const navigate = useNavigate();

  const [openSubMenu, setOpenSubMenu] = useState<number | null>(null);
  const { permissions, isAdmin } = usePermission();
  const { hasFeature } = useSubscription();

  const [lockedModal, setLockedModal] = useState<{
    isOpen: boolean;
    featureName: string;
    featureTitle?: string;
  }>({
    isOpen: false,
    featureName: "",
    featureTitle: "",
  });

  const handleLockedClick = (featureName: string, featureTitle?: string) => {
    setLockedModal({
      isOpen: true,
      featureName,
      featureTitle,
    });
  };

  // Strictly filter menu: Non-admin employees only see modules they have explicit permission for
  const filteredMenu = useMemo(() => {
    return menu
      .map((section) => {
        // Strict multi-tenant security: non-admins cannot manage employees, branches, or system administration
        if (!isAdmin && (section.sectionName === "Administration" || section.sectionName === "System")) {
          return null;
        }

        const items = section.items
          .map((item) => {
            // Strict multi-tenant security: non-admins cannot manage branches or system administration
            if (
              !isAdmin &&
              (item.path?.includes("/branches") ||
                item.name === "Branch Management" ||
                item.name === "Administration" ||
                item.name === "Roles & Permissions" ||
                item.path?.includes("/roles") ||
                item.path?.includes("/users"))
            ) {
              return null;
            }

            // Subscription entitlement check: if item is unpurchased in active package, mark as locked
            const isItemLocked = (item as any).requiredFeature ? !hasFeature((item as any).requiredFeature) : false;

            // Strict check: if user cannot access this module and it's not a subscription-locked feature, hide it
            if (!isItemLocked && !canAccessMenuItem(item, permissions, isAdmin)) {
              return null;
            }

            // Filter subItems to only allowed ones
            if (item.subItems && item.subItems.length > 0) {
              const sub = item.subItems
                .filter((s) => isItemLocked || canAccessMenuItem(s, permissions, isAdmin))
                .map((s) => {
                  const isSubLocked = isItemLocked || ((s as any).requiredFeature ? !hasFeature((s as any).requiredFeature) : false);
                  return {
                    ...s,
                    isLocked: isSubLocked,
                    requiredFeature: (s as any).requiredFeature || (item as any).requiredFeature,
                  };
                });
              if (sub.length === 0 && !isItemLocked) return null;
              return { ...item, subItems: sub, isLocked: isItemLocked };
            }

            return { ...item, isLocked: isItemLocked };
          })
          .filter(Boolean);

        if (items.length === 0) return null;
        return { ...section, items: items as any[] };
      })
      .filter(Boolean) as typeof menu;
  }, [isAdmin, permissions, hasFeature]);

  useEffect(() => {
    if (!sidebarClick) {
      filteredMenu.forEach((section) => {
        section.items.forEach((item) => {
          if (
            item.subItems?.some((sub) => sub.path === pathname) ||
            item.path === pathname
          ) {
            setOpenSubMenu(item.id);
          }
        });
      });
    } else {
      setOpenSubMenu(null);
    }
  }, [pathname, sidebarClick, filteredMenu]);

  const toggleSubMenu = (id: number) => {
    setOpenSubMenu((prev) => (prev === id ? null : id));
  };

  const isAnySubmenuActive = filteredMenu.some((section) =>
    section.items.some((menuItem) =>
      menuItem.subItems?.some((subItem) => subItem.path === pathname)
    )
  );

  const handleParentItemClick = (item: any) => {
    toggleSubMenu(item.id);
    const target =
      item.path ||
      (item.subItems && item.subItems.length > 0
        ? item.subItems[0].path
        : null);
    if (target && !item.isLocked) {
      const firstSub = item.subItems?.[0];
      if (!firstSub || !(firstSub as any).isLocked) {
        navigate(target);
      }
    }
  };

  return (
    <div
      className={`hidden lg:flex flex-col h-screen bg-white shadow-md transition-all ease-in duration-300 border-r border-gray-200 relative shrink-0 ${
        sidebarClick ? "w-20" : "w-52"
      }`}
    >
      <div className={`h-12 flex items-center border-b border-gray-200 shrink-0 ${sidebarClick ? "justify-center px-2" : "justify-start px-3.5"}`}>
        <Link to={"/admin"} className="flex items-center">
          {sidebarClick ? (
            <img
              src={logoImg}
              alt="Cash Boi"
              className="h-7 w-7 object-contain rounded-md"
            />
          ) : (
            <img
              src={logoImg}
              alt="Cash Boi"
              className="h-7 w-auto max-w-36 object-contain"
            />
          )}
        </Link>
      </div>

      <div className="flex-1 px-2 py-2 overflow-y-auto custom-scrollbar">
        {filteredMenu.map((section) => (
          <div key={section.sectionName} className={sidebarClick ? "mb-1" : "mb-2"}>
            {!sidebarClick && section.sectionName && (
              <p className="text-[11px] text-[#092c4c] font-bold px-2 mb-1">
                {t(section.sectionName)}
              </p>
            )}

            {section.items.map((item) => {
              const isParentActive = item.subItems?.some(
                (subItem: any) => subItem.path === pathname
              );
              const isItemActive =
                item.path === pathname ||
                (Boolean(item.path) && item.path !== "/admin" && pathname.startsWith(item.path + "/"));
              const isOpen = openSubMenu === item.id;

              const shouldShowActive =
                item.subItems && item.subItems.length > 0
                  ? isOpen || isParentActive
                  : isItemActive && !isAnySubmenuActive;

              const Icon = item.icon;

              return (
                <div key={item.id} className="mb-0.5">
                  {item.subItems && item.subItems.length > 0 && !(item as any).isLocked ? (
                    <div
                      onClick={() => handleParentItemClick(item)}
                      className={`w-full group py-1.5 flex items-center cursor-pointer rounded-md transition-all ${
                        sidebarClick
                          ? "justify-center px-0"
                          : "justify-between px-2.5"
                      } ${
                        shouldShowActive
                          ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                          : "hover:bg-gray-100"
                      }`}
                      aria-expanded={!sidebarClick && isOpen}
                      aria-disabled={sidebarClick}
                      title={sidebarClick ? t(item.name) : undefined}
                    >
                      <div className={`flex items-center gap-2 ${sidebarClick ? "justify-center" : ""}`}>
                        <span
                          className={`text-base transition-all ${
                            shouldShowActive
                              ? "text-[var(--color-primary)]"
                              : "text-[#5b6670] group-hover:text-[var(--color-primary)]"
                          }`}
                        >
                          <Icon title={t(item.name)} size={15} />
                        </span>
                        {!sidebarClick && (
                          <span
                            className={`text-xs font-semibold transition-all ${
                              shouldShowActive
                                ? "text-[var(--color-primary)]"
                                : "text-[#212b36] group-hover:text-[var(--color-primary)]"
                            }`}
                          >
                            {t(item.name)}
                          </span>
                        )}
                      </div>

                      {!sidebarClick && (
                        <span className="text-lg">
                          {isOpen ? (
                            <RiArrowDropDownLine className="text-[var(--color-primary)]" />
                          ) : (
                            <RiArrowDropRightLine className="text-[var(--color-primary)]" />
                          )}
                        </span>
                      )}
                    </div>
                  ) : (
                    (item as any).isLocked ? (
                      <div
                        onClick={() => handleLockedClick((item as any).requiredFeature || item.name, item.name)}
                        className={`w-full group py-1.5 flex items-center rounded-md transition-all cursor-not-allowed opacity-80 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 select-none ${
                          sidebarClick
                            ? "justify-center px-0"
                            : "justify-between px-2.5"
                        }`}
                        title={sidebarClick ? `${t(item.name)} (${t("Upgrade required")})` : undefined}
                      >
                        <div className={`flex items-center gap-2 ${sidebarClick ? "justify-center" : ""}`}>
                          <span className="text-base text-gray-400 group-hover:text-rose-500 transition-colors">
                            <Icon title={t(item.name)} size={15} />
                          </span>
                          {!sidebarClick && (
                            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                              {t(item.name)}
                            </span>
                          )}
                        </div>
                        {!sidebarClick && (
                          <span className="flex items-center justify-center w-4 h-4 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-500 shrink-0">
                            <FaBan size={11} className="text-rose-600 dark:text-rose-400" />
                          </span>
                        )}
                      </div>
                    ) : (
                      <Link
                        to={item.path}
                        className={`w-full group py-1.5 flex items-center rounded-md transition-all ${
                          sidebarClick
                            ? "justify-center px-0"
                            : "gap-2 px-2.5"
                        } ${
                          shouldShowActive
                            ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                            : "hover:bg-gray-100"
                        }`}
                        title={sidebarClick ? t(item.name) : undefined}
                      >
                        <span
                          className={`text-base transition-all ${
                            shouldShowActive
                              ? "text-[var(--color-primary)]"
                              : "text-[#5b6670] group-hover:text-[var(--color-primary)]"
                          }`}
                        >
                          <Icon title={t(item.name)} size={15} />
                        </span>
                        {!sidebarClick && (
                          <span
                            className={`text-xs font-semibold transition-all ${
                              shouldShowActive
                                ? "text-[var(--color-primary)]"
                                : "text-[#212b36] group-hover:text-[var(--color-primary)]"
                            }`}
                          >
                            {t(item.name)}
                          </span>
                        )}
                      </Link>
                    )
                  )}

                  {item.subItems &&
                    item.subItems.length > 0 &&
                    !(item as any).isLocked &&
                    !sidebarClick &&
                    isOpen && (
                      <ul className="mt-0.5 space-y-0.5">
                        {item.subItems.map((subItem) => {
                          const isActive = pathname === subItem.path;
                          const isSubLocked = (subItem as any).isLocked;

                          if (isSubLocked) {
                            return (
                              <li key={subItem.id}>
                                <div
                                  onClick={() => handleLockedClick((subItem as any).requiredFeature || subItem.name, subItem.name)}
                                  className="flex items-center justify-between w-full rounded-md pl-5 pr-2.5 py-1 cursor-not-allowed text-xs text-gray-400 dark:text-gray-500 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 select-none group/sublock transition-all"
                                  title={`${t(subItem.name)} (${t("Upgrade required")})`}
                                >
                                  <span className="flex items-center gap-2 group-hover/sublock:text-rose-600 dark:group-hover/sublock:text-rose-400 transition-colors">
                                    <div className="w-1 h-1 shrink-0 rounded-full bg-gray-300 dark:bg-gray-600 group-hover/sublock:bg-rose-500 transition-colors" />
                                    {t(subItem.name)}
                                  </span>
                                  <span className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-500 shrink-0">
                                    <FaBan size={9} className="text-rose-600 dark:text-rose-400" />
                                  </span>
                                </div>
                              </li>
                            );
                          }

                          return (
                            <li key={subItem.id}>
                              <Link
                                to={subItem.path}
                                className={`block w-full rounded-md pl-5 pr-2.5 py-1 cursor-pointer text-xs transition-all ${
                                  isActive
                                    ? "text-[var(--color-primary)] font-semibold bg-[var(--color-primary-light)]"
                                    : "text-[#646b72] hover:bg-gray-100 hover:text-[var(--color-primary)]"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <div
                                    className={`w-1 h-1 shrink-0 rounded-full transition-all duration-200 ${
                                      isActive
                                        ? "bg-[var(--color-primary)]"
                                        : "bg-gray-400 group-hover:bg-[var(--color-primary)]"
                                    }`}
                                  />
                                  {t(subItem.name)}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <FeatureUpgradeModal
        isOpen={lockedModal.isOpen}
        onClose={() => setLockedModal((prev) => ({ ...prev, isOpen: false }))}
        featureName={lockedModal.featureName}
        featureTitle={lockedModal.featureTitle}
      />
    </div>
  );
};

export default Sidebar;
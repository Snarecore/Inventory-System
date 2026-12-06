import { useEffect, useState, useMemo } from "react";
import { RiArrowDropRightLine, RiArrowDropDownLine } from "react-icons/ri";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { menu } from "@/navigation/sidebar";
import {
  isRestrictedNavigationItem,
  mapAppMenuToNavigation,
} from "@/navigation/app-menu-navigation";
import { useAppMenuQuery } from "@/hooks/useAppMenuQuery";
import logoImg from "@/assets/logo.jpeg";
import { FaLock } from "react-icons/fa";

import { usePermission } from "@/hooks/usePermission";
import { useTranslation } from "react-i18next";
import type { NavigationMenuItem } from "@/navigation/sidebar";

type SidebarProps = {
  sidebarClick: boolean;
  setSidebarClick: React.Dispatch<React.SetStateAction<boolean>>;
};

const Sidebar = ({ sidebarClick }: SidebarProps) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const pathname = location.pathname;
  const navigate = useNavigate();

  const [openSubMenu, setOpenSubMenu] = useState<number | null>(null);
  const { isAdmin } = usePermission();
  const {
    data: apiMenuItems = [],
    isPending: isAppMenuPending,
    error: appMenuError,
  } = useAppMenuQuery();

  const apiMenu = useMemo(
    () => mapAppMenuToNavigation(menu, apiMenuItems),
    [apiMenuItems]
  );

  const filteredMenu = useMemo(() => {
    return apiMenu
      .map((section) => {
        // Strict multi-tenant security: non-admins cannot manage employees, branches, or system administration
        if (!isAdmin && (section.sectionName === "Administration" || section.sectionName === "System")) {
          return null;
        }

        const items = section.items
          .map((item) => {
            // Strict multi-tenant security: non-admins cannot manage branches or system administration
            if (!isAdmin && isRestrictedNavigationItem(item)) {
              return null;
            }

            if (item.subItems && item.subItems.length > 0) {
              const sub = item.subItems.filter(
                (subItem) => isAdmin || !isRestrictedNavigationItem(subItem)
              );
              if (sub.length === 0) return null;
              return { ...item, subItems: sub };
            }

            return item;
          })
          .filter((item): item is NavigationMenuItem => item !== null);

        if (items.length === 0) return null;
        return { ...section, items };
      })
      .filter((section): section is NonNullable<typeof section> => section !== null);
  }, [apiMenu, isAdmin]);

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
    if (target) navigate(target);
  };

  const getMenuLabel = (item: { name: string; apiNameEn?: string; apiNameBn?: string }) =>
    i18n.resolvedLanguage?.toLowerCase().startsWith("bn")
      ? item.apiNameBn || t(item.name)
      : item.apiNameEn || t(item.name);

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
        {isAppMenuPending && (
          <p className="px-2 py-3 text-xs text-gray-500" role="status">
            Loading menu...
          </p>
        )}
        {appMenuError && (
          <p className="px-2 py-3 text-xs text-red-600" role="alert">
            {appMenuError instanceof Error ? appMenuError.message : "Failed to load menu"}
          </p>
        )}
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
              const isLocked = item.isLock === true;
              const label = getMenuLabel(item);
              const menuIcon = item.iconUrl ? (
                <img src={item.iconUrl} alt="" className="h-[15px] w-[15px] object-contain" />
              ) : (
                <Icon title={label} size={15} />
              );

              return (
                <div key={item.id} className="mb-0.5">
                  {item.subItems && item.subItems.length > 0 ? (
                    <div
                      onClick={() => {
                        if (!isLocked) handleParentItemClick(item);
                      }}
                      className={`w-full group py-1.5 flex items-center rounded-md transition-all ${
                        sidebarClick
                          ? "justify-center px-0"
                          : "justify-between px-2.5"
                      } ${
                        isLocked
                          ? "cursor-not-allowed opacity-60"
                          : shouldShowActive
                          ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                          : "cursor-pointer hover:bg-gray-100"
                      }`}
                      aria-expanded={!sidebarClick && isOpen}
                      aria-disabled={isLocked}
                      title={isLocked ? `${label} (locked)` : sidebarClick ? label : undefined}
                    >
                      <div className={`flex items-center gap-2 ${sidebarClick ? "justify-center" : ""}`}>
                        <span
                          className={`text-base transition-all ${
                            shouldShowActive
                              ? "text-[var(--color-primary)]"
                              : "text-[#5b6670] group-hover:text-[var(--color-primary)]"
                          }`}
                        >
                          {sidebarClick && isLocked ? <FaLock size={14} /> : menuIcon}
                        </span>
                        {!sidebarClick && (
                          <span
                            className={`text-xs font-semibold transition-all ${
                              shouldShowActive
                                ? "text-[var(--color-primary)]"
                                : "text-[#212b36] group-hover:text-[var(--color-primary)]"
                            }`}
                          >
                            {label}
                          </span>
                        )}
                      </div>

                      {!sidebarClick && (
                        <span className="text-lg">
                          {isLocked ? (
                            <FaLock className="text-[var(--ui-text-subtle)]" size={11} />
                          ) : isOpen ? (
                            <RiArrowDropDownLine className="text-[var(--color-primary)]" />
                          ) : (
                            <RiArrowDropRightLine className="text-[var(--color-primary)]" />
                          )}
                        </span>
                      )}
                    </div>
                  ) : (
                    isLocked ? (
                    <div
                      aria-disabled="true"
                      title={`${label} (locked)`}
                      className={`w-full group py-1.5 flex items-center rounded-md transition-all ${
                        sidebarClick
                          ? "justify-center px-0"
                          : "justify-between gap-2 px-2.5"
                      } ${
                        shouldShowActive
                          ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                          : "cursor-not-allowed opacity-60"
                      }`}
                    >
                      <span
                        className={`text-base transition-all ${
                          shouldShowActive
                            ? "text-[var(--color-primary)]"
                            : "text-[#5b6670] group-hover:text-[var(--color-primary)]"
                        }`}
                      >
                        {sidebarClick ? <FaLock size={14} /> : menuIcon}
                      </span>
                      {!sidebarClick && (
                        <span
                          className={`text-xs font-semibold transition-all ${
                            shouldShowActive
                              ? "text-[var(--color-primary)]"
                              : "text-[#212b36] group-hover:text-[var(--color-primary)]"
                          }`}
                        >
                          {label}
                        </span>
                      )}
                      {!sidebarClick && <FaLock className="text-[var(--ui-text-subtle)]" size={11} />}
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
                      title={sidebarClick ? label : undefined}
                    >
                      <span
                        className={`text-base transition-all ${
                          shouldShowActive
                            ? "text-[var(--color-primary)]"
                            : "text-[#5b6670] group-hover:text-[var(--color-primary)]"
                        }`}
                      >
                        {menuIcon}
                      </span>
                      {!sidebarClick && (
                        <span
                          className={`text-xs font-semibold transition-all ${
                            shouldShowActive
                              ? "text-[var(--color-primary)]"
                              : "text-[#212b36] group-hover:text-[var(--color-primary)]"
                          }`}
                        >
                          {label}
                        </span>
                      )}
                    </Link>
                    )
                  )}

                  {item.subItems &&
                    item.subItems.length > 0 &&
                    !sidebarClick &&
                    isOpen && (
                      <ul className="mt-0.5 space-y-0.5">
                        {item.subItems.map((subItem) => {
                          const isActive = pathname === subItem.path;
                          const label = getMenuLabel(subItem);
                          return (
                            <li key={subItem.id}>
                              {subItem.isLock ? (
                              <span
                                aria-disabled="true"
                                title={`${label} (locked)`}
                                className="flex w-full items-center justify-between rounded-md pl-5 pr-2.5 py-1 text-xs text-gray-400 cursor-not-allowed"
                              >
                                <span className="flex items-center gap-2">
                                          {subItem.iconUrl ? (
                                            <img src={subItem.iconUrl} alt="" className="h-3 w-3 shrink-0 object-contain" />
                                          ) : (
                                            <div className="w-1 h-1 shrink-0 rounded-full bg-gray-300" />
                                          )}
                                  {label}
                                </span>
                                <FaLock size={10} />
                              </span>
                              ) : (
                              <Link
                                to={subItem.path}
                                className={`block w-full rounded-md pl-5 pr-2.5 py-1 cursor-pointer text-xs transition-all ${
                                  isActive
                                    ? "text-[var(--color-primary)] font-semibold bg-[var(--color-primary-light)]"
                                    : "text-[#646b72] hover:bg-gray-100 hover:text-[var(--color-primary)]"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  {subItem.iconUrl ? (
                                    <img src={subItem.iconUrl} alt="" className="h-3 w-3 shrink-0 object-contain" />
                                  ) : (
                                    <div
                                      className={`w-1 h-1 shrink-0 rounded-full transition-all duration-200 ${
                                        isActive
                                          ? "bg-[var(--color-primary)]"
                                          : "bg-gray-400 group-hover:bg-[var(--color-primary)]"
                                      }`}
                                    />
                                  )}
                                  {label}
                                </span>
                              </Link>
                              )}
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

    </div>
  );
};

export default Sidebar;
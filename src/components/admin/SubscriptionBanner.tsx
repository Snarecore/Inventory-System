import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FaExclamationTriangle, FaClock, FaTimes, FaArrowRight } from "react-icons/fa";
import { useSubscription } from "@/hooks/useSubscription";
import { useTranslation } from "react-i18next";

export const SubscriptionBanner: React.FC = () => {
  const { t } = useTranslation();
  const {
    isLoading,
    isActive,
    isExpired,
    isExpiringSoon,
    daysRemaining,
    packageName,
    endDate,
    packageStatus,
  } = useSubscription();

  const [dismissed, setDismissed] = useState(false);

  // If loading, not dismissed, or active with plenty of time, do not show banner
  if (isLoading || dismissed) return null;
  if (isActive && !isExpiringSoon) return null;

  // Case 1: Subscription is expired or inactive
  if (isExpired || packageStatus === "EXPIRED" || packageStatus === "INACTIVE") {
    return (
      <aside
        aria-label="Subscription expired notice"
        className="w-full bg-rose-600 text-white px-3 py-1.5 text-xs flex items-center justify-between shadow-xs z-30 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <FaExclamationTriangle className="w-3.5 h-3.5 shrink-0 text-amber-200" />
          <span className="truncate">
            <strong>{t("Subscription Expired")}:</strong>{" "}
            {t("Your subscription has expired. Renew your package to maintain full access to all features.", {
              date: endDate || "",
            })}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white text-rose-700 hover:bg-rose-50 font-bold transition shadow-2xs text-[11px]"
          >
            <span>{t("Renew Now")}</span>
            <FaArrowRight className="w-2.5 h-2.5" />
          </Link>
        </div>
      </aside>
    );
  }

  // Case 2: Subscription is expiring soon (<= 7 days)
  if (isExpiringSoon && daysRemaining !== null) {
    return (
      <aside
        aria-label="Subscription expiring notice"
        className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3 py-1.5 text-xs flex items-center justify-between shadow-xs z-30 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <FaClock className="w-3.5 h-3.5 shrink-0 text-amber-100" />
          <span className="truncate">
            <strong>{t("Plan Expiring Soon")}:</strong>{" "}
            {t("Your plan", { defaultValue: "Your plan" })} (<strong>{packageName}</strong>){" "}
            {t("expires in", { defaultValue: "expires in" })}{" "}
            <strong>
              {daysRemaining === 0
                ? t("today", { defaultValue: "today" })
                : `${daysRemaining} ${daysRemaining === 1 ? t("day", { defaultValue: "day" }) : t("days", { defaultValue: "days" })}`}
            </strong>
            {endDate ? ` (${endDate})` : ""}.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <Link
            to="/admin/packages"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white text-amber-800 hover:bg-amber-50 font-bold transition shadow-2xs text-[11px]"
          >
            <span>{t("Renew Plan")}</span>
            <FaArrowRight className="w-2.5 h-2.5" />
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss banner"
            className="p-1 text-white/80 hover:text-white hover:bg-black/10 rounded transition cursor-pointer"
          >
            <FaTimes className="w-3 h-3" />
          </button>
        </div>
      </aside>
    );
  }

  return null;
};

export default SubscriptionBanner;

import React from "react";
import { useNavigate } from "react-router-dom";
import { FaBan, FaArrowUp } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSubscription } from "@/hooks/useSubscription";

export interface FeatureGateProps {
  /**
   * The feature name to check against subscription featureGroups.
   * Matches either English name (e.g., "Currency Sales") or Bengali name.
   */
  feature: string;
  featureTitle?: string;
  /**
   * Fallback to render if the feature is not included in the user's active plan.
   * If omitted, renders a styled upgrade prompt with a prohibited badge.
   */
  fallback?: React.ReactNode;
  /**
   * Content to display when the user has access to this feature.
   */
  children: React.ReactNode;
}

/**
 * Enterprise-grade component to gate features and modules based on the active subscription.
 */
export const FeatureGate: React.FC<FeatureGateProps> = ({
  feature,
  featureTitle,
  fallback,
  children,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hasFeature, isActive, isLoading, getUpgradePackageForFeature } = useSubscription();

  // While loading, do not flash fallback if subscription is loading
  if (isLoading) return null;

  // If subscription is not active or feature is not granted, render fallback or prompt
  if (!isActive || !hasFeature(feature)) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }

    const recommended = getUpgradePackageForFeature(feature);
    const targetPackageName = recommended?.packageName || "Premium";
    const displayName = featureTitle ? t(featureTitle) : t(feature);

    return (
      <div className="flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto my-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
          <FaBan size={32} />
        </div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1.5">
          {displayName}
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6 leading-relaxed">
          {t("To use this feature, please upgrade to the {{packageName}} package.", {
            packageName: targetPackageName,
          })}
        </p>
        <button
          type="button"
          onClick={() => navigate("/admin/packages")}
          className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer"
        >
          <FaArrowUp className="text-xs" />
          <span>
            {t("Upgrade to {{packageName}}", {
              packageName: targetPackageName,
            })}
          </span>
        </button>
      </div>
    );
  }

  return <>{children}</>;
};

export default FeatureGate;

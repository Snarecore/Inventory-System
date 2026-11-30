import { useMemo, useCallback } from "react";
import { getStoredUserId } from "@/utils/auth-storage";
import { useUserSubscriptionQuery, usePricingQuery } from "./usePackageQueries";
import type { UserSubscription, FeatureGroup, PackageFeatureItem } from "@/types";

export interface FeatureLimitCheck {
  isUnlimited: boolean;
  limit: number | null;
  raw: string;
  currentCount: number;
  isExceeded: boolean;
  isAllowed: boolean;
}

export interface UseSubscriptionReturn {
  subscription: UserSubscription | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  userId: number | string | null;

  // Status flags
  packageStatus: string;
  isActive: boolean;
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysRemaining: number | null;

  // Package info & plan classification
  packageId: number | null;
  packageCode: string;
  packageName: string;
  packageType: string;
  cycleLabel: string;
  startDate: string | null;
  endDate: string | null;

  // Plan type flags
  isCustom: boolean;
  isTrial: boolean;
  isBusiness: boolean;
  isPersonal: boolean;

  // Feature lookup ($O(1)$)
  hasFeature: (featureName: string) => boolean;
  getFeatureValue: (featureName: string) => string[];
  getFeatureLimit: (featureName: string) => { isUnlimited: boolean; limit: number | null; raw: string };
  checkLimit: (featureName: string, currentCount: number) => FeatureLimitCheck;
  getUpgradePackageForFeature: (featureName: string) => { packageName: string; packageCode: string; monthlyPrice?: number } | null;
  featureGroups: FeatureGroup[];
}

/**
 * Enterprise-grade hook for managing user subscription,
 * status validation, and $O(1)$ feature permission gating.
 */
export function useSubscription(explicitUserId?: number | string | null): UseSubscriptionReturn {
  const currentUserId = explicitUserId ?? getStoredUserId();
  const { data: subscription, isLoading, isError, refetch } = useUserSubscriptionQuery(currentUserId);
  const { data: pricing } = usePricingQuery((subscription?.packageType || "BUSINESS").toUpperCase() === "PERSONAL" ? "PERSONAL" : "BUSINESS");

  // Status resolution directly from actual API key
  const packageStatus = useMemo(() => {
    return (subscription?.packageStatus || "").toUpperCase();
  }, [subscription?.packageStatus]);

  // Expiry calculation directly from actual endDate
  const { isExpired, isExpiringSoon, daysRemaining } = useMemo(() => {
    const rawEnd = subscription?.endDate;
    if (!rawEnd) {
      return { isExpired: false, isExpiringSoon: false, daysRemaining: null };
    }

    const endTimestamp = new Date(rawEnd).getTime();
    if (isNaN(endTimestamp)) {
      return { isExpired: false, isExpiringSoon: false, daysRemaining: null };
    }

    const now = Date.now();
    const diffMs = endTimestamp - now;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    return {
      isExpired: diffDays < 0,
      isExpiringSoon: diffDays >= 0 && diffDays <= 7,
      daysRemaining: diffDays,
    };
  }, [subscription?.endDate]);

  const isActive = packageStatus === "ACTIVE" && !isExpired;

  // Fast $O(1)$ feature map cache (normalized lowercase for safe matching)
  const featureMap = useMemo(() => {
    const map = new Map<string, string[]>();
    const groups = subscription?.featureGroups || [];

    for (const group of groups) {
      if (!Array.isArray(group.items)) continue;
      for (const item of group.items) {
        if (!item.feature) continue;
        const normalizedKey = item.feature.trim().toLowerCase();
        map.set(normalizedKey, item.values || []);

        // Also index by Bengali feature name if available
        if (item.featureBn) {
          map.set(item.featureBn.trim().toLowerCase(), item.values || []);
        }
      }
    }

    return map;
  }, [subscription?.featureGroups]);

  // Check if a feature is enabled
  const hasFeature = useCallback(
    (featureName: string): boolean => {
      // While subscription data is loading, keep features accessible to prevent premature hiding
      if (isLoading) return true;
      if (!subscription) return true;

      const normalized = featureName.trim().toLowerCase();
      const values = featureMap.get(normalized);
      if (!values || values.length === 0) return false;

      // If the values only contain "N", the feature is explicitly disabled
      const isExplicitlyDisabled = values.every((v) => v.trim().toUpperCase() === "N");
      return !isExplicitlyDisabled;
    },
    [subscription, featureMap, isLoading]
  );

  const getFeatureValue = useCallback(
    (featureName: string): string[] => {
      const normalized = featureName.trim().toLowerCase();
      return featureMap.get(normalized) || [];
    },
    [featureMap]
  );

  const getFeatureLimit = useCallback(
    (featureName: string): { isUnlimited: boolean; limit: number | null; raw: string } => {
      const vals = getFeatureValue(featureName);
      if (!vals || vals.length === 0) {
        return { isUnlimited: false, limit: 0, raw: "" };
      }
      const raw = vals[0].trim();
      const upper = raw.toUpperCase();
      if (
        upper === "UNLIMITED" ||
        upper === "Y" ||
        upper === "MULTIPLE" ||
        upper === "ON DISCUSSION" ||
        upper === "DEDICATED" ||
        upper === "PRIORITY" ||
        upper === "REGULAR"
      ) {
        return { isUnlimited: true, limit: null, raw };
      }
      if (upper === "N") {
        return { isUnlimited: false, limit: 0, raw };
      }
      if (upper === "SINGLE") {
        return { isUnlimited: false, limit: 1, raw };
      }
      const numMatch = raw.match(/\d+/);
      const parsed = numMatch ? parseInt(numMatch[0], 10) : null;
      return {
        isUnlimited: false,
        limit: parsed,
        raw,
      };
    },
    [getFeatureValue]
  );

  const checkLimit = useCallback(
    (featureName: string, currentCount: number): FeatureLimitCheck => {
      const limitInfo = getFeatureLimit(featureName);
      const isExceeded = !limitInfo.isUnlimited && limitInfo.limit !== null && currentCount >= limitInfo.limit;
      return {
        ...limitInfo,
        currentCount,
        isExceeded,
        isAllowed: !isExceeded,
      };
    },
    [getFeatureLimit]
  );

  const getUpgradePackageForFeature = useCallback(
    (featureName: string): { packageName: string; packageCode: string; monthlyPrice?: number } | null => {
      if (!pricing?.packages || !pricing?.featureGroups) return null;
      const normalized = featureName.trim().toLowerCase();

      let featureItem: any = null;
      for (const g of pricing.featureGroups) {
        const match = g.items?.find(
          (i: any) =>
            i.feature?.trim().toLowerCase() === normalized ||
            i.featureBn?.trim().toLowerCase() === normalized
        );
        if (match) {
          featureItem = match;
          break;
        }
      }
      if (!featureItem || !Array.isArray(featureItem.values)) return null;

      // Identify current user's package index
      const currentPkgCode = (subscription?.packages?.[0]?.code || "").toUpperCase();
      const currentPkgIndex = pricing.packages.findIndex(
        (p: any) => p.code?.toUpperCase() === currentPkgCode
      );
      const startIdx = currentPkgIndex >= 0 ? currentPkgIndex + 1 : 0;

      // First check higher tiers above the user's current package
      for (let idx = startIdx; idx < pricing.packages.length; idx++) {
        const val = featureItem.values[idx];
        if (val && val.trim().toUpperCase() !== "N") {
          const pkg = pricing.packages[idx];
          return {
            packageName: pkg.name,
            packageCode: pkg.code,
            monthlyPrice: pkg.monthlyPrice ?? undefined,
          };
        }
      }

      // Fallback: check any package that has this feature enabled
      for (let idx = 0; idx < pricing.packages.length; idx++) {
        const val = featureItem.values[idx];
        if (val && val.trim().toUpperCase() !== "N") {
          const pkg = pricing.packages[idx];
          return {
            packageName: pkg.name,
            packageCode: pkg.code,
            monthlyPrice: pkg.monthlyPrice ?? undefined,
          };
        }
      }

      return null;
    },
    [pricing, subscription]
  );

  return {
    subscription: subscription ?? null,
    isLoading,
    isError,
    refetch: () => {
      refetch();
    },
    userId: currentUserId,
    packageStatus,
    isActive,
    isExpired,
    isExpiringSoon,
    daysRemaining,
    // Package info & plan classification
    packageId: subscription?.packageId ?? null,
    packageCode: subscription?.packages?.[0]?.code || "",
    packageName: subscription?.packageName || "",
    packageType: subscription?.packageType || "",
    cycleLabel: subscription?.cycleLabel || "",
    startDate: subscription?.startDate || null,
    endDate: subscription?.endDate || null,

    // Classification helpers
    isCustom:
      (subscription?.packages?.[0]?.code || "").toUpperCase() === "CUSTOM" ||
      Boolean(subscription?.packages?.[0]?.customPricing),
    isTrial:
      (subscription?.packageStatus || "").toUpperCase() === "TRIAL" ||
      (subscription?.subscriptions?.[0]?.status || "").toUpperCase() === "TRIAL" ||
      Boolean(subscription?.subscriptions?.[0]?.paymentRef?.toUpperCase().startsWith("TRIAL")),
    isBusiness: (subscription?.packageType || "").toUpperCase() === "BUSINESS",
    isPersonal: (subscription?.packageType || "").toUpperCase() === "PERSONAL",

    hasFeature,
    getFeatureValue,
    getFeatureLimit,
    checkLimit,
    getUpgradePackageForFeature,
    featureGroups: subscription?.featureGroups || [],
  };
}

export default useSubscription;

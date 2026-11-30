import React from "react";
import { useNavigate } from "react-router-dom";
import { FaExclamationTriangle, FaArrowUp } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import { Button } from "@/components/common/Button";
import { useSubscription } from "@/hooks/useSubscription";

export interface PlanLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName: string;
  currentCount?: number;
  limit?: number | null;
  customMessage?: string;
}

export const PlanLimitModal: React.FC<PlanLimitModalProps> = ({
  isOpen,
  onClose,
  featureName,
  currentCount,
  limit,
  customMessage,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { packageName, packageId, packageType } = useSubscription();

  const handleUpgrade = () => {
    onClose();
    navigate("/admin/packages");
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold text-sm">
          <FaExclamationTriangle className="text-sm shrink-0" />
          <span>{t("Plan Limit Reached")}</span>
        </div>
      }
      size="sm"
      maxWidth="max-w-[420px]"
      footerButtons={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button
            label={t("Close")}
            onClick={onClose}
            variant="outline"
            size="sm"
            buttonClass="!h-8 !px-3 text-xs"
          />
          <Button
            label={t("Upgrade Package")}
            onClick={handleUpgrade}
            variant="primary"
            size="sm"
            icon={<FaArrowUp size={10} />}
            buttonClass="!h-8 !px-3.5 text-xs font-semibold"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-2 py-0.5">
        {/* Plan Header Info */}
        <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--ui-surface-sunken)] border border-[var(--ui-border)]">
          <div>
            <div className="text-[10px] text-[var(--ui-text-muted)] font-medium uppercase tracking-wider">
              {t("Current Plan")}
            </div>
            <div className="text-xs font-bold text-[var(--ui-text)] flex items-center gap-1.5 mt-0.5">
              <span>{packageName || t("Active Plan")}</span>
              {packageType && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold">
                  {packageType}
                </span>
              )}
            </div>
          </div>
          {packageId && (
            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--ui-surface)] text-[var(--ui-text-muted)] border border-[var(--ui-border)] font-mono">
              ID: {packageId}
            </span>
          )}
        </div>

        {/* Limit Warning Description */}
        <div className="p-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
          {customMessage ? (
            <p>{customMessage}</p>
          ) : (
            <p>
              {t("Your plan allows up to {{limit}} {{featureName}} (you currently have {{currentCount}}). To add more, please upgrade your subscription package.", {
                limit: limit ?? "the maximum",
                featureName: t(featureName),
                currentCount: currentCount ?? 0,
              })}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default PlanLimitModal;

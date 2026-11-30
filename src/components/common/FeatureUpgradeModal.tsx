import React from "react";
import { useNavigate } from "react-router-dom";
import { FaBan, FaArrowUp } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import Modal from "@/components/modal/Modal";
import { Button } from "@/components/common/Button";
import { useSubscription } from "@/hooks/useSubscription";

export interface FeatureUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName: string;
  featureTitle?: string;
}

export const FeatureUpgradeModal: React.FC<FeatureUpgradeModalProps> = ({
  isOpen,
  onClose,
  featureName,
  featureTitle,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { getUpgradePackageForFeature } = useSubscription();

  const recommended = getUpgradePackageForFeature(featureName);

  const handleUpgrade = () => {
    onClose();
    navigate("/admin/packages");
  };

  const displayName = featureTitle ? t(featureTitle) : t(featureName);
  const targetPackageName = recommended?.packageName || "Premium";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold text-sm">
          <FaBan className="text-sm shrink-0 text-rose-500" />
          <span>{t("Premium Feature")}</span>
        </div>
      }
      size="sm"
      maxWidth="max-w-[400px]"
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
            label={t("Upgrade to {{packageName}}", {
              packageName: targetPackageName,
            })}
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
        {/* Compact Prohibited Feature Notice */}
        <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40">
          <div className="w-7 h-7 rounded-full bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
            <FaBan size={13} />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold text-[var(--ui-text)] truncate">
              {displayName}
            </h4>
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5 leading-snug">
              {t("This feature is not included in your current plan.")}
            </p>
          </div>
        </div>

        {/* Compact Upgrade Instruction */}
        <div className="p-2.5 rounded-lg bg-[var(--ui-surface-sunken)] border border-[var(--ui-border)] text-xs text-[var(--ui-text-muted)] leading-relaxed">
          <p>
            {t("To use this feature, please upgrade to the {{packageName}} package.", {
              packageName: targetPackageName,
            })}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default FeatureUpgradeModal;

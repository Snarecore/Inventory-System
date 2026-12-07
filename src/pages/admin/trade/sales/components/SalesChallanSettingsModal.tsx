import React, { useMemo, useState } from "react";
import type { IconType } from "react-icons";
import { FaCubes, FaPhoneAlt, FaTruck, FaUserTie } from "react-icons/fa";
import Modal from "@/components/modal/Modal";
import Button from "@/components/button/Button";
import ToggleInput from "@/components/form/ToggleInput";
import {
  usePurchaseChallanSettingsQuery,
  useSavePurchaseChallanSettingsMutation,
} from "@/hooks/usePurchaseChallanSettings";
import { normalizePurchaseChallanSettings } from "@/services/purchase-challan-settings-service";

type SalesChallanToggleKey = "vehicleNumber" | "capacityCft" | "driverName" | "driverPhone";

interface SalesChallanSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const options: { key: SalesChallanToggleKey; label: string; description: string; icon: IconType }[] = [
  {
    key: "driverName",
    label: "Driver Name",
    description: "Record the name of transport driver / delivery agent",
    icon: FaUserTie,
  },
  {
    key: "driverPhone",
    label: "Driver Phone",
    description: "Contact phone number of the carrier or driver",
    icon: FaPhoneAlt,
  },
  {
    key: "capacityCft",
    label: "Capacity (CFT)",
    description: "Record carrier capacity in cubic feet",
    icon: FaCubes,
  },
  {
    key: "vehicleNumber",
    label: "Vehicle / Truck No",
    description: "Record carrier vehicle or transport truck license plate number",
    icon: FaTruck,
  },
];

/**
 * Sales challan settings: exposes only the 4 logistics toggles, persisted through the
 * shared challan settings endpoint. All other fields are sent back unchanged.
 */
const SalesChallanSettingsModal: React.FC<SalesChallanSettingsModalProps> = ({ isOpen, onClose }) => {
  const { data: rawSettings, isLoading, isError } = usePurchaseChallanSettingsQuery(isOpen);
  const saveMutation = useSavePurchaseChallanSettingsMutation("Challan settings saved successfully");

  const serverSettings = useMemo(
    () => (rawSettings ? normalizePurchaseChallanSettings(rawSettings) : null),
    [rawSettings]
  );
  // Only the user's unsaved toggle changes live in state; everything else comes from the server.
  const [overrides, setOverrides] = useState<Partial<Record<SalesChallanToggleKey, boolean>>>({});
  const settings = serverSettings ? { ...serverSettings, ...overrides } : null;

  const handleClose = () => {
    setOverrides({});
    onClose();
  };

  const handleToggle = (key: SalesChallanToggleKey) => {
    if (!settings) return;
    setOverrides((prev) => ({ ...prev, [key]: !settings[key] }));
  };

  const handleSave = () => {
    if (!settings) return;
    saveMutation.mutate(settings, { onSuccess: handleClose });
  };

  const canSave = Boolean(settings) && !isLoading && !isError && !saveMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Sales Challan Field Settings"
      maxWidth="w-full max-w-[540px]"
      footerButtons={
        <div className="flex items-center gap-2 justify-end w-full">
          <button
            type="button"
            onClick={handleClose}
            className="px-3.5 py-1.5 text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] bg-[var(--ui-surface-sunken)] hover:bg-[var(--ui-border)] rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <Button
            label={saveMutation.isPending ? "Saving..." : "Save Settings"}
            onClick={handleSave}
            color="#009fe3"
            hoverColor="#0085be"
            disabled={!canSave}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-2.5 py-1">
        <p className="text-xs text-[var(--ui-text-muted)] mb-1">
          Customize which logistics fields appear on your sales challan.
        </p>

        {isLoading || (!settings && !isError) ? (
          <p className="text-xs text-[var(--ui-text-muted)] py-6 text-center">Loading settings...</p>
        ) : isError || !settings ? (
          <p className="text-xs text-red-500 py-6 text-center">
            Could not load challan settings. Please close and try again.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-[var(--ui-border)]">
            {options.map((opt) => {
              const Icon = opt.icon;
              return (
                <label
                  key={opt.key}
                  className="flex items-center justify-between py-2 px-1 sm:px-2 rounded-lg hover:bg-[var(--ui-surface-muted)] cursor-pointer transition-colors select-none"
                >
                  <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 pr-2">
                    <div className="p-1.5 rounded-md bg-[var(--primary-color-light)] text-[var(--color-primary)] mt-0.5 shrink-0">
                      <Icon size={14} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[var(--ui-text)] block truncate">
                        {opt.label}
                      </span>
                      <span className="text-[11px] text-[var(--ui-text-muted)] leading-tight block">
                        {opt.description}
                      </span>
                    </div>
                  </div>

                  <ToggleInput
                    checked={Boolean(settings[opt.key])}
                    onChange={() => handleToggle(opt.key)}
                    className="ml-1.5 sm:ml-3 shrink-0"
                  />
                </label>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default SalesChallanSettingsModal;

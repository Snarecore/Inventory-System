import React, { useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { FiCheckCircle, FiSave, FiAlertCircle, FiHelpCircle } from "react-icons/fi";

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => void;
  confirmText?: string;
  cancelText?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  confirmButtonColor?: string;
  isLoading?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  onClose,
  onConfirm,
  confirmText = "Save",
  cancelText = "Cancel",
  icon,
  iconBgColor = "bg-[var(--primary-color-light)]",
  confirmButtonColor = "bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)]",
  isLoading = false,
}) => {
  const { t } = useTranslation();
  const isConfirmingRef = useRef(false);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    isConfirmingRef.current = false;
    // Start on the confirm button so Enter confirms right away; on close, hand focus back
    // to whatever opened the dialog (e.g. the Save button) so keyboard work can continue.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmBtnRef.current?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirmClick = () => {
    if (isConfirmingRef.current || isLoading) return;
    isConfirmingRef.current = true;
    onConfirm();
  };

  // Keyboard: Enter activates the focused button (confirm by default), ← / → switch between
  // Cancel and Confirm, Esc cancels. Held-down (repeating) Enter is ignored.
  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (document.activeElement === cancelBtnRef.current) {
        if (!isLoading) onClose();
      } else {
        handleConfirmClick();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (!isLoading) onClose();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      cancelBtnRef.current?.focus();
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      confirmBtnRef.current?.focus();
    }
  };

  return createPortal(
    <div className="ui-modal-backdrop fixed inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--ui-text)_72%,transparent)] bg-opacity-50 z-[99999] p-2">
      <div
        className="ui-modal-panel bg-[var(--ui-surface)] rounded-lg shadow-lg w-[400px] p-10 relative"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onKeyDown={handleDialogKeyDown}
      >
        <div className="flex flex-col items-center text-center">
          <div className={`${iconBgColor} p-3 rounded-full`}>
            {icon ? (
              icon
            ) : (
              <FiCheckCircle className="text-2xl text-[var(--color-primary)]" />
            )}
          </div>
          <h2 id="confirm-modal-title" className="text-lg font-bold mt-3 text-[var(--ui-text)]">
            {t(title)}
          </h2>
          <p className="text-sm text-[var(--ui-text-muted)] mt-1">{t(message)}</p>
        </div>
        <div className="flex justify-center gap-3 mt-6">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-5 py-2 text-xs font-semibold text-[var(--ui-text)] bg-[var(--ui-surface)] border border-[var(--ui-border-strong)] rounded-lg cursor-pointer hover:bg-[var(--ui-surface-muted)] transition shadow-2xs disabled:opacity-50 min-w-[90px]"
          >
            {t(cancelText)}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={handleConfirmClick}
            disabled={isLoading}
            className={`px-5 py-2 text-xs font-bold text-white rounded-lg cursor-pointer transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 min-w-[110px] ${
              confirmButtonColor || "bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)]"
            }`}
          >
            {isLoading && (
              <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
            )}
            <span>{t(confirmText)}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ConfirmModal;

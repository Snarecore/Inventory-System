import React, { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { FaTimesCircle } from "react-icons/fa";
import { useFormKeyboardNavigation } from "@/hooks/useFormKeyboardNavigation";
import { useDialogKeyboard } from "@/hooks/useDialogKeyboard";
import { useTranslation } from "react-i18next";

interface ModalProps {
	isOpen: boolean;
	title: React.ReactNode;
	subtitle?: string;
	onClose: () => void;
	children: React.ReactNode;
	footerButtons?: React.ReactNode;
	maxWidth?: string;
	width?: string;
	size?: string;
	zIndex?: string;
	className?: string;
	headerClassName?: string;
	bodyClassName?: string;
	autoFocusFirst?: boolean;
	enableArrowKeys?: boolean;
	enableEnterNavigation?: boolean;
	advanceOnCloseRef?: React.RefObject<boolean>;
}

const Modal: React.FC<ModalProps> = ({
	isOpen,
	title,
	subtitle,
	onClose,
	children,
	footerButtons,
	maxWidth,
	width,
	size,
	zIndex = "z-[99999]",
	className = "",
	headerClassName = "",
	bodyClassName = "",
	autoFocusFirst = true,
	enableArrowKeys = true,
	enableEnterNavigation = true,
	advanceOnCloseRef,
}) => {
	const { t } = useTranslation();
	const panelRef = useRef<HTMLDivElement>(null);
	const titleId = useId();

	useDialogKeyboard(panelRef, { isOpen, onEscape: onClose, autoFocusFirst, advanceOnCloseRef });
	useFormKeyboardNavigation(panelRef, {
		autoFocusFirst: false,
		enableArrowNavigation: enableArrowKeys,
		enableEnterNavigation,
		resumeFocusOnEnter: true,
		isActive: isOpen,
	});

	if (!isOpen) return null;
	const resolvedWidth =
		width ||
		maxWidth ||
		(size === "xl" || size === "3xl"
			? "w-full max-w-3xl"
			: size === "2xl" || size === "4xl"
			? "w-full max-w-4xl"
			: size === "lg"
			? "w-full max-w-xl"
			: "w-full max-w-[450px]");

	return createPortal(
		<div className={`ui-modal-backdrop fixed inset-0 flex items-center justify-center bg-[var(--ui-text)]/60 ${zIndex} p-2 sm:p-4 overflow-y-auto`}>
			<div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`ui-modal-panel bg-[var(--ui-surface)] rounded-xl shadow-2xl ${resolvedWidth} px-3.5 sm:px-5 py-3 sm:py-3.5 flex flex-col relative max-h-[92vh] overflow-y-auto ${className}`}>
				<div className={`flex justify-between items-center pb-2 border-b border-[var(--ui-border)] ${headerClassName}`}>
					<div>
						<h2 id={titleId} className="text-base font-semibold text-[var(--ui-text)]">{typeof title === "string" ? t(title) : title}</h2>
						{subtitle && <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">{subtitle}</p>}
					</div>
					<button
						type="button"
						data-nav-skip="true"
						onClick={onClose}
						className="text-[var(--ui-text-subtle)] hover:text-[var(--ui-danger)] transition-colors p-0.5 rounded-lg hover:bg-[var(--ui-surface-sunken)] cursor-pointer"
						title={t("Close Modal")}
					>
						<FaTimesCircle className="text-xl text-[var(--ui-danger)] transition-colors" />
					</button>
				</div>
				<div className={`mt-2.5 flex-1 ${bodyClassName}`}>{children}</div>
				{footerButtons && <div className="flex justify-end gap-3 mt-auto pt-2.5 border-t border-[var(--ui-border)]">{footerButtons}</div>}
			</div>
		</div>,
		document.body
	);
};

export default Modal;

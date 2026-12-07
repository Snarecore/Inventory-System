import React from "react";
import { useTranslation } from "react-i18next";

export interface KeyboardHintItem {
  /** Key label shown in the key cap, e.g. "Enter" or "↑↓". */
  keys: string;
  /** What the key does, e.g. "select / unselect". Translated. */
  label: string;
}

export interface KeyboardHintProps {
  items: KeyboardHintItem[];
  className?: string;
}

/**
 * Small, muted shortcut legend ("Enter select · ↑↓ move") for keyboard-heavy lists.
 * Hidden on small screens, where a keyboard is unlikely.
 */
export const KeyboardHint: React.FC<KeyboardHintProps> = ({ items, className = "" }) => {
  const { t } = useTranslation();

  return (
    <span
      className={`hidden md:inline-flex items-center gap-1 text-[10px] text-[var(--ui-text-muted)] whitespace-nowrap ${className}`}
    >
      {items.map((item, i) => (
        <React.Fragment key={item.keys}>
          {i > 0 && <span aria-hidden="true">·</span>}
          <kbd className="px-1 rounded border border-[var(--ui-border)] bg-[var(--ui-surface-sunken)] font-mono text-[10px]">
            {item.keys}
          </kbd>
          <span>{t(item.label)}</span>
        </React.Fragment>
      ))}
    </span>
  );
};

export default KeyboardHint;

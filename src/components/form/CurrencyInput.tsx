import React, { ChangeEvent } from "react";
import { useTranslation } from "react-i18next";

export interface CurrencyInputProps {
  label?: string;
  value: string | number;
  onChange: (value: string) => void;
  currencySymbol?: string;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: string;
  className?: string;
  inputClassName?: string;
  /** Form keyboard navigation anchor name (target of `data-nav-enter-next`). */
  navAnchor?: string;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  label,
  value,
  onChange,
  currencySymbol = "৳",
  placeholder = "0",
  disabled = false,
  min = 0,
  max,
  step = "0.01",
  className = "",
  inputClassName = "",
  navAnchor,
}) => {
  const { t } = useTranslation();
  const translatedLabel = label ? t(label) : label;

  return (
    <div className={`flex items-center justify-between gap-2 ${className}`}>
      {translatedLabel && <label className="ui-label truncate">{translatedLabel}</label>}
      <div className="relative w-32 sm:w-36 shrink-0">
        <span className="pointer-events-none absolute left-[var(--ui-control-px)] top-1/2 -translate-y-1/2 select-none font-bold text-[var(--ui-text)]">
          {currencySymbol}
        </span>
        <input
          type="number"
          step={step}
          min={min}
          max={max}
          value={value === 0 || value === "0" ? "" : value}
          placeholder={placeholder}
          disabled={disabled}
          data-nav-anchor={navAnchor}
          onWheel={(e) => e.currentTarget.blur()}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          className={`ui-control ui-control-sm pl-[calc(var(--ui-control-px)+14px)] text-right font-bold tabular-nums ${inputClassName}`}
        />
      </div>
    </div>
  );
};

export default CurrencyInput;

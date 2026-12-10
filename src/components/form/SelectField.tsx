import { useState, useEffect, useLayoutEffect, useRef, useMemo, useId } from "react";
import { useTranslation } from "react-i18next";
import { RiArrowDropDownLine } from "react-icons/ri";
import { FaTimes } from "react-icons/fa";
import { focusAdjacentField } from "@/hooks/useFormKeyboardNavigation";

interface Option {
    label: string;
    value: string;
}

interface SelectInputProps {
    label?: string;
    value: Option | null;
    options: Option[];
    onChange: (selected: Option) => void;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    showTop?: boolean;
    size?: "xs" | "sm" | "md" | "lg";
    error?: string;
    className?: string;
    inputClassName?: string;
}

const SelectInput: React.FC<SelectInputProps> = ({
    label,
    value,
    options,
    onChange,
    placeholder = "Choose",
    required = false,
    disabled = false,
    showTop = false,
    size = "md",
    error,
    className = "",
    inputClassName = "",
}) => {
    const [openDropdown, setOpenDropdown] = useState(false);
    const [selectedOption, setSelectedOption] = useState<Option | null>(value);
    const [searchTerm, setSearchTerm] = useState("");
    const id = useId();
    const listRef = useRef<HTMLUListElement>(null);
    const dropdownRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const selectedOptionRef = useRef<HTMLDivElement | null>(null);
    const selectionFocus = useRef<{ source: Element | null } | null>(null);

    useEffect(() => {
        setSelectedOption(value);
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (openDropdown && dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setOpenDropdown(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [openDropdown]);

    useLayoutEffect(() => {
        const selection = selectionFocus.current;
        if (!selection) return;
        selectionFocus.current = null;

        const control = selectedOptionRef.current;
        if (!control || (document.activeElement !== selection.source && document.activeElement !== document.body)) return;
        if (!focusAdjacentField(control)) control.focus();
    });

    const handleSelect = (option: Option) => {
        selectionFocus.current = { source: document.activeElement };
        setSelectedOption(option);
        if (value?.value !== option.value) onChange(option);
        setOpenDropdown(false);
        setSearchTerm("");
    };

    const handleClear = (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setSelectedOption(null);
        setSearchTerm("");
        setOpenDropdown(true);
        setTimeout(() => {
            inputRef.current?.focus();
        }, 20);
    };

    const filteredOptions = useMemo(() => {
        const q = searchTerm.trim().toLocaleLowerCase();
        if (!q) return options;
        return options.filter((option) => option.label && option.label.toLocaleLowerCase().includes(q));
    }, [options, searchTerm]);

    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const activeIndex = Math.min(highlightedIndex, filteredOptions.length - 1);

    useEffect(() => {
        if (openDropdown) listRef.current?.children[activeIndex]?.scrollIntoView({ block: "nearest" });
    }, [openDropdown, activeIndex]);

    const openList = (withEnter = false) => {
        const selectedIndex = filteredOptions.findIndex((option) => option.value === selectedOption?.value);
        setHighlightedIndex(withEnter && !required && !selectedOption ? -1 : Math.max(0, selectedIndex));
        setOpenDropdown(true);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (disabled || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.altKey) {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                openList();
            }
            return;
        }
        if (openDropdown && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setHighlightedIndex(Math.max(0, Math.min(activeIndex + step, filteredOptions.length - 1)));
        } else if (e.key === "Enter" && (openDropdown || filteredOptions.length > 0)) {
            e.preventDefault();
            if (e.repeat) return;
            if (!openDropdown) {
                openList(true);
                return;
            }
            const option = filteredOptions[activeIndex];
            if (option) {
                handleSelect(option);
            } else if (!required && !searchTerm.trim()) {
                setOpenDropdown(false);
                focusAdjacentField(e.currentTarget);
            }
        } else if (openDropdown && e.key === "Escape") {
            e.preventDefault();
            setOpenDropdown(false);
        } else if (selectedOption && (e.key === "Delete" || e.key === "Backspace")) {
            e.preventDefault();
            handleClear();
        } else if (selectedOption && e.key === " ") {
            e.preventDefault();
            if (openDropdown) setOpenDropdown(false);
            else openList();
        } else if (!openDropdown && !selectedOption && e.key === "ArrowDown") {
            e.preventDefault();
            openList();
        }
    };

    const sizeClasses: Record<string, string> = {
        xs: "ui-control-xs",
        sm: "ui-control-sm",
        md: "",
        lg: "h-[calc(var(--ui-control-h)+6px)] text-[calc(var(--ui-font-size)+1px)]",
    };

    const { t } = useTranslation();
    const translatedLabel = label ? t(label) : label;
    const translatedPlaceholder = placeholder ? t(placeholder) : placeholder;

    return (
        <div ref={dropdownRef} onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpenDropdown(false);
        }} className={`ui-field relative w-full ${openDropdown ? 'z-50' : ''} ${className}`}>
            {translatedLabel && (
                <label htmlFor={selectedOption ? undefined : id} className={`ui-label ${required ? 'ui-label-required' : ''}`}>
                    {translatedLabel}
                </label>
            )}

            {!selectedOption ? (
                <div
                    onClick={() => {
                        if (!disabled) {
                            setOpenDropdown(true);
                            inputRef.current?.focus();
                        }
                    }}
                    className={`ui-control flex w-full items-center justify-between gap-2 focus-within:border-[var(--primary-color)] focus-within:shadow-[0_0_0_3px_var(--ui-focus-ring)] ${
                        sizeClasses[size] || ""
                    } ${openDropdown ? 'border-[var(--primary-color)] shadow-[0_0_0_3px_var(--ui-focus-ring)]' : ''} ${
                        disabled ? 'cursor-not-allowed bg-[var(--ui-surface-sunken)] text-[var(--ui-text-subtle)]' : 'cursor-text'
                    } ${error ? 'is-invalid' : ''} ${inputClassName}`}
                >
                    <input
                        id={id}
                        ref={inputRef}
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={openDropdown}
                        aria-controls={openDropdown ? `${id}-options` : undefined}
                        aria-activedescendant={openDropdown && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
                        aria-label={translatedLabel || translatedPlaceholder}
                        aria-required={required}
                        type="text"
                        disabled={disabled}
                        data-form-nav="true"
                        placeholder={translatedPlaceholder}
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setHighlightedIndex(0);
                            if (!openDropdown) setOpenDropdown(true);
                        }}
                        onKeyDown={handleKeyDown}
                        className="w-full bg-transparent outline-none text-xs placeholder:text-[var(--ui-text-subtle)] text-[var(--ui-text)] font-normal cursor-text min-w-0"
                    />
                    <RiArrowDropDownLine
                        className={`shrink-0 text-lg text-[var(--ui-text-subtle)] transition-transform duration-200 cursor-pointer ${
                            openDropdown ? 'rotate-180 text-[var(--primary-color)]' : ''
                        }`}
                        onClick={(e) => {
                            if (!disabled) {
                                e.stopPropagation();
                                setOpenDropdown((prev) => !prev);
                                inputRef.current?.focus();
                            }
                        }}
                    />
                </div>
            ) : (
                <div
                    ref={selectedOptionRef}
                    role="combobox"
                    aria-expanded={openDropdown}
                    aria-haspopup="listbox"
                    aria-label={translatedLabel || translatedPlaceholder}
                    aria-required={required}
                    aria-disabled={disabled}
                    aria-controls={openDropdown ? `${id}-options` : undefined}
                    aria-activedescendant={openDropdown && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
                    tabIndex={disabled ? -1 : 0}
                    data-form-nav="true"
                    onClick={() => {
                        if (disabled) return;
                        if (openDropdown) setOpenDropdown(false);
                        else openList();
                    }}
                    onKeyDown={(e) => {
                        if (e.target === e.currentTarget) handleKeyDown(e);
                    }}
                    className={`ui-control flex w-full cursor-pointer touch-manipulation items-center justify-between gap-2 focus:outline-none focus:border-[var(--primary-color)] focus:shadow-[0_0_0_3px_var(--ui-focus-ring)] focus-visible:outline-none focus-visible:border-[var(--primary-color)] focus-visible:shadow-[0_0_0_3px_var(--ui-focus-ring)] ${
                        sizeClasses[size] || ""
                    } ${openDropdown ? 'border-[var(--primary-color)] shadow-[0_0_0_3px_var(--ui-focus-ring)]' : ''} ${
                        disabled ? 'cursor-not-allowed bg-[var(--ui-surface-sunken)] text-[var(--ui-text-subtle)]' : ''
                    } ${error ? 'is-invalid' : ''} ${inputClassName}`}
                >
                    <span className="truncate text-xs text-[var(--ui-text)] font-medium">
                        {selectedOption.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 ml-1">
                        {!disabled && (
                            <button
                                type="button"
                                tabIndex={-1}
                                onClick={handleClear}
                                className="p-0.5 text-[var(--ui-text-subtle)] hover:text-rose-500 rounded transition-colors cursor-pointer"
                                title="Clear selection"
                            >
                                <FaTimes size={10} />
                            </button>
                        )}
                        <RiArrowDropDownLine
                            className={`shrink-0 text-lg text-[var(--ui-text-subtle)] transition-transform duration-200 ${
                                openDropdown ? 'rotate-180 text-[var(--primary-color)]' : ''
                            }`}
                        />
                    </div>
                </div>
            )}

            {openDropdown && !disabled && (
                <div
                    className={`absolute left-0 right-0 z-[100] w-full max-w-full border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-xl ${
                        showTop ? 'bottom-full mb-1' : 'top-full mt-1'
                    }`}
                    style={{ borderRadius: 'var(--ui-radius)' }}
                >
                    <ul ref={listRef} id={`${id}-options`} role="listbox" aria-label={translatedLabel || translatedPlaceholder} className="dropdownScrollbar max-h-36 w-full overflow-y-auto py-1 sm:max-h-48">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((option, index) => (
                                <li
                                    key={index}
                                    id={`${id}-option-${index}`}
                                    role="option"
                                    aria-selected={selectedOption?.value === option.value}
                                    className={`w-full cursor-pointer touch-manipulation truncate px-2.5 py-1.5 transition-colors duration-150 ${
                                        index === activeIndex
                                            ? "bg-[var(--primary-color)] text-[var(--ui-on-accent)] font-medium"
                                            : selectedOption && selectedOption.value === option.value
                                            ? "bg-[var(--primary-color-light)] font-medium text-[var(--primary-color)]"
                                            : "text-[var(--ui-text)] hover:bg-[var(--primary-color-light)]"
                                    }`}
                                    onClick={() => handleSelect(option)}
                                    onMouseDown={(e) => e.preventDefault()}
                                >
                                    {option.label}
                                </li>
                            ))
                        ) : (
                            <li className="w-full p-2 text-center text-[var(--ui-text-subtle)] text-xs">
                                No results found
                            </li>
                        )}
                    </ul>
                </div>
            )}
            {error && <p className="ui-error mt-0.5">{error}</p>}
        </div>
    );
};

export default SelectInput;

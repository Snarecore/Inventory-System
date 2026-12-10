import React, { useId, useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import { FaSearch, FaUserPlus, FaWalking, FaTimes } from "react-icons/fa";
import { FiChevronDown } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import TextInput from "@/components/form/TextInput";
import { focusAdjacentField } from "@/hooks/useFormKeyboardNavigation";
import type { PartyItem } from "@/types";
import { formatMoney } from "@/utils/formatters";

const WALK_IN_CUSTOMER: PartyItem = {
  id: 0,
  name: "Walk-in Customer",
  phone: "",
  address: "",
  type: "CUSTOMER",
};

export interface TradePartySelectorProps {
  partyType?: "customer" | "supplier";
  label?: string;
  required?: boolean;
  selectedParty: PartyItem | null;
  partyList: PartyItem[];
  onSelectParty: (party: PartyItem | null) => void;
  onOpenNewPartyModal?: () => void;
  allowWalkIn?: boolean;
  walkInName?: string;
  walkInPhone?: string;
  onChangeWalkInName?: (val: string) => void;
  onChangeWalkInPhone?: (val: string) => void;
  previousDue?: number | null;
  isLoadingDue?: boolean;
  /** Put the cursor in this field when the form opens (without popping the list open). */
  autoFocus?: boolean;
}

export const TradePartySelector: React.FC<TradePartySelectorProps> = ({
  partyType = "customer",
  label,
  required = true,
  selectedParty,
  partyList,
  onSelectParty,
  onOpenNewPartyModal,
  allowWalkIn = false,
  walkInName = "",
  walkInPhone = "",
  onChangeWalkInName,
  onChangeWalkInPhone,
  previousDue,
  isLoadingDue = false,
  autoFocus = false,
}) => {
  const { t } = useTranslation();
  const listId = useId();
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const selectionFocus = useRef<{ source: Element | null } | null>(null);
  // Programmatic focus (auto-focus on open) should not pop the dropdown over the form.
  const suppressOpenOnFocusRef = useRef(false);

  const rawLabel = label || (partyType === "customer" ? "Customer" : "Supplier");
  const displayLabel = t(rawLabel);
  const isWalkIn = Boolean(
    allowWalkIn &&
      selectedParty &&
      (selectedParty.id === 0 || selectedParty.name === "Walk-in Customer")
  );

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered List - instantaneous local search over party list
  const filteredParties = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return partyList.slice(0, 100);
    return partyList
      .filter((p) => {
        const name = String(p.name || p.partyName || p.customerName || "").toLowerCase();
        const phone = String(p.phone || p.partyPhone || p.customerPhone || p.mobile || "").toLowerCase();
        const address = String(p.address || p.partyAddress || p.customerAddress || "").toLowerCase();
        const email = String(p.email || "").toLowerCase();
        const username = String(p.username || "").toLowerCase();
        return (
          name.includes(q) ||
          phone.includes(q) ||
          email.includes(q) ||
          username.includes(q) ||
          address.includes(q)
        );
      })
      .slice(0, 100);
  }, [partyList, searchQuery]);

  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const safeHighlightedIndex = Math.min(highlightedIndex, Math.max(0, filteredParties.length - 1));
  const activeOptionId = isDropdownOpen && filteredParties.length && safeHighlightedIndex >= 0
    ? `${listId}-option-${safeHighlightedIndex}`
    : undefined;

  const hasSelection = Boolean(selectedParty);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the keyboard-highlighted party in view while up / down move through the list.
  useEffect(() => {
    if (!isDropdownOpen) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-party-index="${safeHighlightedIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [isDropdownOpen, safeHighlightedIndex]);

  // Auto-focus: on open, and whenever the field swaps between search input and selected
  // chip while nothing else holds focus (e.g. edit data hydrating, or the form being reset).
  const hasAutoFocusedRef = useRef(false);
  useEffect(() => {
    if (!autoFocus) return;
    const isFirstRun = !hasAutoFocusedRef.current;
    hasAutoFocusedRef.current = true;
    const active = document.activeElement;
    // First mount always takes focus (e.g. away from the sidebar link that opened the page).
    if (!isFirstRun && active && active !== document.body) return;
    if (hasSelection) {
      comboboxRef.current?.focus();
    } else if (inputRef.current) {
      suppressOpenOnFocusRef.current = true;
      inputRef.current.focus();
    }
  }, [autoFocus, hasSelection]);

  const handleClear = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onSelectParty(null);
    setSearchQuery("");
    setHighlightedIndex(0);
    setIsDropdownOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  };

  useLayoutEffect(() => {
    const selection = selectionFocus.current;
    if (!selection) return;
    selectionFocus.current = null;

    const chip = comboboxRef.current;
    if (!chip || (document.activeElement !== selection.source && document.activeElement !== document.body)) return;
    if (!focusAdjacentField(chip)) chip.focus();
  });

  const handleSelect = (party: PartyItem, keepCurrent = false) => {
    selectionFocus.current = { source: document.activeElement };
    if (!keepCurrent) onSelectParty(party);
    setIsDropdownOpen(false);
    setSearchQuery("");
    setHighlightedIndex(0);
  };

  return (
    <div
      className="relative"
      ref={containerRef}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsDropdownOpen(false);
      }}
      onKeyDown={(e) => {
        if (isDropdownOpen && e.key === "Escape") {
          e.preventDefault();
          (inputRef.current ?? comboboxRef.current)?.focus();
          setIsDropdownOpen(false);
        }
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <label className="ui-label block">
          {displayLabel} {required && <span className="text-[var(--ui-danger)]">*</span>}
        </label>
        <div className="flex items-center gap-1.5" data-nav-skip="true">
          {allowWalkIn && (
            <button
              type="button"
              onClick={() => {
                handleSelect(WALK_IN_CUSTOMER);
              }}
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-[var(--ui-radius-sm)] border transition-colors flex items-center gap-1 cursor-pointer ${
                isWalkIn
                  ? "bg-[var(--ui-success)] text-white border-[var(--ui-success)]"
                  : "text-[var(--ui-success-dark)] bg-[var(--ui-success-light)] hover:bg-[var(--ui-success-border)] border-[var(--ui-success-border)]"
              }`}
              title="Quick 1-click counter / walk-in customer"
            >
              <FaWalking size={10} />
              <span>{t("Walk-in")}</span>
            </button>
          )}
          {onOpenNewPartyModal && (
            <button
              type="button"
              onClick={onOpenNewPartyModal}
              className="text-[11px] font-bold text-[var(--primary-color)] flex items-center gap-1 cursor-pointer"
            >
              <FaUserPlus size={10} /> {t("+ New")}
            </button>
          )}
        </div>
      </div>

      {/* Main Trigger / Search Field */}
      {!selectedParty ? (
        <div
          onClick={() => {
            setIsDropdownOpen(true);
            inputRef.current?.focus();
          }}
          className={`flex items-center justify-between h-[var(--ui-control-h-sm)] px-2.5 py-1.5 border rounded-[var(--ui-radius)] bg-[var(--ui-surface-muted)]/50 focus-within:bg-[var(--ui-surface)] transition-colors focus-within:border-[var(--primary-color)] focus-within:shadow-[0_0_0_3px_var(--ui-focus-ring)] ${
            isDropdownOpen
              ? "border-[var(--primary-color)] shadow-[0_0_0_3px_var(--ui-focus-ring)] bg-[var(--ui-surface)]"
              : "border-[var(--ui-border-strong)]"
          }`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <FaSearch className="text-[var(--ui-text-subtle)] text-xs shrink-0" />
            <input
              ref={inputRef}
              type="text"
              data-form-nav="true"
              placeholder={t(partyType === "customer" ? "Select or search customer..." : "Select or search supplier...")}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHighlightedIndex(0);
                if (!isDropdownOpen) setIsDropdownOpen(true);
              }}
              onFocus={() => {
                if (suppressOpenOnFocusRef.current) {
                  suppressOpenOnFocusRef.current = false;
                  return;
                }
                setIsDropdownOpen(true);
                setHighlightedIndex(0);
              }}
              onBlur={() => {
                suppressOpenOnFocusRef.current = false;
              }}
              aria-expanded={isDropdownOpen}
              role="combobox"
              aria-label={displayLabel}
              aria-autocomplete="list"
              aria-required={required}
              aria-controls={isDropdownOpen ? listId : undefined}
              aria-activedescendant={activeOptionId}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.shiftKey) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  if (!isDropdownOpen) {
                    setIsDropdownOpen(true);
                    setHighlightedIndex(0);
                  } else {
                    setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(0, filteredParties.length - 1)));
                  }
                } else if (e.key === "ArrowUp") {
                  // With the list closed, ↑ falls through to form navigation.
                  if (!isDropdownOpen) return;
                  e.preventDefault();
                  setHighlightedIndex((prev) => Math.max(prev - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (e.repeat) return;
                  if (!isDropdownOpen) {
                    setIsDropdownOpen(true);
                    setHighlightedIndex(0);
                  } else {
                    const party = filteredParties[safeHighlightedIndex];
                    if (party) handleSelect(party);
                  }
                }
              }}
              className="w-full bg-transparent outline-none text-[length:var(--ui-font-size-sm)] placeholder:text-[var(--ui-text-subtle)] text-[var(--ui-text)] font-normal cursor-text min-w-0"
            />
          </div>
          <FiChevronDown
            className={`text-[var(--ui-text-muted)] text-xs ml-1 shrink-0 transition-transform duration-200 cursor-pointer ${
              isDropdownOpen ? "rotate-180 text-[var(--primary-color)]" : ""
            }`}
            size={14}
            onClick={(e) => {
              e.stopPropagation();
              setIsDropdownOpen((prev) => !prev);
              inputRef.current?.focus();
            }}
          />
        </div>
      ) : (
        <div
          ref={comboboxRef}
          role="combobox"
          aria-label={displayLabel}
          aria-expanded={isDropdownOpen}
          aria-haspopup="listbox"
          aria-required={required}
          aria-controls={isDropdownOpen ? listId : undefined}
          aria-activedescendant={activeOptionId}
          tabIndex={0}
          data-form-nav="true"
          onClick={() => setIsDropdownOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.shiftKey) return;
            if (e.key === "Backspace" || e.key === "Delete") {
              e.preventDefault();
              handleClear();
            } else if (!isDropdownOpen && (e.key === "Enter" || e.key === " " || (e.altKey && e.key === "ArrowDown"))) {
              e.preventDefault();
              if (e.repeat) return;
              setHighlightedIndex(filteredParties.findIndex((party) => (
                selectedParty.id != null ? party.id === selectedParty.id : party.name === selectedParty.name
              )));
              setIsDropdownOpen(true);
            } else if (isDropdownOpen && e.key === " ") {
              e.preventDefault();
              setIsDropdownOpen(false);
            } else if (isDropdownOpen && e.key === "ArrowDown") {
              e.preventDefault();
              setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(0, filteredParties.length - 1)));
            } else if (isDropdownOpen && e.key === "ArrowUp") {
              e.preventDefault();
              setHighlightedIndex((prev) => Math.max(prev - 1, 0));
            } else if (isDropdownOpen && e.key === "Enter") {
              e.preventDefault();
              if (!e.repeat) {
                const party = filteredParties[safeHighlightedIndex] ?? selectedParty;
                const unchanged = party === selectedParty || (party.id != null && party.id === selectedParty.id);
                handleSelect(party, unchanged);
              }
            }
          }}
          className={`flex items-center justify-between h-[var(--ui-control-h-sm)] px-2.5 py-1.5 border rounded-[var(--ui-radius)] bg-[var(--ui-surface-muted)]/50 hover:bg-[var(--ui-surface)] cursor-pointer text-[length:var(--ui-font-size-sm)] transition-colors focus:outline-none focus:border-[var(--primary-color)] focus:shadow-[0_0_0_3px_var(--ui-focus-ring)] focus-visible:outline-none focus-visible:border-[var(--primary-color)] focus-visible:shadow-[0_0_0_3px_var(--ui-focus-ring)] ${
            isDropdownOpen ? "border-[var(--primary-color)] shadow-[0_0_0_3px_var(--ui-focus-ring)]" : ""
          } ${
            isWalkIn ? "border-[var(--ui-success-border)] bg-[var(--ui-success-light)]/30" : "border-[var(--ui-border-strong)]"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            {isWalkIn ? (
              <span className="font-bold text-[var(--ui-success-dark)] flex items-center gap-1 truncate">
                <FaWalking size={12} className="text-[var(--ui-success-dark)] shrink-0" />
                {t("Walk-in Customer")} {walkInName ? `(${walkInName})` : `(${t("Counter Sale")})`}
              </span>
            ) : (
              <>
                <span className="font-bold text-[var(--ui-text)] truncate">
                  {selectedParty.name}
                </span>
                {selectedParty.phone && (
                  <span className="text-[11px] text-[var(--ui-text)] shrink-0">
                    ({selectedParty.phone})
                  </span>
                )}
                {selectedParty.address && (
                  <span className="text-[11px] text-[var(--ui-text)] truncate">
                    - {selectedParty.address}
                  </span>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0 ml-1">
            <button
              type="button"
              tabIndex={-1}
              onClick={handleClear}
              className="p-1 text-[var(--ui-text-subtle)] hover:text-rose-600 rounded transition-colors cursor-pointer"
              title="Clear selection"
            >
              <FaTimes size={11} />
            </button>
            <FiChevronDown
              className={`text-[var(--ui-text-muted)] text-xs transition-transform duration-200 ${
                isDropdownOpen ? "rotate-180 text-[var(--primary-color)]" : ""
              }`}
              size={14}
            />
          </div>
        </div>
      )}


      {/* Optional Walk-in Inputs */}
      {isWalkIn && (
        <div className="mt-1 grid grid-cols-2 gap-1.5 p-1 bg-[var(--ui-success-light)]/70 border border-[var(--ui-success-border)] rounded-[var(--ui-radius)]">
          <TextInput
            placeholder="Name (Optional)"
            value={walkInName}
            onChange={(val) => onChangeWalkInName?.(val)}
            wrapperClass="ui-control-xs focus-within:!border-[var(--ui-success)] focus-within:!shadow-[0_0_0_3px_color-mix(in_srgb,var(--ui-success)_18%,transparent)]"
            inputClass="font-medium text-[var(--ui-text)]"
          />
          <TextInput
            placeholder="Phone (Optional)"
            value={walkInPhone}
            onChange={(val) => onChangeWalkInPhone?.(val)}
            wrapperClass="ui-control-xs focus-within:!border-[var(--ui-success)] focus-within:!shadow-[0_0_0_3px_color-mix(in_srgb,var(--ui-success)_18%,transparent)]"
            inputClass="font-medium text-[var(--ui-text)]"
          />
        </div>
      )}

      {/* Dropdown Panel */}
      {isDropdownOpen && (
        <div data-nav-skip="true" className="absolute left-0 right-0 sm:right-auto sm:w-96 max-w-[calc(100vw-32px)] mt-1 bg-[var(--ui-surface)] rounded-[var(--ui-radius)] shadow-[var(--ui-shadow-popover)] border border-[var(--ui-border)] p-1.5 z-50">
          {/* Quick Walk-in Option inside dropdown for Customer */}
          {allowWalkIn && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                handleSelect(WALK_IN_CUSTOMER);
              }}
              className="w-full text-left px-2 py-1 mb-1 bg-[var(--ui-success-light)] hover:bg-[var(--ui-success-border)]/80 border border-[var(--ui-success-border)] rounded-[var(--ui-radius-sm)] cursor-pointer transition-colors flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--ui-success)] text-white flex items-center justify-center shrink-0 text-[10px]">
                  <FaWalking size={10} />
                </span>
                <span className="flex flex-col">
                  <span className="font-bold text-[var(--ui-success-dark)] text-[11px] leading-tight">
                    Walk-in Customer
                  </span>
                  <span className="text-[10px] text-[var(--ui-success-dark)] leading-tight">
                    Quick counter sale
                  </span>
                </span>
              </span>
              <span className="text-[10px] font-bold text-[var(--ui-success-dark)] bg-[var(--ui-surface)] px-1.5 py-0.5 rounded-[var(--ui-radius-sm)] border border-[var(--ui-success-border)] shadow-[var(--ui-shadow-control)]">
                Select
              </span>
            </button>
          )}

          <div id={listId} ref={listRef} role="listbox" aria-label={displayLabel} className="max-h-64 overflow-y-auto divide-y divide-[var(--ui-border)]">
            {filteredParties.length > 0 ? (
              filteredParties.map((p, idx) => {
                const partyKey = p.id ?? p.name;
                const balance = p.openingBalance ?? p.balance ?? 0;
                return (
                  <div
                    key={partyKey}
                    id={`${listId}-option-${idx}`}
                    role="option"
                    aria-selected={hasSelection && selectedParty?.id === p.id}
                    data-party-index={idx}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      handleSelect(p);
                    }}
                    className={`p-2 cursor-pointer rounded-[var(--ui-radius-sm)] transition-colors text-xs flex justify-between items-center ${
                      idx === safeHighlightedIndex
                        ? "bg-[var(--primary-color-light)] ring-1 ring-[var(--primary-color)] font-medium"
                        : "hover:bg-[var(--primary-color-light)]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="font-semibold text-[var(--ui-text)] shrink-0">{p.name}</span>
                      {p.phone && (
                        <span className="text-[11px] text-[var(--ui-text)] shrink-0">({p.phone})</span>
                      )}
                      {p.address && (
                        <span className="text-[11px] text-[var(--ui-text-subtle)] truncate">
                          - {p.address}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-3 text-center text-[var(--ui-text-subtle)] text-xs">
                No {displayLabel.toLowerCase()} found
              </div>
            )}
          </div>

          {/* Add New Party Action Button */}
          {onOpenNewPartyModal && searchQuery.trim() && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                (inputRef.current ?? comboboxRef.current)?.focus();
                onOpenNewPartyModal();
                setIsDropdownOpen(false);
              }}
              className="w-full text-left mt-1.5 p-2 bg-[var(--primary-color-light)] hover:bg-[var(--primary-color-muted)] border border-[var(--primary-color-muted)] rounded-[var(--ui-radius-sm)] cursor-pointer text-xs flex items-center justify-between text-[var(--primary-color)] font-bold transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                <FaUserPlus size={11} /> Add "{searchQuery}" as New {displayLabel}
              </span>
              <span className="text-[10px] bg-[var(--ui-surface)] px-1.5 py-0.5 rounded-[var(--ui-radius-sm)] border border-[var(--primary-color-muted)] shrink-0">
                + Add
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default TradePartySelector;

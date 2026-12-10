import React, { useState, useMemo, useRef } from "react";
import { Modal } from "@/components/common";
import { formatMoney } from "@/utils/formatters";
import type { BankAccountItem, MfsUserItem } from "@/types";
import { FaLandmark, FaMobileAlt, FaSearch, FaCheckCircle, FaTimes } from "react-icons/fa";

interface AccountPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "BANK" | "MFS";
  banks: BankAccountItem[];
  wallets: MfsUserItem[];
  selectedBankId?: number | null;
  selectedWalletId?: number | null;
  onSelectBank: (bank: BankAccountItem) => void;
  onSelectWallet: (wallet: MfsUserItem) => void;
}

export const AccountPickerModal: React.FC<AccountPickerModalProps> = ({
  isOpen,
  onClose,
  type,
  banks,
  wallets,
  selectedBankId,
  selectedWalletId,
  onSelectBank,
  onSelectWallet,
}) => {
  const [search, setSearch] = useState("");
  const advanceOnCloseRef = useRef(false);

  const filteredBanks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const active = banks.filter((b) => b.status.toLowerCase() === "active");
    if (!q) return active;
    return active.filter(
      (b) =>
        b.bankName.toLowerCase().includes(q) ||
        b.accountNo.toLowerCase().includes(q) ||
        (b.branchName && b.branchName.toLowerCase().includes(q))
    );
  }, [banks, search]);

  const filteredWallets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const active = wallets.filter((w) => w.status.toLowerCase() === "active");
    if (!q) return active;
    return active.filter(
      (w) =>
        w.method.toLowerCase().includes(q) ||
        w.phoneNumber.toLowerCase().includes(q) ||
        (w.name && w.name.toLowerCase().includes(q))
    );
  }, [wallets, search]);

  const title = type === "BANK" ? "Select Bank Account" : "Select MFS Wallet";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} width="w-full max-w-lg" advanceOnCloseRef={advanceOnCloseRef}>
      <div className="flex flex-col gap-3 py-1">
        {/* Search Input */}
        <div className="relative">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-subtle)] text-xs" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              type === "BANK"
                ? "Search bank name, account number..."
                : "Search bKash, Nagad, mobile number..."
            }
            className="w-full pl-9 pr-9 py-2.5 text-xs border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] rounded-xl focus:outline-none focus:border-[var(--color-primary)] transition-colors focus:ring-2 focus:ring-[var(--color-primary)]/20"
          />
          {search && (
            <button
              type="button"
              data-nav-skip="true"
              onClick={() => setSearch("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-subtle)] hover:text-[var(--ui-text)] cursor-pointer"
            >
              <FaTimes className="text-xs" />
            </button>
          )}
        </div>

        {/* List of Accounts */}
        <div className="max-h-[380px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {type === "BANK" ? (
            filteredBanks.length === 0 ? (
              <div className="text-center py-10 text-xs text-[var(--ui-text-subtle)] flex flex-col items-center gap-1.5">
                <FaLandmark className="text-2xl opacity-40" />
                <span>{search ? `No bank account matching "${search}"` : "No active bank accounts found."}</span>
              </div>
            ) : (
              filteredBanks.map((b) => {
                const isSelected = b.bankId === selectedBankId;
                return (
                  <button
                    type="button"
                    key={b.bankId}
                    onClick={() => {
                      advanceOnCloseRef.current = true;
                      onSelectBank(b);
                      onClose();
                    }}
                    className={`flex w-full text-left items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-[var(--color-primary)] bg-sky-50/70 dark:bg-sky-950/40 ring-1 ring-[var(--color-primary)] shadow-xs"
                        : "border-gray-200 dark:border-[var(--ui-border)] bg-white dark:bg-[var(--ui-surface)] hover:border-gray-300 dark:hover:border-[var(--ui-border-strong)] hover:bg-gray-50/80 dark:hover:bg-[var(--ui-surface-muted)]"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected ? "bg-[var(--color-primary)] text-white" : "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300"
                        }`}
                      >
                        <FaLandmark className="text-sm" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-xs font-bold text-[var(--ui-text)] truncate">
                          {b.bankName}
                        </span>
                        <span className="text-[11px] text-[var(--ui-text-muted)] truncate mt-0.5">
                          A/C: <span className="font-bold text-[var(--ui-text)]">{b.accountNo}</span>
                          {b.branchName ? ` · ${b.branchName}` : ""}
                        </span>
                      </span>
                    </span>
                    <span className="text-right shrink-0 ml-3">
                      <span className="text-xs sm:text-sm font-bold text-[var(--ui-text)]">
                        ৳ {formatMoney(b.currentBalance)}
                      </span>
                      <span className="text-[10px] text-[var(--ui-text-subtle)] font-medium mt-0.5">Available Balance</span>
                    </span>
                  </button>
                );
              })
            )
          ) : filteredWallets.length === 0 ? (
            <div className="text-center py-10 text-xs text-[var(--ui-text-subtle)] font-medium flex flex-col items-center gap-1.5">
              <FaMobileAlt className="text-2xl opacity-40" />
              <span>{search ? `No MFS wallet matching "${search}"` : "No active MFS wallets found."}</span>
            </div>
          ) : (
            filteredWallets.map((w) => {
              const isSelected = w.id === selectedWalletId;
              const upperMethod = w.method.toUpperCase();
              const badgeStyle = upperMethod.includes("BKASH")
                ? "bg-pink-100 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300"
                : upperMethod.includes("NAGAD")
                ? "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                : upperMethod.includes("ROCKET")
                ? "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300"
                : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300";

              return (
                <button
                  type="button"
                  key={w.id}
                  onClick={() => {
                    advanceOnCloseRef.current = true;
                    onSelectWallet(w);
                    onClose();
                  }}
                  className={`flex w-full text-left items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? "border-[var(--color-primary)] bg-sky-50/70 dark:bg-sky-950/40 ring-1 ring-[var(--color-primary)] shadow-xs"
                      : "border-gray-200 dark:border-[var(--ui-border)] bg-white dark:bg-[var(--ui-surface)] hover:border-gray-300 dark:hover:border-[var(--ui-border-strong)] hover:bg-gray-50/80 dark:hover:bg-[var(--ui-surface-muted)]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${badgeStyle}`}>
                      <FaMobileAlt className="text-sm" />
                    </span>
                    <span className="min-w-0">
                      <span className="text-xs font-bold text-[var(--ui-text)] truncate flex items-center gap-1.5">
                        <span>{w.method}</span>
                        {w.name && <span className="text-[var(--ui-text-muted)] font-normal">({w.name})</span>}
                        {isSelected && <FaCheckCircle className="text-[var(--color-primary)] dark:text-sky-400 text-xs" />}
                      </span>
                      <span className="text-[11px] text-[var(--ui-text-muted)] font-medium truncate mt-0.5">
                        {w.phoneNumber}
                      </span>
                    </span>
                  </span>
                  <span className="text-right shrink-0 ml-3">
                    <span className="text-xs sm:text-sm font-bold text-[var(--ui-text)]">
                      ৳ {formatMoney(w.currentBalance)}
                    </span>
                    <span className="text-[10px] text-[var(--ui-text-subtle)] font-medium mt-0.5">Available Balance</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};

export default AccountPickerModal;

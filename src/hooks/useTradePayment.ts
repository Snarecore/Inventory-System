import { useState, useCallback, useEffect, useRef } from "react";
import { showErrorToast } from "@/utils/toast-utils";

export interface TradePaymentAccount {
  id?: string | number;
  bankId?: string | number;
  mfsId?: string | number;
  name?: string;
  bankName?: string;
  mfsName?: string;
  method?: string;
  accountNo?: string;
  bankAccountName?: string;
  branchName?: string;
  phoneNumber?: string;
  mfsPhone?: string;
  phone?: string;
}

export interface UseTradePaymentOptions {
  grandTotal: number;
  registeredBankAccounts: TradePaymentAccount[];
  registeredMfsAccounts: TradePaymentAccount[];
  initialCash?: string;
  initialBank?: string;
  initialMfs?: string;
  autoSyncCashWithTotal?: boolean;
}

export interface TradePaymentInitData {
  cashAmount?: string | number;
  bankAmount?: string | number;
  mfsAmount?: string | number;
  selectedBankId?: string;
  selectedMfsId?: string;
  bankName?: string;
  accountNo?: string;
  bankRef?: string;
  mfsName?: string;
  mfsPhone?: string;
}

export const useTradePayment = ({
  grandTotal,
  registeredBankAccounts,
  registeredMfsAccounts,
  initialCash = "",
  initialBank = "",
  initialMfs = "",
  autoSyncCashWithTotal = true,
}: UseTradePaymentOptions) => {
  const [cashAmount, setCashAmount] = useState<string>(initialCash);
  const [bankAmount, setBankAmount] = useState<string>(initialBank);
  const [mfsAmount, setMfsAmount] = useState<string>(initialMfs);
  const [cashGiven, setCashGiven] = useState<string>("");

  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [accountNo, setAccountNo] = useState<string>("");
  const [bankRef, setBankRef] = useState<string>("");

  const [selectedMfsId, setSelectedMfsId] = useState<string>("");
  const [mfsName, setMfsName] = useState<string>("");
  const [mfsPhone, setMfsPhone] = useState<string>("");

  // Cash starts as "auto": it holds whatever the card / MFS amounts leave of the total.
  // Once the user types a cash amount it becomes "manual" and is never rewritten by
  // card / MFS changes, so a short payment shows as Outstanding until card / MFS cover it.
  const cashManualRef = useRef(false);

  // Numeric computations
  const numCash = Math.max(0, Number(cashAmount) || 0);
  const numBank = Math.max(0, Number(bankAmount) || 0);
  const numMfs = Math.max(0, Number(mfsAmount) || 0);

  const totalPaid = numCash + numBank + numMfs;
  const dueAmount = Math.max(0, grandTotal - totalPaid);

  const givenCash = Number(cashGiven) || 0;
  const changeReturnAmount = givenCash > numCash && numCash > 0 ? givenCash - numCash : 0;

  // Normalize / cap value helper
  const normalizePaymentValue = useCallback((val: string, max: number): string => {
    if (!val || val === "") return "";
    const num = Number(val);
    if (isNaN(num)) return "";
    if (num < 0) return "0";
    if (num > max) return String(max);
    return val;
  }, []);

  const roundMoney = (n: number) => Math.round(n * 100) / 100;

  // Auto cash = whatever card + MFS leave of the total.
  const syncAutoCash = useCallback(
    (card: number, mfs: number) => {
      const remainingCash = roundMoney(Math.max(0, grandTotal - card - mfs));
      setCashAmount(remainingCash > 0 ? String(remainingCash) : "0");
    },
    [grandTotal]
  );

  // Amount box text for card / MFS: empty instead of "0" so the box shows its placeholder.
  const toOptionalAmount = (n: number) => (n > 0 ? String(roundMoney(n)) : "");

  /**
   * Re-balancing rule shared by all three boxes: the box being edited wins. It may hold up to the
   * whole bill, and whatever the three boxes would then pay above the bill is taken back from the
   * other boxes in the given order. So a wrong amount can be corrected from any box (e.g. go back to
   * Cash and type the real figure) and the total paid still never exceeds the bill.
   */
  const takeBackExcess = (excess: number, amounts: number[]): number[] => {
    let left = roundMoney(excess);
    return amounts.map((amt) => {
      if (left <= 0) return amt;
      const cut = Math.min(amt, left);
      left = roundMoney(left - cut);
      return roundMoney(amt - cut);
    });
  };

  // Card / Bank amount. Auto cash: cash is simply what card + MFS leave. Typed cash: card takes its
  // share from cash first, then from MFS.
  const handleBankAmountChange = useCallback(
    (rawVal: string) => {
      if (!selectedBankId) {
        showErrorToast("Please select a bank first before entering card/bank amount");
        return;
      }
      const normalized = normalizePaymentValue(rawVal, grandTotal);
      const card = Number(normalized) || 0;
      setBankAmount(normalized);

      const currentMfs = Number(mfsAmount) || 0;
      if (!cashManualRef.current) {
        const [mfs] = takeBackExcess(card + currentMfs - grandTotal, [currentMfs]);
        if (mfs !== currentMfs) setMfsAmount(toOptionalAmount(mfs));
        syncAutoCash(card, mfs);
        return;
      }
      const currentCash = Number(cashAmount) || 0;
      const [cash, mfs] = takeBackExcess(card + currentCash + currentMfs - grandTotal, [currentCash, currentMfs]);
      if (cash !== currentCash) setCashAmount(String(cash));
      if (mfs !== currentMfs) setMfsAmount(toOptionalAmount(mfs));
    },
    [selectedBankId, mfsAmount, cashAmount, grandTotal, normalizePaymentValue, syncAutoCash]
  );

  // MFS amount: same rules as card (takes its share from cash first, then from card).
  const handleMfsAmountChange = useCallback(
    (rawVal: string) => {
      if (!selectedMfsId) {
        showErrorToast("Please select an MFS provider first before entering MFS amount");
        return;
      }
      const normalized = normalizePaymentValue(rawVal, grandTotal);
      const mfs = Number(normalized) || 0;
      setMfsAmount(normalized);

      const currentCard = Number(bankAmount) || 0;
      if (!cashManualRef.current) {
        const [card] = takeBackExcess(mfs + currentCard - grandTotal, [currentCard]);
        if (card !== currentCard) setBankAmount(toOptionalAmount(card));
        syncAutoCash(card, mfs);
        return;
      }
      const currentCash = Number(cashAmount) || 0;
      const [cash, card] = takeBackExcess(mfs + currentCash + currentCard - grandTotal, [currentCash, currentCard]);
      if (cash !== currentCash) setCashAmount(String(cash));
      if (card !== currentCard) setBankAmount(toOptionalAmount(card));
    },
    [selectedMfsId, bankAmount, cashAmount, grandTotal, normalizePaymentValue, syncAutoCash]
  );

  // Typed cash: kept exactly as entered (up to the whole bill). Anything it pushes above the bill
  // comes off MFS first, then card; anything it leaves unpaid shows as Outstanding.
  const handleCashAmountChange = useCallback(
    (rawVal: string) => {
      cashManualRef.current = true;
      const normalized = normalizePaymentValue(rawVal, grandTotal);
      const cash = Number(normalized) || 0;
      setCashAmount(normalized);

      const currentCard = Number(bankAmount) || 0;
      const currentMfs = Number(mfsAmount) || 0;
      const [mfs, card] = takeBackExcess(cash + currentCard + currentMfs - grandTotal, [currentMfs, currentCard]);
      if (mfs !== currentMfs) setMfsAmount(toOptionalAmount(mfs));
      if (card !== currentCard) setBankAmount(toOptionalAmount(card));
    },
    [bankAmount, mfsAmount, grandTotal, normalizePaymentValue]
  );

  // Auto-sync cash with grandTotal when grandTotal changes (if no bank/mfs used or auto-sync enabled)
  useEffect(() => {
    if (!autoSyncCashWithTotal) return;

    const currentCard = Number(bankAmount) || 0;
    const currentMfs = Number(mfsAmount) || 0;

    // Typed cash stays; it is only trimmed when the bill shrinks below what is already paid.
    if (cashManualRef.current) {
      const maxCash = roundMoney(Math.max(0, grandTotal - currentCard - currentMfs));
      const currentCash = Number(cashAmount) || 0;
      if (currentCash > maxCash) setCashAmount(String(maxCash));
      return;
    }

    if (currentCard === 0 && currentMfs === 0) {
      if (grandTotal > 0) {
        setCashAmount(String(grandTotal));
      } else {
        setCashAmount("");
      }
    } else {
      const remainingCash = Math.max(0, grandTotal - currentCard - currentMfs);
      setCashAmount(remainingCash > 0 ? String(Math.round(remainingCash * 100) / 100) : "0");
    }
  }, [grandTotal, autoSyncCashWithTotal]);

  // Bank selection
  const handleSelectBank = useCallback(
    (bankId: string) => {
      setSelectedBankId(bankId);
      const found = registeredBankAccounts.find(
        (b) => String(b.bankId ?? b.id) === String(bankId)
      );
      if (found) {
        setBankName(found.bankName || "");
        setAccountNo(found.accountNo || "");
        setBankRef(found.bankAccountName || "");
      } else {
        setBankName("");
        setAccountNo("");
        setBankRef("");
        if (bankAmount) {
          setBankAmount("");
          if (!cashManualRef.current) syncAutoCash(0, Number(mfsAmount) || 0);
        }
      }
    },
    [registeredBankAccounts, bankAmount, mfsAmount, syncAutoCash]
  );

  // MFS selection
  const handleSelectMfs = useCallback(
    (mfsId: string) => {
      setSelectedMfsId(mfsId);
      const found = registeredMfsAccounts.find(
        (m) => String(m.id ?? m.mfsId ?? "") === String(mfsId)
      );
      if (found) {
        setMfsName(found.name || found.method || "MFS");
        setMfsPhone(found.phoneNumber || "");
      } else {
        setMfsName("");
        setMfsPhone("");
        if (mfsAmount) {
          setMfsAmount("");
          if (!cashManualRef.current) syncAutoCash(Number(bankAmount) || 0, 0);
        }
      }
    },
    [registeredMfsAccounts, mfsAmount, bankAmount, syncAutoCash]
  );

  // Quick Action Presets
  const handlePayFullCash = useCallback(() => {
    cashManualRef.current = false;
    setCashAmount(grandTotal > 0 ? String(grandTotal) : "");
    setBankAmount("");
    setMfsAmount("");
  }, [grandTotal]);

  const isAccountActive = (acc: TradePaymentAccount) => {
    const s = String((acc as any)?.status ?? "").toLowerCase().trim();
    return s === "active" || s === "1" || s === "y" || s === "true" || !s;
  };

  const handlePayFullBank = useCallback(() => {
    if (!selectedBankId) {
      const firstBank = registeredBankAccounts.find(isAccountActive);
      if (firstBank) {
        const bId = String(firstBank.bankId ?? firstBank.id ?? "");
        handleSelectBank(bId);
      } else {
        showErrorToast("Please select / register an active bank account first");
        return;
      }
    }
    cashManualRef.current = false;
    setBankAmount(grandTotal > 0 ? String(grandTotal) : "");
    setCashAmount("0");
    setMfsAmount("");
  }, [selectedBankId, registeredBankAccounts, grandTotal, handleSelectBank]);

  const handlePayFullMfs = useCallback(() => {
    if (!selectedMfsId) {
      const firstMfs = registeredMfsAccounts.find(isAccountActive);
      if (firstMfs) {
        const mId = String(firstMfs.id ?? firstMfs.mfsId ?? "");
        handleSelectMfs(mId);
      } else {
        showErrorToast("Please select / register an active MFS account first");
        return;
      }
    }
    cashManualRef.current = false;
    setMfsAmount(grandTotal > 0 ? String(grandTotal) : "");
    setCashAmount("0");
    setBankAmount("");
  }, [selectedMfsId, registeredMfsAccounts, grandTotal, handleSelectMfs]);

  const handlePayFullCredit = useCallback(() => {
    // Credit = nothing collected now; keep cash at 0 instead of letting card / MFS edits refill it.
    cashManualRef.current = true;
    setCashAmount("0");
    setBankAmount("");
    setMfsAmount("");
    setCashGiven("");
  }, []);

  const resetPayment = useCallback(() => {
    cashManualRef.current = false;
    setCashAmount("");
    setBankAmount("");
    setMfsAmount("");
    setCashGiven("");
    setSelectedBankId("");
    setSelectedMfsId("");
    setBankName("");
    setAccountNo("");
    setBankRef("");
    setMfsName("");
    setMfsPhone("");
  }, []);

  const initializePayment = useCallback((data: TradePaymentInitData) => {
    // Saved payments (edit mode) are kept exactly as stored.
    if (data.cashAmount !== undefined) cashManualRef.current = true;
    if (data.cashAmount !== undefined) setCashAmount(String(data.cashAmount || "0"));
    if (data.bankAmount !== undefined) setBankAmount(String(data.bankAmount || "0"));
    if (data.mfsAmount !== undefined) setMfsAmount(String(data.mfsAmount || "0"));
    if (data.selectedBankId !== undefined) setSelectedBankId(String(data.selectedBankId || ""));
    if (data.selectedMfsId !== undefined) setSelectedMfsId(String(data.selectedMfsId || ""));
    if (data.bankName !== undefined) setBankName(data.bankName);
    if (data.accountNo !== undefined) setAccountNo(data.accountNo);
    if (data.bankRef !== undefined) setBankRef(data.bankRef);
    if (data.mfsName !== undefined) setMfsName(data.mfsName);
    if (data.mfsPhone !== undefined) setMfsPhone(data.mfsPhone);
  }, []);

  return {
    cashAmount,
    setCashAmount,
    bankAmount,
    setBankAmount,
    mfsAmount,
    setMfsAmount,
    cashGiven,
    setCashGiven,
    selectedBankId,
    setSelectedBankId,
    selectedMfsId,
    setSelectedMfsId,
    bankName,
    setBankName,
    accountNo,
    setAccountNo,
    bankRef,
    setBankRef,
    mfsName,
    setMfsName,
    mfsPhone,
    setMfsPhone,
    numCash,
    numBank,
    numMfs,
    totalPaid,
    dueAmount,
    changeReturnAmount,
    handleSelectBank,
    handleSelectMfs,
    handlePayFullCash,
    handlePayFullBank,
    handlePayFullMfs,
    handlePayFullCredit,
    handleCashAmountChange,
    handleBankAmountChange,
    handleMfsAmountChange,
    resetPayment,
    initializePayment,
  };
};

export type UseTradePaymentReturn = ReturnType<typeof useTradePayment>;

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import type { ProductItem } from "@/types";
import { showErrorToast } from "@/utils/toast-utils";
import { useDebounce } from "@/hooks/useDebounce";

export interface UseTradeProductSearchOptions {
  allProducts: ProductItem[];
  mode?: "sale" | "purchase";
  onAddProduct: (product: ProductItem) => void;
  onToggleProduct?: (product: ProductItem) => void;
  maxResults?: number;
}

export const useTradeProductSearch = ({
  allProducts,
  mode = "sale",
  onAddProduct,
  onToggleProduct,
  maxResults,
}: UseTradeProductSearchOptions) => {
  const [searchQuery, setSearchQuery] = useState<string>("");
  const debouncedSearch = useDebounce(searchQuery, 150);
  const [barcodeInput, setBarcodeInput] = useState<string>("");
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const searchRef = useRef<HTMLDivElement>(null);
  // Scanners type the code then send Enter. When the code alone already added the product,
  // that trailing Enter must not be treated as "leave the search field".
  const lastAutoAddAtRef = useRef(0);
  // Keyboard highlight inside the results list (up / down move it, Enter picks it).
  // -1 = nothing highlighted yet, so the first Down lands on the first product instead of the second.
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  // True once the user moved the highlight with the arrows for the current query.
  const highlightMovedRef = useRef(false);
  // Whenever the list closes (Okay button, outside click, Escape...), forget the old highlight
  // so reopening it never lets a stray Enter toggle a product.
  const [prevDropdownOpen, setPrevDropdownOpen] = useState(isDropdownOpen);
  if (prevDropdownOpen !== isDropdownOpen) {
    setPrevDropdownOpen(isDropdownOpen);
    if (!isDropdownOpen) setHighlightedIndex(-1);
  }
  useEffect(() => {
    if (!isDropdownOpen) highlightMovedRef.current = false;
  }, [isDropdownOpen]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered Products for Search Dropdown (Instant O(N) in-memory filter)
  const filteredProducts = useMemo(() => {
    const baseProducts =
      mode === "sale"
        ? allProducts.filter((p) => Number(p.quantity ?? 0) > 0)
        : allProducts;

    const q = searchQuery.toLowerCase().trim();
    if (!q) {
      return typeof maxResults === "number" && maxResults > 0
        ? baseProducts.slice(0, maxResults)
        : baseProducts;
    }
    const matched = baseProducts.filter((p) => {
      const name = String(p.name || p.productName || (p as any).product_name || "").toLowerCase();
      const code = String(p.productCode || p.pcode || (p as any).product_code || "").toLowerCase();
      const barcode = String(p.barcode || "").toLowerCase();
      const sku = String((p as any).sku || "").toLowerCase();
      const category = String(p.category || (p as any).categoryName || "").toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        barcode.includes(q) ||
        sku.includes(q) ||
        category.includes(q)
      );
    });
    return typeof maxResults === "number" && maxResults > 0
      ? matched.slice(0, maxResults)
      : matched;
  }, [allProducts, mode, searchQuery, maxResults]);

  // Find Product STRICTLY By barcode or pcode
  const findProductByBarcode = useCallback(
    (query: string): ProductItem | undefined => {
      const code = query.trim().toLowerCase();
      if (!code) return undefined;

      return allProducts.find((p) => {
        const barcode = String(p.barcode || "").trim().toLowerCase();
        const pcode = String(p.pcode || p.productCode || (p as any).product_code || "").trim().toLowerCase();
        return Boolean((barcode && barcode === code) || (pcode && pcode === code));
      });
    },
    [allProducts]
  );

  // Find Product strictly by exact name
  const findProductByName = useCallback(
    (query: string): ProductItem | undefined => {
      const name = query.trim().toLowerCase();
      if (!name) return undefined;

      return allProducts.find((p) => {
        const pName = String(p.name || p.productName || (p as any).product_name || "").trim().toLowerCase();
        return pName === name;
      });
    },
    [allProducts]
  );

  // Process barcode match
  const processBarcodeMatch = useCallback(
    (codeToSearch: string) => {
      const trimmed = codeToSearch.trim();
      if (!trimmed) return false;

      const found = findProductByBarcode(trimmed);
      if (found) {
        const stock = Number(found.quantity ?? found.stock ?? 0);
        if (mode === "sale" && stock <= 0) {
          showErrorToast(`Product "${found.name || "Product"}" is out of stock (Stock: 0)`);
          setBarcodeInput("");
          return true;
        }
        onAddProduct(found);
        setBarcodeInput("");
        return true;
      }
      return false;
    },
    [findProductByBarcode, mode, onAddProduct]
  );

  // Barcode Input Change Handler (Auto-detects exact barcode or pcode match)
  const handleBarcodeChange = useCallback(
    (val: string) => {
      setBarcodeInput(val);
      const trimmed = val.trim();
      if (!trimmed) return;

      const matched = allProducts.find((p) => {
        const barcode = String(p.barcode || "").trim().toLowerCase();
        const pcode = String(p.productCode || p.pcode || "").trim().toLowerCase();
        return Boolean(
          (barcode && barcode === trimmed.toLowerCase()) ||
          (pcode && pcode === trimmed.toLowerCase())
        );
      });

      if (matched) {
        const stock = Number(matched.quantity ?? matched.stock ?? 0);
        if (mode === "sale" && stock <= 0) {
          showErrorToast(`Product "${matched.name || "Product"}" is out of stock (Stock: 0)`);
          setBarcodeInput("");
          return;
        }
        onAddProduct(matched);
        setBarcodeInput("");
      }
    },
    [allProducts, mode, onAddProduct]
  );

  // Barcode Scanning Handler (On Enter key)
  const handleBarcodeScan = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        const code = barcodeInput.trim();
        if (!code) return;

        const success = processBarcodeMatch(code);
        if (!success) {
          showErrorToast(`Product with barcode "${barcodeInput}" not found`);
        }
      }
    },
    [barcodeInput, processBarcodeMatch]
  );

  // Barcode Paste Handler (Paste full barcode)
  const handleBarcodePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      const pasted = e.clipboardData.getData("text").trim();
      if (!pasted) return;
      const success = processBarcodeMatch(pasted);
      if (success) {
        e.preventDefault();
      }
    },
    [processBarcodeMatch]
  );

  // Handle Key Down on Product Search (Enter key adds if 1 match)
  const handleKeyDownSearch = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const toggleFn = onToggleProduct || onAddProduct;
        if (filteredProducts.length === 1) {
          toggleFn(filteredProducts[0]);
          return;
        }
        const q = searchQuery.toLowerCase().trim();
        if (!q) return;
        const immediateMatches = allProducts.filter((p) => {
          const name = (p.name || p.productName || "").toLowerCase();
          const pcode = (p.pcode || p.productCode || "").toLowerCase();
          const barcode = (p.barcode || "").toLowerCase();
          return name.includes(q) || pcode.includes(q) || barcode.includes(q);
        });
        if (immediateMatches.length === 1) {
          toggleFn(immediateMatches[0]);
        }
      }
    },
    [filteredProducts, searchQuery, allProducts, onToggleProduct, onAddProduct]
  );

  const safeHighlightedIndex =
    highlightedIndex < 0 || filteredProducts.length === 0
      ? -1
      : Math.min(highlightedIndex, filteredProducts.length - 1);

  const resetHighlight = useCallback(() => {
    setHighlightedIndex(-1);
    highlightMovedRef.current = false;
  }, []);

  const resetSearch = useCallback(() => {
    setSearchQuery("");
    setBarcodeInput("");
    setIsDropdownOpen(false);
  }, []);


  /* ------------------------------------------------------------------
     Unified field: one input that serves both a barcode scanner and
     manual product search.

     A scanner types the whole code in milliseconds and usually sends
     Enter, so every keystroke is first tested for an exact barcode /
     product-code match. On a hit the product is added and the field
     clears, exactly as the dedicated barcode box behaved. Anything that
     is not an exact code simply drives the normal search dropdown.
     ------------------------------------------------------------------ */
  const handleUnifiedChange = useCallback(
    (val: string) => {
      const trimmed = val.trim();

      // Exact code -> add immediately and clear (scanner path).
      if (trimmed && findProductByBarcode(trimmed)) {
        const added = processBarcodeMatch(trimmed);
        if (added) {
          lastAutoAddAtRef.current = Date.now();
          setSearchQuery("");
          setIsDropdownOpen(false);
          return;
        }
      }

      setSearchQuery(val);
      resetHighlight();

      // Auto-open dropdown when user types so matching products appear immediately!
      if (trimmed.length > 0) {
        setIsDropdownOpen(true);
      }
    },
    [findProductByBarcode, processBarcodeMatch, resetHighlight]
  );

  const handleUnifiedKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      const hasResults = isDropdownOpen && filteredProducts.length > 0;

      // Up / Down walk the open results list; with it closed they fall through to form navigation.
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!hasResults) return;
        e.preventDefault();
        highlightMovedRef.current = true;
        const last = filteredProducts.length - 1;
        setHighlightedIndex((prev) => {
          // Nothing highlighted yet: the first arrow press selects the first product.
          if (prev < 0) return 0;
          const current = Math.min(prev, last);
          return e.key === "ArrowDown" ? Math.min(current + 1, last) : Math.max(current - 1, 0);
        });
        return;
      }

      if (e.key === "Escape") {
        if (isDropdownOpen) {
          e.preventDefault();
          setIsDropdownOpen(false);
        }
        return;
      }

      if (e.key !== "Enter") return;
      if (e.repeat) {
        e.preventDefault();
        return;
      }

      const q = searchQuery.trim().toLowerCase();
      if (!q) {
        // Scanner's trailing Enter right after an auto-add: swallow it, stay in the field.
        if (Date.now() - lastAutoAddAtRef.current < 400) {
          e.preventDefault();
          return;
        }
        // Empty box, list closed: Enter opens the full list.
        if (!isDropdownOpen) {
          e.preventDefault();
          resetHighlight();
          setIsDropdownOpen(true);
          return;
        }
        // List open and a product picked with the arrows: Enter toggles it (same as a click).
        const target = filteredProducts[safeHighlightedIndex];
        if (highlightMovedRef.current && target) {
          e.preventDefault();
          (onToggleProduct || onAddProduct)(target);
          // One Enter = one pick. The next Enter (without moving the arrows again) closes the
          // list and moves on, so holding / repeating Enter can't flip the product on and off.
          highlightMovedRef.current = false;
          return;
        }
        // List open but nothing picked (e.g. clicked into the box, or after "Okay"): close it and
        // leave Enter to form navigation so the cursor moves on instead of getting stuck here.
        resetHighlight();
        setIsDropdownOpen(false);
        return;
      }
      e.preventDefault();

      // 0. Product picked with the arrows from the filtered list
      if (hasResults && highlightMovedRef.current) {
        const target = filteredProducts[safeHighlightedIndex];
        if (target) {
          onAddProduct(target);
          setSearchQuery("");
          resetHighlight();
          setIsDropdownOpen(false);
          return;
        }
      }

      // 1. Exact barcode or product code match
      if (findProductByBarcode(q)) {
        if (processBarcodeMatch(q)) {
          setSearchQuery("");
          setIsDropdownOpen(false);
          return;
        }
      }

      // 2. Exact product name match
      const exactNameMatch = findProductByName(q);
      if (exactNameMatch) {
        const stock = Number(exactNameMatch.quantity ?? exactNameMatch.stock ?? 0);
        if (mode === "sale" && stock <= 0) {
          showErrorToast(`Product "${exactNameMatch.name || "Product"}" is out of stock (Stock: 0)`);
          return;
        }
        onAddProduct(exactNameMatch);
        setSearchQuery("");
        setIsDropdownOpen(false);
        return;
      }

      // 3. Matched product from filtered products list
      if (filteredProducts.length > 0) {
        const target = filteredProducts[0];
        const stock = Number(target.quantity ?? target.stock ?? 0);
        if (mode === "sale" && stock <= 0) {
          showErrorToast(`Product "${target.name || "Product"}" is out of stock (Stock: 0)`);
          return;
        }
        onAddProduct(target);
        setSearchQuery("");
        setIsDropdownOpen(false);
        return;
      }

      showErrorToast(`Product "${searchQuery}" not found`);
    },
    [
      searchQuery,
      isDropdownOpen,
      safeHighlightedIndex,
      findProductByBarcode,
      findProductByName,
      processBarcodeMatch,
      filteredProducts,
      mode,
      onAddProduct,
      onToggleProduct,
      resetHighlight,
    ]
  );

  const handleUnifiedPaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      const pasted = e.clipboardData.getData("text").trim();
      if (!pasted) return;
      if (findProductByBarcode(pasted) && processBarcodeMatch(pasted)) {
        e.preventDefault();
        lastAutoAddAtRef.current = Date.now();
        setSearchQuery("");
        setIsDropdownOpen(false);
        return;
      }
      setSearchQuery(pasted);
      setIsDropdownOpen(true);
    },
    [findProductByBarcode, processBarcodeMatch]
  );
  return {
    searchQuery,
    setSearchQuery,
    barcodeInput,
    setBarcodeInput,
    isDropdownOpen,
    setIsDropdownOpen,
    searchRef,
    filteredProducts,
    highlightedIndex: safeHighlightedIndex,
    setHighlightedIndex,
    handleBarcodeChange,
    handleBarcodeScan,
    handleBarcodePaste,
    handleKeyDownSearch,
    handleUnifiedChange,
    handleUnifiedKeyDown,
    handleUnifiedPaste,
    resetSearch,
  };
};

export type UseTradeProductSearchReturn = ReturnType<typeof useTradeProductSearch>;

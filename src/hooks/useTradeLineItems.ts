import { useState, useMemo, useEffect, useCallback } from "react";
import { showErrorToast, showDeleteToast } from "@/utils/toast-utils";
import type { ProductItem } from "@/types";
import { getProductEffectiveUnit } from "@/utils/product-unit";
import {
  getAvailableProductStock,
  getProductStockInSaleUnit,
  getSaleLineLimit,
  matchesSaleProduct,
  sumSaleQuantities,
} from "@/utils/sale-stock";

export interface TradeLineItem {
  id?: string | number;
  detailId?: string | number;
  saleDetailId?: string | number;
  purchaseDetailId?: string | number;
  productId: string | number;
  productCode: string;
  productName: string;
  unit: string;
  sellPrice?: string;
  buyPrice?: string | number;
  quantity: string;
  discount?: string;
  vat?: string;
  total: number;
  stock?: number | string;
  returnedQty?: number;
  originalQty?: number;
}

export interface UseTradeLineItemsOptions {
  mode: "sale" | "purchase";
  allProducts: ProductItem[];
  initialItems?: TradeLineItem[];
}

const computeItemTotal = (
  mode: "sale" | "purchase",
  p: number,
  q: number,
  v: number,
  d: number = 0
) => {
  const base = p * q;
  if (mode === "purchase") {
    const vatAmt = (base * v) / 100;
    return Math.round((base + vatAmt) * 100) / 100;
  }
  return Math.max(0, base + v - d);
};

export const useTradeLineItems = ({
  mode,
  allProducts,
  initialItems = [],
}: UseTradeLineItemsOptions) => {
  const [lineItems, setLineItems] = useState<TradeLineItem[]>(initialItems);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemIndexToDelete, setItemIndexToDelete] = useState<number | null>(null);

  const priceField = mode === "sale" ? "sellPrice" : "buyPrice";

  // Check if a product is already in line items
  const isProductAlreadyInList = useCallback(
    (p: ProductItem) => {
      const pId = String(p.id ?? "");
      const pCode = (p.pcode || p.productCode || "").trim().toLowerCase();

      return lineItems.some((item) => {
        if (pId && item.productId && String(item.productId) === pId) return true;
        if (pCode && item.productCode && item.productCode.trim().toLowerCase() === pCode) return true;
        return false;
      });
    },
    [lineItems]
  );

  // Toggle adding or removing a product from list
  const handleToggleProductInList = useCallback(
    (p: ProductItem) => {
      const pId = String(p.id ?? "");
      const pCode = p.pcode || p.productCode || "";
      const pName = p.name || "Product";
      const unit = getProductEffectiveUnit(p);
      const sellPrice = Number(p.sellPrice ?? 0);
      const buyPrice = Number(p.buyPrice ?? 0);
      const stock = mode === "sale" ? getAvailableProductStock(p) : Number(p.quantity ?? 0);

      const isAlreadyIn = isProductAlreadyInList(p);

      if (isAlreadyIn) {
        setLineItems((prev) =>
          prev.filter((item) => {
            if (pId && item.productId && String(item.productId) === pId) return false;
            if (pCode && item.productCode && item.productCode.trim().toLowerCase() === pCode.trim().toLowerCase()) return false;
            return true;
          })
        );
        showDeleteToast(`"${pName}" removed from list!`);
      } else {
        if (mode === "sale" && stock <= 0) {
          showErrorToast(`"${pName}" is out of stock (Stock: 0)`);
          return;
        }

        const defaultPrice = mode === "sale" ? sellPrice : buyPrice;
        const quantity = mode === "sale" ? Math.min(1, stock) : 1;
        const newLine: TradeLineItem = {
          productId: pId,
          productCode: pCode,
          productName: pName,
          unit,
          sellPrice: String(sellPrice),
          buyPrice: mode === "purchase" ? (buyPrice > 0 ? String(buyPrice) : "") : buyPrice,
          quantity: String(quantity),
          discount: "",
          vat: "",
          total: defaultPrice * quantity,
          stock,
        };
        setLineItems((prev) => prev.some((item) => matchesSaleProduct(item, p)) ? prev : [...prev, newLine]);
      }
    },
    [isProductAlreadyInList, mode]
  );

  // Add product or increment existing quantity
  const handleAddProduct = useCallback(
    (p: ProductItem) => {
      const pId = String(p.id ?? "");
      const pCode = (p.pcode || p.productCode || "").trim();
      const pName = p.name || "Product";
      const unit = getProductEffectiveUnit(p);
      const sellPrice = Number(p.sellPrice ?? 0);
      const buyPrice = Number(p.buyPrice ?? 0);
      const stock = mode === "sale" ? getAvailableProductStock(p) : Number(p.quantity ?? 0);
      const existingItem = lineItems.find((item) => matchesSaleProduct(item, p));
      if (mode === "sale" && !existingItem && stock <= 0) {
        showErrorToast(`"${pName}" is out of stock (Stock: 0)`);
        return;
      }

      const limit = (item: TradeLineItem) => getSaleLineLimit({
        ...item,
        stock: getProductStockInSaleUnit(p, item.unit),
      });
      if (mode === "sale" && existingItem && sumSaleQuantities(existingItem.quantity || "0", -limit(existingItem)) >= 0) {
        showErrorToast(`Stock limit reached (${limit(existingItem)} ${existingItem.unit}) for "${pName}"`);
        return;
      }

      setLineItems((prev) => {
        const existingIndex = prev.findIndex((item) => matchesSaleProduct(item, p));
        const existing = prev[existingIndex];
        if (existing) {
          const currentQty = Number(existing.quantity) || (mode === "sale" ? 0 : 1);
          const increasedQty = sumSaleQuantities(currentQty, 1);
          const newQty = mode === "sale" ? Math.min(increasedQty, limit(existing)) : increasedQty;
          if (mode === "sale" && newQty <= currentQty) return prev;

          const unitPrice = mode === "sale"
            ? Number(existing.sellPrice) || sellPrice
            : Number(existing.buyPrice) || buyPrice;
          const updated = [...prev];
          updated[existingIndex] = {
            ...existing,
            quantity: String(newQty),
            total: computeItemTotal(mode, unitPrice, newQty, Number(existing.vat) || 0, Number(existing.discount) || 0),
          };
          return updated;
        }

        if (mode === "sale" && stock <= 0) return prev;
        const defaultPrice = mode === "sale" ? sellPrice : buyPrice;
        const quantity = mode === "sale" ? Math.min(1, stock) : 1;
        const newLine: TradeLineItem = {
          productId: pId,
          productCode: pCode,
          productName: pName,
          unit,
          sellPrice: String(sellPrice),
          buyPrice: mode === "purchase" ? (buyPrice > 0 ? String(buyPrice) : "") : buyPrice,
          quantity: String(quantity),
          discount: "",
          vat: "",
          total: defaultPrice * quantity,
          stock,
        };
        return [...prev, newLine];
      });
    },
    [lineItems, mode]
  );

  // Update specific field on line item
  const handleUpdateLineItem = useCallback(
    (index: number, field: keyof TradeLineItem, val: string | number) => {
      setLineItems((prev) => {
        if (!prev[index]) return prev;
        const updated = [...prev];
        const target = { ...updated[index], [field]: String(val) };

        let q = Number(target.quantity) || 0;
        if (mode === "sale" && field === "quantity") {
          if (!Number.isFinite(q) || q < 0) return prev;
          const maximum = getSaleLineLimit(target);
          if (sumSaleQuantities(target.quantity || "0", -maximum) > 0) {
            showErrorToast(`Quantity cannot exceed available stock (${maximum})`);
            q = maximum;
            target.quantity = String(maximum);
          }
        }

        const p =
          mode === "sale"
            ? Number(field === "sellPrice" ? val : target.sellPrice) || 0
            : Number(field === "buyPrice" ? val : target.buyPrice) || 0;

        const d = Number(field === "discount" ? val : target.discount) || 0;
        const v = Number(field === "vat" ? val : target.vat) || 0;

        target.total = computeItemTotal(mode, p, q, v, d);

        updated[index] = target;
        return updated;
      });
    },
    [mode]
  );

  const handleUpdatePrice = useCallback(
    (idx: number, val: string) => handleUpdateLineItem(idx, priceField, val),
    [handleUpdateLineItem, priceField]
  );

  const handleUpdateQuantity = useCallback(
    (idx: number, val: string) => handleUpdateLineItem(idx, "quantity", val),
    [handleUpdateLineItem]
  );

  const handleRequestDelete = useCallback((idx: number) => {
    setItemIndexToDelete(idx);
    setIsDeleteModalOpen(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (itemIndexToDelete !== null && itemIndexToDelete >= 0) {
      setLineItems((prev) => prev.filter((_, idx) => idx !== itemIndexToDelete));
      setItemIndexToDelete(null);
      setIsDeleteModalOpen(false);
      showDeleteToast("Item removed from list");
    }
  }, [itemIndexToDelete]);

  const handleCloseDeleteModal = useCallback(() => {
    setIsDeleteModalOpen(false);
    setItemIndexToDelete(null);
  }, []);

  // Keep the displayed stock in the line item's selling unit.
  useEffect(() => {
    if (allProducts.length === 0) return;

    const stockMap = new Map<string, ProductItem>();
    for (const p of allProducts) {
      if (p.id != null) stockMap.set(String(p.id).trim(), p);
      if (p.productId != null) stockMap.set(String(p.productId).trim(), p);
      if (p.pcode) stockMap.set(`code_${String(p.pcode).trim().toLowerCase()}`, p);
      if (p.productCode) stockMap.set(`code_${String(p.productCode).trim().toLowerCase()}`, p);
    }

    const syncLiveStock = (item: TradeLineItem) => {
      const pId = String(item.productId || "").trim();
      const pCode = String(item.productCode || "").trim().toLowerCase();
      const product = stockMap.get(pId) ?? stockMap.get(`code_${pCode}`);
      if (!product) return item;
      const unit = mode === "sale" && !item.unit ? getProductEffectiveUnit(product) : item.unit;
      const stock = mode === "sale" ? getProductStockInSaleUnit(product, unit) : Number(product.quantity ?? product.stock ?? 0);
      return item.stock === stock && item.unit === unit ? item : { ...item, stock, unit };
    };

    setLineItems((prev) => {
      const updated = prev.map(syncLiveStock);
      return updated.some((item, index) => item !== prev[index]) ? updated : prev;
    });
  }, [allProducts, mode]);

  const rawSubtotal = useMemo(() => {
    if (mode === "purchase") {
      return lineItems.reduce((sum, item) => {
        const p = Number(item.buyPrice) || 0;
        const q = Number(item.quantity) || 0;
        return sum + p * q;
      }, 0);
    }
    return lineItems.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  }, [lineItems, mode]);

  const lineVatTotal = useMemo(() => {
    if (mode === "purchase") {
      return lineItems.reduce((sum, item) => {
        const p = Number(item.buyPrice) || 0;
        const q = Number(item.quantity) || 0;
        const v = Number(item.vat) || 0;
        return sum + (p * q * v) / 100;
      }, 0);
    }
    return 0;
  }, [lineItems, mode]);

  return {
    lineItems,
    setLineItems,
    rawSubtotal,
    lineVatTotal,
    isProductAlreadyInList,
    handleToggleProductInList,
    handleAddProduct,
    handleUpdateLineItem,
    handleUpdatePrice,
    handleUpdateQuantity,
    handleRequestDelete,
    handleConfirmDelete,
    isDeleteModalOpen,
    handleCloseDeleteModal,
    itemIndexToDelete,
  };
};

export default useTradeLineItems;

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaUndoAlt, FaBoxOpen, FaCalendarAlt, FaSpinner } from "react-icons/fa";
import Button from "@/components/button/Button";
import TradeActionButtons from "@/components/trade/TradeActionButtons";
import KeyboardHint from "@/components/common/KeyboardHint";
import ConfirmModal from "@/components/modal/ConfirmModal";
import DatePicker from "@/components/common/DatePicker";
import TextInput from "@/components/form/TextInput";
import {
  salesAndReturnQueryKey,
  salesListQueryKey,
  purchaseAndReturnQueryKey,
  purchaseListQueryKey,
  productListQueryKey,
  productQueryKey,
  dashboardQueryKey,
  customersDueQueryKey,
  customerInvoicesDueQueryKey,
  purchasesDueQueryKey,
  purchasesInvoicesDueQueryKey,
  tradeReturnCandidatesQueryKey,
  cashBalanceQueryKey,
  bankInfoListQueryKey,
  mfsUserListQueryKey,
  userDashboardQueryKey,
  financialTransactionQueryKey,
} from "@/config/query-key";
import { useFinancialAccounts } from "@/hooks/useFinancialAccounts";
import { buildAccessUser, withBranchScope } from "@/utils/access-user";
import { formatMoney } from "@/utils/formatters";
import { showSuccessToast, showErrorToast } from "@/utils/toast-utils";
import { RETURN_REASONS, PURCHASE_RETURN_REASONS } from "@/pages/admin/trade/constants/returnReasons";
import { useTradeRefund } from "@/hooks/useTradeRefund";
import TradeRefundSection from "@/components/trade/TradeRefundSection";
import TradeInvoiceModal from "@/components/invoice/TradeInvoiceModal";
import { normalizeSalesReturnInvoice, normalizePurchaseReturnInvoice } from "@/components/invoice/trade-invoice-adapters";
import { usePermission } from "@/hooks/usePermission";
import { useFinancialLedger } from "@/hooks/useFinancialLedger";
import { cashLeg, bankLeg, mfsLeg, type TradeTender } from "@/services/financial-ledger-service";
import { updateMfsUser } from "@/services/mfs-service";
import { useTradeReturnMutation } from "@/hooks/useTradeReturnMutation";

import { fetchSalesAndReturnList, getCleanOrderNo } from "@/pages/admin/trade/sales/hooks/useSalesQueries";
import { fetchPurchaseAndReturnList } from "@/pages/admin/trade/purchases/hooks/usePurchaseQueries";
import { useTradeProducts } from "@/hooks/useTradeProducts";
import TradeInvoiceReturnSelector from "@/components/trade/TradeInvoiceReturnSelector";

export interface TradeReturnLineItem {
  id: string | number;
  productId: string | number;
  productCode: string;
  productName: string;
  unit: string;
  originalQuantity: number;
  alreadyReturnedQuantity: number;
  availableQuantity: number;
  quantity: number;
  sellPrice: number;
  discount?: number;
  vat?: number;
  lineTotal: number;
  returnReason: string;
  isSelected: boolean;
  purchaseDetailId?: string | number;
  detailId?: string | number;
}

export interface TradeReturnFormProps {
  mode: "sale" | "purchase";
}

const cleanKey = (val: unknown): string =>
  String(val || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

export const TradeReturnForm: React.FC<TradeReturnFormProps> = ({ mode }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const saveTradeReturnMutation = useTradeReturnMutation();
  const { allProducts = [] } = useTradeProducts();
  const { recordTradeLedger } = useFinancialLedger();

  const productLookup = useMemo(() => {
    const codeMap = new Map<string, number | string>();
    const nameMap = new Map<string, number | string>();
    (allProducts || []).forEach((p: any) => {
      const id = p.id;
      const code = String(p.pcode || p.productCode || "").trim().toLowerCase();
      const name = String(p.name || "").trim().toLowerCase();
      if (code && id) codeMap.set(code, id);
      if (name && id) nameMap.set(name, id);
    });
    return { codeMap, nameMap };
  }, [allProducts]);

  const isSale = mode === "sale";
  const { canCreate } = usePermission();
  const canCreateReturn = canCreate(isSale ? "sales_return" : "purchase_return") || canCreate(isSale ? "sales" : "purchase");
  const partyLabel = isSale ? "Customer" : "Supplier";
  const invoiceLabel = isSale ? "Sales Invoice" : "Purchase Invoice";
  const reasonsList = isSale ? RETURN_REASONS : PURCHASE_RETURN_REASONS;

  // Selected Order / Invoice
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  // Return Header Fields
  const [returnDate, setReturnDate] = useState(moment().format("YYYY-MM-DD"));
  const status = "Return";
  const [returnType, setReturnType] = useState<"PARTIAL" | "FULL">("PARTIAL");
  const [note, setNote] = useState("");

  // Customer / Supplier Info
  const [partyId, setPartyId] = useState<string | number | undefined>(undefined);
  const [partyName, setPartyName] = useState("");
  const [partyPhone, setPartyPhone] = useState("");
  const [partyAddress, setPartyAddress] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [refOrderOrChallan, setRefOrderOrChallan] = useState("");

  // Line items
  const [lines, setLines] = useState<TradeReturnLineItem[]>([]);
  const [hasJustSubmitted, setHasJustSubmitted] = useState(false);
  const lastLoadedOrderKeyRef = useRef<string>("");
  const lastEnrichedOrderKeyRef = useRef<string>("");
  const itemsTableRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [createdReturnItem, setCreatedReturnItem] = useState<any | null>(null);
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Financial Accounts
  const {
    activeBankAccounts: registeredBankAccounts,
    activeMfsAccounts: registeredMfsAccounts,
  } = useFinancialAccounts();

  // Load candidate orders list
  const accessUser = buildAccessUser();

  const fetchOrdersAndReturnList = useCallback(async () => {
    return isSale ? await fetchSalesAndReturnList() : await fetchPurchaseAndReturnList();
  }, [isSale]);

  const { data: apiOrdersAndReturnData = [], isLoading: isLoadingOrders } = useQuery({
    queryKey: [
      tradeReturnCandidatesQueryKey,
      mode,
      accessUser.businessCode,
      accessUser.phone,
      accessUser.orgId,
      accessUser.branchId,
    ],
    queryFn: fetchOrdersAndReturnList,
    initialData: () => {
      const existing = queryClient.getQueryData(isSale ? [salesAndReturnQueryKey] : [purchaseAndReturnQueryKey]);
      return Array.isArray(existing) && existing.length > 0 ? (existing as any[]) : undefined;
    },
    refetchOnWindowFocus: false,
  });

  // Check if an order has already been returned (sales er moto ek bar er beshi return kora jabe na)
  const isOrderAlreadyReturned = useCallback(
    (order: any): boolean => {
      if (!order || typeof order !== "object") return false;
      if (order.hasReturn === true) return true;
      if (order.returnNo || order.return_no) return true;
      if (Array.isArray(order.returns) && order.returns.length > 0) return true;
      if (Array.isArray(order.purchaseReturns) && order.purchaseReturns.length > 0) return true;
      if (Array.isArray(order.salesReturns) && order.salesReturns.length > 0) return true;
      const statusUpper = String(order.status || "").trim().toUpperCase();
      const returnTypeUpper = String(order.returnType || order.return_type || "").trim().toUpperCase();
      if (
        statusUpper === "RETURN" ||
        statusUpper === "RETURNED" ||
        statusUpper === "FULL_RETURN" ||
        statusUpper === "FULL RETURN" ||
        returnTypeUpper === "FULL"
      ) {
        return true;
      }

      const targetKeys = [
        isSale ? order.salesInvoiceNo : (order.purchaseInvoiceNo || order.purchase_invoice_no),
        order.invoiceNo || order.invoice_no,
        order.challanNo || order.challan_no,
        order.orderNo || order.order_no,
        order.id,
        isSale ? (order.saleId || order.sale_id) : (order.purchaseId || order.purchase_id),
      ]
        .map(cleanKey)
        .filter(Boolean);

      if (targetKeys.length === 0) return false;

      // 1. Check in apiOrdersAndReturnData
      const hasApiReturn = (apiOrdersAndReturnData || []).some((item: any) => {
        if (!item || typeof item !== "object") return false;
        const isReturn =
          Boolean(item.isReturnRecord) ||
          Boolean(item.returnNo || item.return_no) ||
          Boolean(item.returnGrandTotal) ||
          (Array.isArray(item.returnDetails) && item.returnDetails.length > 0) ||
          (Array.isArray(item.purchaseReturnDetails) && item.purchaseReturnDetails.length > 0) ||
          (Array.isArray(item.salesReturnDetails) && item.salesReturnDetails.length > 0);

        if (!isReturn) return false;

        const retKeys = [
          isSale ? (item.salesInvoiceNo || item.invoiceNo) : (item.purchaseInvoiceNo || item.invoiceNo),
          item.challanNo,
          item.orderNo,
          item.refNo,
          isSale ? (item.saleId || item.id) : (item.purchaseId || item.id),
        ]
          .map(cleanKey)
          .filter(Boolean);

        const matchFound = targetKeys.some((tk) => retKeys.includes(tk));
        if (matchFound) return true;

        // Check if invoice key is embedded in return notes/remarks
        if (typeof item.notes === "string" || typeof item.remarks === "string") {
          const notesStr = cleanKey(String(item.notes || "") + " " + String(item.remarks || ""));
          if (targetKeys.some((tk) => tk.length >= 5 && notesStr.includes(tk))) {
            return true;
          }
        }

        return false;
      });

      return Boolean(hasApiReturn);
    },
    [apiOrdersAndReturnData, isSale]
  );

  // Returned quantities map across API returns, nested returns, and local persisted vouchers
  const getReturnedQuantitiesForOrder = useCallback(
    (order: any) => {
      const returnedQtyMap: Record<string, number> = {};
      if (!order) return returnedQtyMap;

      const targetInv = cleanKey(isSale ? (order.salesInvoiceNo || order.invoiceNo) : (order.purchaseInvoiceNo || order.invoiceNo));
      const targetRef = cleanKey(isSale ? order.orderNo : order.challanNo);
      const targetId = cleanKey(order.id || (isSale ? order.saleId : order.purchaseId));

      const seenReturnKeys = new Set<string>();

      const processDetailsList = (details: any[]) => {
        if (!Array.isArray(details)) return;
        details.forEach((d: any) => {
          const pId = String(d.productId || d.id || "").trim();
          const pCode = cleanKey(d.productCode || d.pcode);
          const pName = String(d.productName || d.name || "").trim().toLowerCase();
          const qty = Number(d.returnQuantity ?? d.returnedQuantity ?? d.quantity ?? d.qty ?? 0);

          if (qty > 0) {
            if (pId) returnedQtyMap[`id_${pId}`] = (returnedQtyMap[`id_${pId}`] || 0) + qty;
            if (pCode) returnedQtyMap[`code_${pCode}`] = (returnedQtyMap[`code_${pCode}`] || 0) + qty;
            if (pName) returnedQtyMap[`name_${pName}`] = (returnedQtyMap[`name_${pName}`] || 0) + qty;
          }
        });
      };

      // 1. Process return items from apiOrdersAndReturnData
      (apiOrdersAndReturnData || []).forEach((item: any) => {
        if (!item || typeof item !== "object") return;

        const isReturn =
          Boolean(item.isReturnRecord) ||
          Boolean(item.returnNo) ||
          (Array.isArray(item.returnDetails) && item.returnDetails.length > 0) ||
          (Array.isArray(item.purchaseReturnDetails) && item.purchaseReturnDetails.length > 0);

        const retInv = cleanKey(isSale ? (item.salesInvoiceNo || item.invoiceNo) : (item.purchaseInvoiceNo || item.invoiceNo));
        const retRef = cleanKey(isSale ? item.orderNo : item.challanNo);
        const retId = cleanKey(isSale ? (item.saleId || item.id) : (item.purchaseId || item.id));

        const matches =
          (targetInv && retInv && targetInv === retInv) ||
          (targetRef && retRef && targetRef === retRef) ||
          (targetId && retId && targetId === retId);

        if (matches) {
          if (isReturn || item.isReturnRecord) {
            const retKey = cleanKey(item.returnNo || item.id || item.refNo);
            if (!retKey || !seenReturnKeys.has(retKey)) {
              if (retKey) seenReturnKeys.add(retKey);
              const returnDetails = [
                item.returnDetails,
                item.salesReturnDetails,
                item.purchaseReturnDetails,
                item.details,
              ].find((details) => Array.isArray(details) && details.length > 0);
              processDetailsList(returnDetails || []);
            }
          }

          // Check nested returns on purchase/order records
          const nestedReturns = [
            ...(Array.isArray(item.returns) ? item.returns : []),
            ...(Array.isArray(item.salesReturns) ? item.salesReturns : []),
            ...(Array.isArray(item.purchaseReturns) ? item.purchaseReturns : []),
          ];
          nestedReturns.forEach((nr: any) => {
            const nrKey = cleanKey(nr.returnNo || nr.id || nr.refNo);
            if (!nrKey || !seenReturnKeys.has(nrKey)) {
              if (nrKey) seenReturnKeys.add(nrKey);
              const nrDetails = [nr.returnDetails, nr.salesReturnDetails, nr.purchaseReturnDetails, nr.details].find(
                (details) => Array.isArray(details) && details.length > 0
              );
              processDetailsList(nrDetails || []);
            }
          });
        }
      });

      // 2. Process nested returns on the passed order object itself
      const orderNestedReturns = [
        ...(Array.isArray(order.returns) ? order.returns : []),
        ...(Array.isArray(order.salesReturns) ? order.salesReturns : []),
        ...(Array.isArray(order.purchaseReturns) ? order.purchaseReturns : []),
      ];
      orderNestedReturns.forEach((nr: any) => {
        const nrKey = cleanKey(nr.returnNo || nr.id || nr.refNo);
        if (!nrKey || !seenReturnKeys.has(nrKey)) {
          if (nrKey) seenReturnKeys.add(nrKey);
          const nrDetails = [nr.returnDetails, nr.salesReturnDetails, nr.purchaseReturnDetails, nr.details].find(
            (details) => Array.isArray(details) && details.length > 0
          );
          processDetailsList(nrDetails || []);
        }
      });

      if (Array.isArray(order.returnDetails) && order.returnDetails.length > 0) {
        processDetailsList(order.returnDetails);
      }
      if (Array.isArray(order.salesReturnDetails) && order.salesReturnDetails.length > 0) {
        processDetailsList(order.salesReturnDetails);
      }



      return returnedQtyMap;
    },
    [apiOrdersAndReturnData, isSale]
  );

  // Helper to extract line items from order record
  const getOrderDetails = useCallback(
    (record: any): any[] => {
      if (!record || typeof record !== "object") return [];
      const candidates = isSale
        ? [record.salesDetails, record.saleDetails, record.details]
        : [record.purchaseDetails, record.purchasesDetails, record.details];
      return candidates.find((details) => Array.isArray(details) && details.length > 0) || [];
    },
    [isSale]
  );

  // Load order into form with product line deduplication & return tracking
  const loadOrder = useCallback(
    (order: any) => {
      if (!order) return;

      // Sales er moto purchase return-o ek bar er beshi kora jabe na!
      if (isOrderAlreadyReturned(order)) {
        const invRef = isSale
          ? (order.salesInvoiceNo || order.invoiceNo || order.orderNo)
          : (order.purchaseInvoiceNo || order.invoiceNo || order.challanNo);
        showErrorToast(`${isSale ? "Sales order" : "Purchase invoice"} #${invRef || "N/A"} has already been returned and cannot be returned again.`);
        setSelectedOrder(null);
        setLines([]);
        setInvoiceNo("");
        return;
      }

      setSelectedOrder(order);
      setReturnType("PARTIAL");

      const inv = isSale
        ? String(order.salesInvoiceNo || order.invoiceNo || order.orderNo || "").trim()
        : String(order.purchaseInvoiceNo || order.invoiceNo || order.challanNo || "").trim();

      const cleanOrderId = getCleanOrderNo(
        order.orderNo,
        isSale
          ? (order.salesInvoiceNo || order.invoiceNo)
          : (order.purchaseInvoiceNo || order.invoiceNo),
        order.id || (isSale ? (order.saleId || order.sale_id) : (order.purchaseId || order.purchase_id))
      );

      const ref = cleanOrderId || String(order.orderNo || "").trim() || (isSale
        ? String(order.invoiceNo || "").trim()
        : String(order.challanNo || order.invoiceNo || "").trim());

      setInvoiceNo(inv);
      setRefOrderOrChallan(ref);

      if (isSale) {
        setPartyId(order.customerId || order.customer_id);
        setPartyName(order.customerName || order.customer_name || "Customer");
        setPartyPhone(order.customerPhone || order.customer_phone || "");
        setPartyAddress(order.customerAddress || order.customer_address || "");
      } else {
        setPartyId(order.supplierId || order.supplier_id);
        setPartyName(order.supplierName || order.supplier_name || "Supplier");
        setPartyPhone(order.supplierPhone || order.supplier_phone || "");
        setPartyAddress(order.supplierAddress || order.supplier_address || "");
      }

      const returnedQtyMap = getReturnedQuantitiesForOrder(order);

      let rawDetails = getOrderDetails(order);

      // Look up fullMatched in apiOrdersAndReturnData or queryClient cache to get richer details and authentic numeric productIds
      const candidatesList: any[] =
        (Array.isArray(apiOrdersAndReturnData) && apiOrdersAndReturnData.length > 0
          ? apiOrdersAndReturnData
          : (queryClient.getQueryData(isSale ? [salesAndReturnQueryKey] : [purchaseAndReturnQueryKey]) as any[]) ||
            (queryClient.getQueryData(isSale ? [salesListQueryKey] : [purchaseListQueryKey]) as any[])) || [];

      let fullMatched: any = null;
      if (Array.isArray(candidatesList) && candidatesList.length > 0) {
        fullMatched = candidatesList.find((cand: any) => {
          if (!cand || typeof cand !== "object" || cand.isReturnRecord) return false;
          const candidateInv = cleanKey(
            isSale
              ? cand.salesInvoiceNo || cand.invoiceNo
              : cand.purchaseInvoiceNo || cand.invoiceNo
          );
          const candidateRef = cleanKey(isSale ? cand.orderNo : cand.challanNo);
          const candidateId = cleanKey(
            isSale
              ? cand.saleId || cand.id
              : cand.purchaseId || cand.id
          );
          const orderId = cleanKey(order.id || (isSale ? order.saleId : order.purchaseId));
          const cleanInv = cleanKey(inv);
          const cleanRef = cleanKey(ref);

          if (cleanInv && candidateInv) return candidateInv === cleanInv;
          if (cleanRef && candidateRef) return candidateRef === cleanRef;
          return Boolean(candidateId && orderId && candidateId === orderId);
        });
      }

      if (fullMatched) {
        const fullDetails = getOrderDetails(fullMatched);
        if (fullDetails.length > 0) {
          const hasBetterProductIds = fullDetails.some(
            (d: any) => (d.productId || d.product_id) && !isNaN(Number(d.productId || d.product_id))
          );
          if (rawDetails.length === 0 || fullDetails.length > rawDetails.length || hasBetterProductIds) {
            rawDetails = fullDetails;
          }
        }
      }

      // Single item fallback if order total exists but backend provided no line array
      if (rawDetails.length === 0 && Number(order.grandTotal || order.totalAmount || 0) > 0) {
        rawDetails = [{
          productId: order.productId || order.id || "1",
          productCode: order.orderNo || "ITEM-1",
          productName: `Order ${order.orderNo || order.invoiceNo || order.id || "Item"}`,
          unit: "pcs",
          quantity: 1,
          sellPrice: Number(order.grandTotal || order.totalAmount || 0),
          buyPrice: Number(order.grandTotal || order.totalAmount || 0),
          total: Number(order.grandTotal || order.totalAmount || 0),
        }];
      }

      // 1. Filter out return or inactive line items embedded in details
      const isReturnOrInactiveLine = (item: any) => {
        if (!item || typeof item !== "object") return true;
        if (item.isReturn === true || item.is_return === 1) return true;
        const statusStr = String(item.status || "").trim().toUpperCase();
        if (statusStr === "RETURN" || statusStr === "RETURNED" || statusStr === "INACTIVE") return true;
        const typeStr = String(item.type || item.advenType || "").trim().toUpperCase();
        if (typeStr === "RETURN" || typeStr === "RETURNED") return true;
        if (item.isDeleted === "Y" || item.isDeleted === true || item.is_deleted === 1) return true;
        if (item.deleted_at || item.deletedAt) return true;
        return false;
      };

      const activeRawDetails = rawDetails.filter((d: any) => !isReturnOrInactiveLine(d));

      const newLines: TradeReturnLineItem[] = activeRawDetails.map((item: any, idx: number) => {
        const rawPId = item.productId ?? item.product_id;
        const pCodeRaw = item.productCode ?? item.product_code ?? item.pcode ?? item.code ?? "";
        const pNameRaw = item.productName ?? item.product_name ?? item.name ?? "Product";

        // Match against authoritative product catalog to guarantee valid productId and productCode
        const matchedProduct = allProducts.find((p) => {
          if (rawPId && String(p.id) === String(rawPId)) return true;
          if (pCodeRaw && String(p.productCode || p.pcode).toLowerCase() === String(pCodeRaw).toLowerCase()) return true;
          if (pNameRaw && String(p.name).toLowerCase() === String(pNameRaw).toLowerCase()) return true;
          return false;
        });

        const effectiveProductId = rawPId ?? matchedProduct?.id ?? item.id;
        const effectiveProductCode = (pCodeRaw ? String(pCodeRaw).trim() : "") || (matchedProduct?.productCode || matchedProduct?.pcode || "");
        const effectiveProductName = pNameRaw || matchedProduct?.name || "Product";
        const pId = effectiveProductId !== undefined && effectiveProductId !== null ? String(effectiveProductId).trim() : `line_${idx}`;
        const pCode = String(effectiveProductCode || "").trim();
        const pName = String(effectiveProductName || "Product").trim();
        const unit = String(item.unit || item.secondary_unit || item.secondaryUnit || matchedProduct?.unit || "pcs");
        const price = Number(isSale ? (item.sellPrice || item.rate || 0) : (item.buyPrice || item.purchasePrice || item.rate || 0));
        const quantityValue = Number(item.quantity ?? item.qty ?? 0);
        const originalQty = Number.isFinite(quantityValue) ? Math.max(0, quantityValue) : 0;

        const returnedValue = Number(item.returnedQuantity ?? item.returnQuantity ?? item.alreadyReturnedQty ?? 0);
        const directReturned = Number.isFinite(returnedValue) ? Math.max(0, returnedValue) : 0;
        const mapReturned =
          (pId && returnedQtyMap[`id_${pId}`]) ||
          (pCode && returnedQtyMap[`code_${cleanKey(pCode)}`]) ||
          (pName && returnedQtyMap[`name_${pName.toLowerCase()}`]) ||
          0;

        const alreadyReturned = Math.max(directReturned, mapReturned);
        const availableQty = Math.max(0, originalQty - alreadyReturned);

        const purchaseDetId =
          item.purchaseDetailId ??
          item.purchase_detail_id ??
          item.detailId ??
          item.detail_id ??
          item.id;

        const salesDetId =
          item.salesDetailId ??
          item.sales_detail_id ??
          item.detailId ??
          item.detail_id ??
          item.id;

        return {
          id: pId,
          productId: effectiveProductId ?? pId,
          purchaseDetailId: purchaseDetId,
          salesDetailId: salesDetId,
          detailId: purchaseDetId || salesDetId,
          productCode: pCode,
          productName: pName,
          unit,
          originalQuantity: originalQty,
          alreadyReturnedQuantity: alreadyReturned,
          availableQuantity: availableQty,
          // A freshly loaded invoice opens in Partial mode: nothing is ticked until the user picks
          // the items being returned (ticking one fills its full returnable qty).
          quantity: 0,
          sellPrice: price,
          discount: Number(item.discount || 0),
          vat: Number(item.vat || 0),
          lineTotal: 0,
          returnReason: reasonsList[0]?.value || (isSale ? "wrong_order" : "damaged_product"),
          isSelected: false,
        };
      });

      setLines(newLines);
    },
    [getReturnedQuantitiesForOrder, isSale, reasonsList, apiOrdersAndReturnData, isOrderAlreadyReturned, productLookup, getOrderDetails, queryClient]
  );

  const handleClearSelectedOrder = useCallback(() => {
    setSelectedOrder(null);
    setLines([]);
    setInvoiceNo("");
    setRefOrderOrChallan("");
    setPartyId(undefined);
    setPartyName("");
    setPartyPhone("");
    setPartyAddress("");
    lastLoadedOrderKeyRef.current = "";
    lastEnrichedOrderKeyRef.current = "";
  }, []);

  // Check router location state on mount or route transition
  useEffect(() => {
    const stateOrder = isSale ? location.state?.sale : location.state?.purchase;
    if (stateOrder && !hasJustSubmitted) {
      const stateKey = String(
        (isSale ? stateOrder.salesInvoiceNo : stateOrder.purchaseInvoiceNo) ||
        stateOrder.invoiceNo ||
        stateOrder.orderNo ||
        stateOrder.challanNo ||
        stateOrder.id ||
        ""
      ).trim();

      if (stateKey && stateKey !== lastLoadedOrderKeyRef.current) {
        lastLoadedOrderKeyRef.current = stateKey;
        if (isOrderAlreadyReturned(stateOrder)) {
          showErrorToast(`Order #${stateOrder.orderNo || stateOrder.invoiceNo || stateOrder.challanNo} has already been returned.`);
          navigate(isSale ? "/admin/sales" : "/admin/purchases");
          return;
        }
        loadOrder(stateOrder);
      }
    }
  }, [location.state, isSale, isOrderAlreadyReturned, loadOrder, hasJustSubmitted, navigate]);

  // Synchronize and re-enrich selectedOrder when full candidate orders data becomes available
  useEffect(() => {
    if (!selectedOrder) return;

    const targetInv = cleanKey(isSale ? (selectedOrder.salesInvoiceNo || selectedOrder.invoiceNo) : (selectedOrder.purchaseInvoiceNo || selectedOrder.invoiceNo));
    const targetRef = cleanKey(isSale ? selectedOrder.orderNo : selectedOrder.challanNo);
    const targetId = cleanKey(selectedOrder.id || (isSale ? selectedOrder.saleId || selectedOrder.sale_id : selectedOrder.purchaseId || selectedOrder.purchase_id));
    const orderKey = targetInv || targetRef || targetId;

    if (!orderKey || lastEnrichedOrderKeyRef.current === orderKey) return;

    const candidatesList: any[] =
      (Array.isArray(apiOrdersAndReturnData) && apiOrdersAndReturnData.length > 0
        ? apiOrdersAndReturnData
        : (queryClient.getQueryData(isSale ? [salesAndReturnQueryKey] : [purchaseAndReturnQueryKey]) as any[])) || [];

    if (candidatesList.length === 0) return;

    const matched = candidatesList.find((cand: any) => {
      if (!cand || typeof cand !== "object" || cand.isReturnRecord) return false;
      const candInv = cleanKey(isSale ? (cand.salesInvoiceNo || cand.invoiceNo) : (cand.purchaseInvoiceNo || cand.invoiceNo));
      const candRef = cleanKey(isSale ? cand.orderNo : cand.challanNo);
      const candId = cleanKey(isSale ? (cand.saleId || cand.sale_id || cand.id) : (cand.purchaseId || cand.purchase_id || cand.id));
      return (
        (targetInv && candInv && targetInv === candInv) ||
        (targetRef && candRef && targetRef === candRef) ||
        (targetId && candId && targetId === candId)
      );
    });

    if (matched) {
      lastEnrichedOrderKeyRef.current = orderKey;
      const fullDetails = getOrderDetails(matched);
      if (fullDetails.length > lines.length || (lines.length <= 1 && fullDetails.length > 1)) {
        loadOrder(matched);
      }
    }
  }, [apiOrdersAndReturnData, selectedOrder, lines.length, isSale, loadOrder, getOrderDetails, queryClient]);

  // Totals
  const totals = useMemo(() => {
    let subtotal = 0;
    lines.forEach((l) => {
      if (l.isSelected && l.quantity > 0) {
        subtotal += Number(l.lineTotal || 0);
      }
    });

    const grand = Math.max(0, subtotal);

    return {
      subtotal: Number(subtotal.toFixed(2)),
      discount: 0,
      vat: 0,
      deliveryCharge: 0,
      grandTotal: Number(grand.toFixed(2)),
      refundAmount: Number(grand.toFixed(2)),
    };
  }, [lines]);

  // Authentic Order ID strictly matching the Order ID column in Sales/Purchases List Table
  const displayOrderId = useMemo(() => {
    if (!selectedOrder) return "";
    return (
      getCleanOrderNo(
        selectedOrder.orderNo,
        isSale
          ? (selectedOrder.salesInvoiceNo || selectedOrder.invoiceNo)
          : (selectedOrder.purchaseInvoiceNo || selectedOrder.invoiceNo),
        selectedOrder.id || (isSale ? (selectedOrder.saleId || selectedOrder.sale_id) : (selectedOrder.purchaseId || selectedOrder.purchase_id))
      ) ||
      refOrderOrChallan ||
      String(selectedOrder.orderNo || "").trim() ||
      "—"
    );
  }, [selectedOrder, isSale, refOrderOrChallan]);

  // Refund management hook
  const tradeRefund = useTradeRefund({
    selectedRecord: selectedOrder,
    refundAmount: totals.refundAmount,
    returnMode: returnType,
    registeredBankAccounts,
    registeredMfsAccounts,
    autoSyncCash: true,
    priority: isSale ? "cash_first" : "due_first",
  });

  const {
    refundCash,
    refundBank,
    refundMfs,
    refundDue,
    selectedRefundBankId,
    selectedRefundMfsId,
    numRefundCash,
    numRefundBank,
    numRefundMfs,
    numRefundDue,
    totalRefundAllocated,
    refundDifference,
    handleRefundCashChange,
    handleRefundBankChange,
    handleRefundMfsChange,
    handleRefundDueChange,
    handleSelectRefundBank,
    handleSelectRefundMfs,
    adjustmentTarget,
    handleSelectAdjustmentTarget,
    origDueAmount,
    origCashPaid,
    origPaidAmount,
    origTotalPaid,
    isFullCredit,
    isDueAdjustInvalid,
    maxCashRefund,
    isCashRefundExceeded,
    totalCashBankMfsRefund,
  } = tradeRefund;

  // Toggle mode helpers
  const handleSetReturnMode = (modeType: "FULL" | "PARTIAL") => {
    setReturnType(modeType);
    if (modeType === "FULL") {
      setLines((prev) =>
        prev.map((l) => {
          const q = l.availableQuantity;
          return {
            ...l,
            quantity: q > 0 ? q : 0,
            isSelected: q > 0,
            lineTotal: Number(((q > 0 ? q : 0) * l.sellPrice).toFixed(2)),
          };
        })
      );
    } else {
      // In Partial mode: initially return qty is 0 and items are not selected
      setLines((prev) =>
        prev.map((l) => ({
          ...l,
          quantity: 0,
          isSelected: false,
          lineTotal: 0,
        }))
      );
    }
  };

  const handleSelectAllInPartial = () => {
    if (returnType === "FULL") return;
    setLines((prev) =>
      prev.map((l) => {
        const q = l.availableQuantity;
        return {
          ...l,
          quantity: q > 0 ? q : 0,
          isSelected: q > 0,
          lineTotal: Number(((q > 0 ? q : 0) * l.sellPrice).toFixed(2)),
        };
      })
    );
  };

  const handleClearAllQty = () => {
    if (returnType === "FULL") return;
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        quantity: 0,
        isSelected: false,
        lineTotal: 0,
      }))
    );
  };

  // Line updates
  const handleToggleLine = (idx: number) => {
    if (returnType === "FULL") return;
    setLines((prev) => {
      const copy = [...prev];
      const target = { ...copy[idx] };
      const nextSelected = !target.isSelected;
      target.isSelected = nextSelected;
      if (nextSelected && target.quantity === 0) {
        target.quantity = target.availableQuantity > 0 ? target.availableQuantity : 1;
        target.lineTotal = Number((target.quantity * target.sellPrice).toFixed(2));
      } else if (!nextSelected) {
        target.quantity = 0;
        target.lineTotal = 0;
      }
      copy[idx] = target;
      return copy;
    });
  };

  const handleQuantityChange = (idx: number, val: number) => {
    if (returnType === "FULL") return;
    setLines((prev) => {
      const copy = [...prev];
      const target = { ...copy[idx] };
      const clamped = Math.max(0, Math.min(val, target.availableQuantity));
      target.quantity = clamped;
      target.isSelected = clamped > 0;
      target.lineTotal = Number((clamped * target.sellPrice).toFixed(2));
      copy[idx] = target;
      return copy;
    });
  };

  const handleReasonChange = (idx: number, reason: string) => {
    if (returnType === "FULL") return;
    setLines((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], returnReason: reason };
      return copy;
    });
  };

  // Submit Pre-check
  const handlePreSubmit = (autoPrint: boolean) => {
    if (!canCreateReturn) {
      showErrorToast(`You do not have permission to process ${isSale ? "sales" : "purchase"} returns.`);
      return;
    }

    if (!selectedOrder) {
      showErrorToast(`Please select a ${invoiceLabel} first.`);
      return;
    }

    if (isOrderAlreadyReturned(selectedOrder)) {
      showErrorToast(`This ${isSale ? "sale" : "purchase"} has already been returned and cannot be returned again.`);
      return;
    }

    const activeLines = lines.filter((l) => l.isSelected && l.quantity > 0);
    if (activeLines.length === 0) {
      showErrorToast("Please select at least one item with a valid return quantity.");
      return;
    }

    if (isFullCredit && totalCashBankMfsRefund > 0.001) {
      showErrorToast(
        `This ${isSale ? "sale" : "purchase"} was made on full credit, so it cannot be refunded in cash. Please adjust against outstanding due.`
      );
      return;
    }

    if (isDueAdjustInvalid) {
      showErrorToast(
        `This ${isSale ? "sale" : "purchase"} has no outstanding due (৳0). Please select "Adjust Cash" instead.`
      );
      return;
    }

    if (isCashRefundExceeded) {
      showErrorToast(
        `Cash refund cannot exceed the exact paid amount (৳${formatMoney(maxCashRefund ?? origTotalPaid)}).`
      );
      return;
    }

    if (Math.abs(refundDifference) > 0.01) {
      showErrorToast(
        `Refund allocation mismatch! Total Grand Total is ৳${formatMoney(
          totals.refundAmount
        )}, but allocated refund is ৳${formatMoney(totalRefundAllocated)}.`
      );
      return;
    }

    setAutoPrintInvoice(autoPrint);
    setIsConfirmModalOpen(true);
  };

  // Confirm Submit
  const handleSubmitReturn = async () => {
    setIsSubmitting(true);
    try {
      const activeLines = lines.filter((l) => l.isSelected && l.quantity > 0);
      const finalNote = note.trim() || (invoiceNo ? `Return from ${invoiceNo}` : "");

      const returnDetailsPayload = activeLines.map((l: any) => {
        const linePrice = Number(l.sellPrice || 0);
        const lineQty = Number(l.quantity || 0);
        const lineTotal = Number((lineQty * linePrice).toFixed(2));
        const numericProdId = !isNaN(Number(l.productId)) ? Number(l.productId) : l.productId;

        return {
          ...(l.purchaseDetailId ? { purchaseDetailId: l.purchaseDetailId } : {}),
          ...(isSale && l.salesDetailId ? { salesDetailId: l.salesDetailId } : {}),
          productId: numericProdId,
          productCode: l.productCode || "",
          productName: l.productName,
          unit: l.unit || "pcs",
          quantity: lineQty,
          returnQuantity: lineQty,
          buyPrice: linePrice,
          sellPrice: linePrice,
          discount: l.discount || 0,
          vat: l.vat || 0,
          total: lineTotal,
          returnReason: l.returnReason || reasonsList[0]?.value || (isSale ? "wrong_order" : "damaged_product"),
        };
      });

      const refundMethodsUsed =
        (numRefundCash > 0 ? 1 : 0) +
        (numRefundBank > 0 ? 1 : 0) +
        (numRefundMfs > 0 ? 1 : 0) +
        (numRefundDue > 0 ? 1 : 0);

      const effectivePaymentType =
        refundMethodsUsed > 1
          ? "MULTI"
          : numRefundDue > 0
          ? "CREDIT"
          : numRefundBank > 0
          ? "BANK"
          : numRefundMfs > 0
          ? "MFS"
          : "CASH";

      const matchedBank = registeredBankAccounts.find((b) => String(b.id) === String(selectedRefundBankId));
      const matchedMfs = registeredMfsAccounts.find((m) => String(m.id) === String(selectedRefundMfsId));

      const payload: Record<string, any> = withBranchScope({
        accessUser: buildAccessUser(),
        returnDate,
        returnType,
        totalAmount: Number(totals.subtotal.toFixed(2)),
        discount: Number(totals.discount.toFixed(2)),
        vat: Number(totals.vat.toFixed(2)),
        deliveryCharge: 0,
        grandTotal: Number(totals.grandTotal.toFixed(2)),
        returnGrandTotal: Number(totals.grandTotal.toFixed(2)),
        refundAmount: Number(totals.refundAmount.toFixed(2)),
        paymentType: effectivePaymentType,
        status: status || "Return",
        note: finalNote,
        remarks: finalNote,
        refNo: `${isSale ? "SR" : "PR"}-${Date.now()}`,
        osType: "WEB",
        cashReceived: numRefundCash,
        cardReceived: numRefundBank,
        mfsReceived: numRefundMfs,
        dueAmount: numRefundDue,
        bankId: numRefundBank > 0 ? selectedRefundBankId : null,
        bankName: numRefundBank > 0 ? (matchedBank?.bankName || null) : null,
        accountNo: numRefundBank > 0 ? (matchedBank?.accountNo || null) : null,
        mfsId: numRefundMfs > 0 ? selectedRefundMfsId : null,
        mfsName: numRefundMfs > 0 ? (matchedMfs?.mfsName || null) : null,
        mfsPhone: numRefundMfs > 0 ? (matchedMfs?.mfsPhone || null) : null,
        returnDetails: returnDetailsPayload,
        ...(isSale
          ? { salesReturnDetails: returnDetailsPayload }
          : { purchaseReturnDetails: returnDetailsPayload }),
      });

      if (isSale) {
        payload.invoiceNo = invoiceNo || selectedOrder?.orderNo || "";
        payload.salesInvoiceNo = payload.invoiceNo;
        payload.orderNo = selectedOrder?.orderNo || invoiceNo || "";
        const numericSaleId = selectedOrder?.id || selectedOrder?.saleId || selectedOrder?.sale_id;
        payload.saleId = numericSaleId ? (isNaN(Number(numericSaleId)) ? numericSaleId : Number(numericSaleId)) : null;
        payload.customerId = partyId ?? selectedOrder?.customerId ?? 0;
        payload.customerName = partyName || selectedOrder?.customerName || "Customer";
        payload.customerPhone = partyPhone || selectedOrder?.customerPhone || "";
        payload.customerAddress = partyAddress || selectedOrder?.customerAddress || "";
      } else {
        const rawCleanInv = String(invoiceNo || selectedOrder?.purchaseInvoiceNo || selectedOrder?.invoiceNo || selectedOrder?.challanNo || "").trim().replace(/^#/, "");
        payload.invoiceNo = rawCleanInv;
        payload.purchaseInvoiceNo = rawCleanInv;
        payload.challanNo = selectedOrder?.challanNo || rawCleanInv;

        const rawPurId = selectedOrder?.purchaseId || selectedOrder?.purchase_id || selectedOrder?.id;
        if (rawPurId && !isNaN(Number(rawPurId)) && Number(rawPurId) !== 28488) {
          payload.purchaseId = Number(rawPurId);
        }

        payload.supplierId = partyId ?? selectedOrder?.supplierId ?? 0;
        payload.supplierName = partyName || selectedOrder?.supplierName || "Supplier";
        payload.supplierPhone = partyPhone || selectedOrder?.supplierPhone || "";
        payload.supplierAddress = partyAddress || selectedOrder?.supplierAddress || "";
      }

      const response: any = await saveTradeReturnMutation.mutateAsync({
        mode,
        payload,
      });

      const isError =
        !response ||
        response?.error ||
        String(response?.status).toLowerCase() === "error" ||
        String(response?.status).toLowerCase() === "failed" ||
        response?.status === false ||
        (typeof response?.code === "number" && response.code >= 400);

      if (isError) {
        const errorMsg = response?.msg || response?.message || `Failed to save ${mode} return. Please try again.`;
        showErrorToast(errorMsg);
        setIsSubmitting(false);
        setIsConfirmModalOpen(false);
        return;
      }

      const backendReturnNo =
        response?.returnNo ||
        response?.return_no ||
        response?.purchaseReturnNo ||
        response?.purchase_return_no ||
        response?.salesReturnNo ||
        response?.sales_return_no ||
        response?.refNo ||
        response?.orderNo ||
        response?.id ||
        response?.returnId ||
        response?.data?.returnNo ||
        response?.data?.return_no ||
        response?.data?.purchaseReturnNo ||
        response?.data?.purchase_return_no ||
        response?.data?.salesReturnNo ||
        response?.data?.sales_return_no ||
        response?.data?.refNo ||
        response?.data?.orderNo ||
        response?.data?.id ||
        response?.data?.returnId;

      const generatedReturnNo =
        backendReturnNo ||
        `${isSale ? "RET" : "PR"}-${moment().format("YYYYMMDD")}-${Math.floor(100 + Math.random() * 900)}`;

      const createdItem: any = {
        id: backendReturnNo || Date.now(),
        returnNo: String(generatedReturnNo),
        returnType,
        invoiceNo,
        returnDate,
        totalAmount: totals.subtotal,
        discount: totals.discount,
        vat: totals.vat,
        deliveryCharge: 0,
        grandTotal: totals.grandTotal,
        refundAmount: totals.refundAmount,
        paymentType: effectivePaymentType,
        cashReceived: numRefundCash,
        cardReceived: numRefundBank,
        mfsReceived: numRefundMfs,
        dueAmount: numRefundDue,
        bankId: numRefundBank > 0 ? selectedRefundBankId : undefined,
        bankName: matchedBank?.bankName,
        accountNo: matchedBank?.accountNo,
        mfsId: numRefundMfs > 0 ? selectedRefundMfsId : undefined,
        mfsName: matchedMfs?.mfsName,
        mfsPhone: matchedMfs?.mfsPhone,
        status: status || "Return",
        note: finalNote,
        remarks: finalNote,
        refNo: payload.refNo,
        osType: "WEB",
        returnDetails: returnDetailsPayload,
        itemsCount: activeLines.length,
        createdAt: new Date().toISOString(),
      };

      if (isSale) {
        createdItem.salesInvoiceNo = invoiceNo;
        createdItem.orderNo = selectedOrder?.orderNo;
        createdItem.customerId = partyId;
        createdItem.customerName = partyName;
        createdItem.customerPhone = partyPhone;
        createdItem.customerAddress = partyAddress;
      } else {
        createdItem.purchaseInvoiceNo = invoiceNo;
        createdItem.challanNo = selectedOrder?.challanNo;
        createdItem.orderNo = selectedOrder?.orderNo;
        createdItem.purchaseId = selectedOrder?.id || selectedOrder?.purchaseId || null;
        createdItem.supplierId = partyId;
        createdItem.supplierName = partyName;
        createdItem.supplierPhone = partyPhone;
        createdItem.supplierAddress = partyAddress;
      }

      setHasJustSubmitted(true);

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: [tradeReturnCandidatesQueryKey] });
      if (isSale) {
        queryClient.invalidateQueries({ queryKey: [salesAndReturnQueryKey] });
        queryClient.invalidateQueries({ queryKey: [salesListQueryKey] });
        queryClient.invalidateQueries({ queryKey: [customersDueQueryKey] });
        queryClient.invalidateQueries({ queryKey: [customerInvoicesDueQueryKey] });
      } else {
        queryClient.invalidateQueries({ queryKey: [purchaseAndReturnQueryKey] });
        queryClient.invalidateQueries({ queryKey: [purchaseListQueryKey] });
        queryClient.invalidateQueries({ queryKey: [purchasesDueQueryKey] });
        queryClient.invalidateQueries({ queryKey: [purchasesInvoicesDueQueryKey] });
      }
      queryClient.invalidateQueries({ queryKey: [productListQueryKey] });
      queryClient.invalidateQueries({ queryKey: [productQueryKey] });
      queryClient.invalidateQueries({ queryKey: [dashboardQueryKey] });
      queryClient.invalidateQueries({ queryKey: [userDashboardQueryKey] });

      // Invalidate live balance and transaction queries actively for real-time UI synchronization
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [cashBalanceQueryKey] }),
        queryClient.invalidateQueries({ queryKey: [bankInfoListQueryKey] }),
        queryClient.invalidateQueries({ queryKey: [mfsUserListQueryKey] }),
        queryClient.invalidateQueries({ queryKey: [financialTransactionQueryKey] }),
      ]);

      showSuccessToast(`${isSale ? "Sales" : "Purchase"} Return #${generatedReturnNo} created successfully!`);
      setCreatedReturnItem(createdItem);
      setIsConfirmModalOpen(false);
      if (autoPrintInvoice) {
        setIsInvoiceModalOpen(true);
      } else {
        navigate(isSale ? "/admin/sales?tab=returns" : "/admin/purchases?tab=returns");
      }
    } catch (err: any) {
      showErrorToast(err?.message || `Failed to create ${mode} return.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInvoiceModalClose = () => {
    setIsInvoiceModalOpen(false);
    navigate(isSale ? "/admin/sales?tab=returns" : "/admin/purchases?tab=returns");
  };

  // Enter flow after an invoice loads: Return Type (Partial / Full) -> each item (checkbox, qty,
  // reason) -> return date, notes, refund -> Save Return. Picking an invoice unmounts its search
  // box, which used to leave focus on <body> where Enter did nothing.
  const selectedOrderKey = selectedOrder ? String(selectedOrder.id ?? selectedOrder.orderNo ?? invoiceNo ?? "") : "";
  const hasLines = lines.length > 0;
  const returnTypeRef = useRef<HTMLDivElement>(null);

  const focusFirstItemOrDetails = () => {
    const target =
      itemsTableRef.current?.querySelector<HTMLElement>("tbody input:not([disabled])") ??
      document.querySelector<HTMLElement>("[data-return-details] [tabindex], [data-return-details] input");
    target?.focus();
  };

  useEffect(() => {
    if (!selectedOrderKey || !hasLines) return;
    const active = document.activeElement;
    if (active && active !== document.body) return; // never steal focus the user already placed
    returnTypeRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }, [selectedOrderKey, hasLines]);

  // On the Partial / Full switch: Left / Right pick the other option, Enter keeps the focused one
  // and moves on to the items (or straight to the return details in Full mode, where items are locked).
  // Items, keyboard only:
  //   Enter  -> tick / untick the item. Ticked: go to its Qty (then Reason). Unticked: go to the next item.
  //   Down / Up -> move to the next / previous item without changing it (past the last item: return details).
  //   Space  -> native tick / untick, cursor stays.
  const getItemBoxes = () =>
    Array.from(
      itemsTableRef.current?.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]:not([disabled])') ?? []
    );
  const focusReturnDetails = () =>
    document.querySelector<HTMLElement>("[data-return-details] [tabindex], [data-return-details] input")?.focus();

  const handleItemCheckboxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number, isSelected: boolean) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const box = e.currentTarget;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      const boxes = getItemBoxes();
      const pos = boxes.indexOf(box);
      if (e.key === "ArrowDown") {
        const next = boxes[pos + 1];
        if (next) next.focus();
        else focusReturnDetails();
      } else {
        const prev = boxes[pos - 1];
        if (prev) prev.focus();
        else returnTypeRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
      }
      return;
    }

    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    handleToggleLine(idx);
    const willBeSelected = !isSelected;
    // After React applies the toggle, carry on: into this item's Qty, or on to the next item.
    setTimeout(() => {
      if (willBeSelected) {
        const qty = box.closest("tr")?.querySelector<HTMLInputElement>("input[data-return-qty]:not([disabled])");
        if (qty) {
          qty.focus();
          qty.select();
          return;
        }
      }
      const boxes = getItemBoxes();
      const next = boxes[boxes.indexOf(box) + 1];
      if (next) next.focus();
      else focusReturnDetails();
    }, 0);
  };

  const handleReturnTypeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, modeType: "FULL" | "PARTIAL") => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = modeType === "PARTIAL" ? "FULL" : "PARTIAL";
      handleSetReturnMode(next);
      returnTypeRef.current?.querySelector<HTMLElement>(`[data-return-type="${next}"]`)?.focus();
      return;
    }
    if (e.key !== "Enter" || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (returnType !== modeType) handleSetReturnMode(modeType);
    // Wait for the mode change to enable / lock the item inputs before choosing where to go.
    setTimeout(focusFirstItemOrDetails, 0);
  };

  const invoiceModalData = useMemo(() => {
    if (!createdReturnItem) return null;
    return isSale
      ? normalizeSalesReturnInvoice(createdReturnItem)
      : normalizePurchaseReturnInvoice(createdReturnItem);
  }, [createdReturnItem, isSale]);

  return (
    <div className="flex flex-col gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 max-w-[1600px] mx-auto w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[var(--ui-border)] pb-2.5">
        <div className="flex items-center gap-2.5">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-[var(--ui-text)] flex items-center gap-2">
              <FaUndoAlt className="text-[var(--primary-color)]" size={16} />
              {isSale ? t("Create Sales Return") : t("Create Purchase Return")}
            </h1>
            <p className="text-xs text-[var(--ui-text-muted)]">
              {isSale
                ? t("Review return items and process refund for sales invoice")
                : t("Review return items and process refund for purchase invoice")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            label={t("Cancel")}
            variant="outline"
            size="sm"
            onClick={() => navigate(isSale ? "/admin/sales" : "/admin/purchases")}
          />
        </div>
      </div>

      {/* Selected Order Summary Card & Return Mode in One Line, or Invoice Return Search */}
      {selectedOrder ? (
        <div className="bg-[var(--ui-surface)] px-3.5 py-2.5 rounded-lg border border-[var(--ui-border)] shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 sm:gap-x-7 gap-y-1.5">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--ui-text-muted)] text-[11px] font-medium">{isSale ? t("Sales Invoice") : t("Purchase Invoice")}:</span>
              <span className="font-bold text-[var(--ui-text)]">#{invoiceNo || "N/A"}</span>
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--ui-text-muted)] text-[11px] font-medium">{t("Order ID")}:</span>
              <span className="font-semibold text-[var(--ui-text)]">{displayOrderId || refOrderOrChallan || "—"}</span>
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--ui-text-muted)] text-[11px] font-medium">{isSale ? t("Customer") : t("Supplier")}:</span>
              <span className="font-bold text-[var(--ui-text)]">{partyName || (isSale ? t("Walk-in Customer") : t("Direct Supplier"))}</span>
              {partyPhone && (
                <span className="text-[11px] text-[var(--ui-text-muted)]">({partyPhone})</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[var(--ui-text-muted)] text-[11px] font-medium">{t("Original Amount")}:</span>
              <span className="font-bold text-[var(--primary-color)]">
                ৳ {formatMoney(selectedOrder.grandTotal || selectedOrder.totalAmount || 0)}
              </span>
            </div>
          </div>

          {/* Right actions: Return Type (Full / Partial) and Change Invoice Selector */}
          <div className="flex items-center gap-2 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[var(--ui-text-muted)]">{t("Return Type:")}</span>
              <div ref={returnTypeRef} className="inline-flex p-0.5 bg-[var(--ui-surface-sunken)] rounded-md border border-[var(--ui-border)]">
                <button
                  type="button"
                  data-return-type="PARTIAL"
                  aria-pressed={returnType === "PARTIAL"}
                  onKeyDown={(e) => handleReturnTypeKeyDown(e, "PARTIAL")}
                  onClick={() => handleSetReturnMode("PARTIAL")}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-all cursor-pointer ${
                    returnType === "PARTIAL"
                      ? "bg-[var(--primary-color)] text-white shadow-xs"
                      : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                  }`}
                >
                  {t("Partial")}
                </button>
                <button
                  type="button"
                  data-return-type="FULL"
                  aria-pressed={returnType === "FULL"}
                  onKeyDown={(e) => handleReturnTypeKeyDown(e, "FULL")}
                  onClick={() => handleSetReturnMode("FULL")}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-all cursor-pointer ${
                    returnType === "FULL"
                      ? "bg-[var(--primary-color)] text-white shadow-xs"
                      : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                  }`}
                >
                  {t("Full")}
                </button>
              </div>
            </div>

            <TradeInvoiceReturnSelector
              mode={mode}
              orders={apiOrdersAndReturnData}
              isLoading={isLoadingOrders}
              selectedOrder={selectedOrder}
              onSelectOrder={loadOrder}
              onClearOrder={handleClearSelectedOrder}
              isOrderAlreadyReturned={isOrderAlreadyReturned}
            />
          </div>
        </div>
      ) : (
        <TradeInvoiceReturnSelector
          mode={mode}
          orders={apiOrdersAndReturnData}
          isLoading={isLoadingOrders}
          selectedOrder={null}
          onSelectOrder={loadOrder}
          onClearOrder={handleClearSelectedOrder}
          isOrderAlreadyReturned={isOrderAlreadyReturned}
        />
      )}

      {/* Main Form Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Column: Return Line Items Table (7 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-2.5">
          <div className="bg-[var(--ui-surface)] p-3 rounded-lg border border-[var(--ui-border)] shadow-xs">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs sm:text-sm font-bold text-[var(--ui-text)] flex items-center gap-1.5">
                <FaBoxOpen className="text-[var(--primary-color)]" />
                {t("Items to Return")} ({lines.filter((l) => l.isSelected && l.quantity > 0).length} {t("Selected")})
                {returnType === "FULL" && (
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded bg-[var(--primary-color-light)] text-[var(--primary-color)] border border-[var(--primary-color)]/20">
                    {t("Full Return (Locked)")}
                  </span>
                )}
              </h2>

              {selectedOrder && returnType === "PARTIAL" && (
                <div className="flex items-center gap-1.5">
                  <KeyboardHint
                    className="mr-1"
                    items={[
                      { keys: "Enter", label: "select / unselect" },
                      { keys: "↑↓", label: "move" },
                    ]}
                  />
                  <button
                    type="button"
                    data-nav-skip="true"
                    onClick={handleSelectAllInPartial}
                    className="px-2 py-1 text-[11px] font-semibold bg-[var(--primary-color-light)] text-[var(--primary-color)] hover:bg-[var(--primary-color-muted)] rounded transition-colors cursor-pointer"
                  >
                    {t("Select All")}
                  </button>
                  <button
                    type="button"
                    data-nav-skip="true"
                    onClick={handleClearAllQty}
                    className="px-2 py-1 text-[11px] font-semibold bg-[var(--ui-surface-sunken)] hover:bg-[var(--ui-border)] text-[var(--ui-text-muted)] rounded transition-colors cursor-pointer"
                  >
                    {t("Clear All")}
                  </button>
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <div ref={itemsTableRef} className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] text-[var(--ui-text)]">
                    <th className="py-2 px-2 w-8 text-center">✓</th>
                    <th className="py-2 px-2">{t("Product")}</th>
                    <th className="py-2 px-2 text-right">{t("Price")}</th>
                    <th className="py-2 px-2 text-center">{isSale ? t("Sold Qty") : t("Purchased Qty")}</th>
                    <th className="py-2 px-2 text-center w-28">{t("Return Qty")}</th>
                    <th className="py-2 px-2">{t("Reason")}</th>
                    <th className="py-2 px-2 text-right">{t("Total")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {lines.length > 0 ? (
                    lines.map((item, idx) => (
                      <tr
                        key={item.id || idx}
                        className={`transition-colors ${
                          item.isSelected ? "bg-[var(--primary-color-light)]/20" : "hover:bg-[var(--ui-surface-muted)]"
                        }`}
                      >
                        <td className="py-2 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={item.isSelected}
                            disabled={returnType === "FULL" || item.availableQuantity <= 0}
                            onChange={() => handleToggleLine(idx)}
                            onKeyDown={(e) => handleItemCheckboxKeyDown(e, idx, item.isSelected)}
                            className={`rounded border-[var(--ui-border-strong)] text-[var(--primary-color)] focus:ring-0 ${
                              returnType === "FULL" ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                            }`}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <span className="text-[var(--ui-text)]">{item.productName}</span>
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          ৳ {formatMoney(item.sellPrice)}
                        </td>
                        <td className="py-2 px-2 text-center tabular-nums">
                          {item.originalQuantity}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <div className={`inline-flex items-center border border-[var(--ui-border-strong)] rounded overflow-hidden ${
                            returnType === "FULL" ? "opacity-75 bg-[var(--ui-surface-sunken)] cursor-not-allowed" : ""
                          }`}>
                            <button
                              type="button"
                              data-nav-skip="true"
                              onClick={() => handleQuantityChange(idx, item.quantity - 1)}
                              disabled={returnType === "FULL" || item.quantity <= 0}
                              className="px-2 py-0.5 bg-[var(--ui-surface-sunken)] hover:bg-[var(--ui-border)] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              -
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              data-return-qty="true"
                              value={String(Number(item.quantity) || 0)}
                              disabled={returnType === "FULL"}
                              readOnly={returnType === "FULL"}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, "");
                                const withoutLeadingZero = digits.replace(/^0+(?=\d)/, "");
                                const num = withoutLeadingZero === "" ? 0 : Number(withoutLeadingZero);
                                handleQuantityChange(idx, num);
                              }}
                              className="w-12 text-center font-bold tabular-nums text-xs border-x border-[var(--ui-border-strong)] py-0.5 focus:outline-none disabled:bg-[var(--ui-surface-sunken)] disabled:text-[var(--ui-text)] disabled:cursor-not-allowed"
                            />
                            <button
                              type="button"
                              data-nav-skip="true"
                              onClick={() => handleQuantityChange(idx, item.quantity + 1)}
                              disabled={returnType === "FULL" || item.quantity >= item.availableQuantity}
                              className="px-2 py-0.5 bg-[var(--ui-surface-sunken)] hover:bg-[var(--ui-border)] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={item.returnReason}
                            disabled={returnType === "FULL"}
                            onChange={(e) => handleReasonChange(idx, e.target.value)}
                            className="w-full text-[11px] py-1 px-1.5 border border-[var(--ui-border-strong)] rounded bg-[var(--ui-surface)] text-[var(--ui-text)] disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-[var(--ui-surface-sunken)]"
                          >
                            {reasonsList.map((r) => (
                              <option key={r.value} value={r.value}>
                                {t(r.label)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-[var(--ui-text)] tabular-nums">
                          ৳ {formatMoney(item.lineTotal)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[var(--ui-text-muted)] text-xs">
                        {isLoadingOrders && lines.length === 0 ? (
                          <div className="flex items-center justify-center gap-2">
                            <FaSpinner className="animate-spin text-[var(--primary-color)] text-base" />
                            <span>{t("Loading items...")}</span>
                          </div>
                        ) : selectedOrder ? (
                          t("No line items available in this invoice.")
                        ) : (
                          t("Please search and select an invoice above to view and return items.")
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Return Info, Totals & Refund (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-2.5">
          {/* Header Settings Card */}
          <div data-return-details="true" className="bg-[var(--ui-surface)] p-3 rounded-lg border border-[var(--ui-border)] shadow-xs flex flex-col gap-2.5">
            <h3 className="text-xs font-bold text-[var(--ui-text)] flex items-center gap-1.5 border-b border-[var(--ui-border)] pb-2">
              <FaCalendarAlt className="text-[var(--primary-color)]" />
              {t("Return Details")}
            </h3>

            <div>
              <DatePicker
                label={t("Return Date")}
                value={returnDate}
                onChange={setReturnDate}
              />
            </div>

            <div>
              <TextInput
                label={t("Notes / Remarks")}
                value={note}
                placeholder={t("Reason for return...")}
                onChange={setNote}
              />
            </div>
          </div>

          {/* Refund Breakdown Section */}
          <div className="bg-[var(--ui-surface)] p-3 rounded-lg border border-[var(--ui-border)] shadow-xs flex flex-col gap-2.5">
            <h3 className="text-xs font-bold text-[var(--ui-text)] flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
              <span>{t("Return Summary")}</span>
              <span className="text-[var(--primary-color)] text-sm">৳ {formatMoney(totals.grandTotal)}</span>
            </h3>

            {/* Line Summary */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--ui-text-muted)]">
                <span>{t("Subtotal")} ({lines.filter((l) => l.isSelected && l.quantity > 0).length} {t("items")}):</span>
                <span className="tabular-nums font-semibold text-[var(--ui-text)]">৳ {formatMoney(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between font-bold text-xs pt-1.5 border-t border-[var(--ui-border)] text-[var(--ui-text)]">
                <span>{t("Refund Grand Total:")}</span>
                <span className="tabular-nums text-[var(--primary-color)]">৳ {formatMoney(totals.grandTotal)}</span>
              </div>
            </div>

            {/* Refund Tender Component */}
            <div className="pt-2 border-t border-[var(--ui-border)]">
              <TradeRefundSection
                refund={tradeRefund}
                adjustmentTarget={adjustmentTarget}
                onSelectAdjustmentTarget={handleSelectAdjustmentTarget}
                origDueAmount={origDueAmount}
                origCashPaid={origCashPaid}
                origPaidAmount={origPaidAmount}
                refundAmount={totals.refundAmount}
                refundCash={refundCash}
                refundBank={refundBank}
                refundMfs={refundMfs}
                refundDue={refundDue}
                selectedRefundBankId={selectedRefundBankId}
                selectedRefundMfsId={selectedRefundMfsId}
                registeredBankAccounts={registeredBankAccounts}
                registeredMfsAccounts={registeredMfsAccounts}
                totalRefundAllocated={totalRefundAllocated}
                refundDifference={refundDifference}
                onRefundCashChange={handleRefundCashChange}
                onRefundBankChange={handleRefundBankChange}
                onRefundMfsChange={handleRefundMfsChange}
                onRefundDueChange={handleRefundDueChange}
                onSelectRefundBank={handleSelectRefundBank}
                onSelectRefundMfs={handleSelectRefundMfs}
              />
            </div>
          </div>

          {/* Primary actions live with the refund totals they commit (same as the Sale / Purchase forms) */}
          <TradeActionButtons
            isSubmitting={isSubmitting}
            isEditMode={false}
            saveLabel="Return"
            disabled={!canCreateReturn || !selectedOrder || lines.filter((l) => l.isSelected && l.quantity > 0).length === 0 || isCashRefundExceeded || isDueAdjustInvalid}
            onSave={() => handlePreSubmit(false)}
            onSaveAndPrint={() => handlePreSubmit(true)}
          />
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleSubmitReturn}
        title={`Confirm ${isSale ? "Sales" : "Purchase"} Return`}
        message={`Are you sure you want to process this return of ৳ ${formatMoney(totals.grandTotal)} against invoice #${invoiceNo}?`}
        isLoading={isSubmitting}
      />

      {/* Unified Return Invoice / Receipt Modal */}
      {invoiceModalData && (
        <TradeInvoiceModal
          isOpen={isInvoiceModalOpen}
          onClose={handleInvoiceModalClose}
          invoice={invoiceModalData}
          autoPrint={autoPrintInvoice}
        />
      )}
    </div>
  );
};

export default TradeReturnForm;

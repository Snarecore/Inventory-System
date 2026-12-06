import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaSave } from "react-icons/fa";

import type { PartyItem, ProductItem } from "@/types";
import type { QuotationItem } from "@/types/quotation.types";
import type { WorkOrderItem } from "@/types/work-order.types";
import { useTradeParties } from "@/hooks/useTradeParties";
import { useTradeProducts } from "@/hooks/useTradeProducts";
import { useTradeProductSearch } from "@/hooks/useTradeProductSearch";
import { TradePartySelector } from "@/components/trade/TradePartySelector";
import { TradeProductSearch } from "@/components/trade/TradeProductSearch";
import { TradeLineItemsTable } from "@/components/trade/TradeLineItemsTable";
import TradeFormHeader from "@/components/trade/TradeFormHeader";
import TradeNotesInput from "@/components/trade/TradeNotesInput";
import TradeLedgerSummary from "@/components/trade/TradeLedgerSummary";
import PartyModal from "@/pages/admin/people/parties/components/PartyModal";
import DatePicker from "@/components/common/DatePicker";
import TextInput from "@/components/form/TextInput";
import CurrencyInput from "@/components/form/CurrencyInput";
import Button from "@/components/button/Button";
import { FormKeyboardNav } from "@/components/common/FormKeyboardNav";
import { showErrorToast } from "@/utils/toast-utils";
import {
  useQuotationListQuery,
  useSaveQuotationMutation,
  useUpdateQuotationMutation,
} from "@/hooks/useQuotationQueries";
import {
  useWorkOrderListQuery,
  useSaveWorkOrderMutation,
  useUpdateWorkOrderMutation,
} from "@/hooks/useWorkOrderQueries";

/**
 * Shared create/edit form for Quotation (customer, sell price) and
 * Work Order (supplier, buy price, extra delivery date).
 * All per-document differences live in TRADE_DOCUMENT_CONFIG.
 */
export type TradeDocumentType = "quotation" | "workOrder";

interface TradeDocumentConfig {
  partyType: "CUSTOMER" | "SUPPLIER";
  /** Prefix of the party fields in the API item/payload: customerId, supplierName, ... */
  partyPrefix: "customer" | "supplier";
  dateField: "quotationDate" | "orderDate";
  hasDeliveryDate: boolean;
  detailsField: "quotationDetails" | "workOrderDetails";
  priceField: "sellPrice" | "buyPrice";
  tradeMode: "sale" | "purchase";
  defaultUnit: string;
  getProductPrice: (product: ProductItem) => number;
  listPath: string;
  metaGridClass: string;
  notePresets: string[];
  defaults: { terms: string; signatureName: string; signatureDesignation: string };
  useListQuery: () => { data?: any[] };
  useSaveMutation: () => any;
  useUpdateMutation: () => any;
  /** i18n keys / literal texts – kept identical to the original forms. */
  text: {
    emptyItemsError: string;
    selectPartyError: string;
    headerEdit: string;
    headerCreate: string;
    saveLabel: string;
    updateLabel: string;
    partyLabel: string;
    refLabel: string;
    dateLabel: string;
    datePlaceholder: string;
    addressLabel: string;
    addressPlaceholder: string;
    itemsTitle: string;
    itemsEmpty: string;
    termsLabel: string;
    termsPlaceholder: string;
    summaryTitle: string;
    discountLabel: string;
    vatLabel: string;
    signatureTitle: string;
    signatureNamePlaceholder: string;
    signatureDesignationPlaceholder: string;
  };
}

const TRADE_DOCUMENT_CONFIG: Record<TradeDocumentType, TradeDocumentConfig> = {
  quotation: {
    partyType: "CUSTOMER",
    partyPrefix: "customer",
    dateField: "quotationDate",
    hasDeliveryDate: false,
    detailsField: "quotationDetails",
    priceField: "sellPrice",
    tradeMode: "sale",
    defaultUnit: "Pcs",
    getProductPrice: (product) => Number(product.sellPrice || 0),
    listPath: "/admin/quotations",
    metaGridClass: "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4",
    notePresets: [
      "• This quotation is valid for 7 days.",
      "• Delivery upon full payment.",
      "• Prices include all applicable taxes.",
      "• Standard delivery within 3-5 business days.",
    ],
    defaults: {
      terms: "• This quotation is valid for 7 days.\n• Delivery upon full payment.",
      signatureName: "Authorized Person",
      signatureDesignation: "Manager",
    },
    useListQuery: useQuotationListQuery,
    useSaveMutation: useSaveQuotationMutation,
    useUpdateMutation: useUpdateQuotationMutation,
    text: {
      emptyItemsError: "Please add at least one product to the quotation",
      selectPartyError: "Please select a customer",
      headerEdit: "Edit Quotation",
      headerCreate: "Create New Quotation",
      saveLabel: "Save Quotation",
      updateLabel: "Update Quotation",
      partyLabel: "Customer",
      refLabel: "Quotation Ref #",
      dateLabel: "Quotation Date",
      datePlaceholder: "Select quotation date",
      addressLabel: "Customer Address",
      addressPlaceholder: "Enter customer address (e.g. Dhaka, Bangladesh)",
      itemsTitle: "Quotation Items List",
      itemsEmpty: "No products added to quotation. Search and add products above.",
      termsLabel: "Terms & Conditions",
      termsPlaceholder: "Enter quotation terms & conditions...",
      summaryTitle: "Quotation Summary",
      discountLabel: "Overall Discount (৳):",
      vatLabel: "Quotation VAT (৳):",
      signatureTitle: "Authorization & Signatures",
      signatureNamePlaceholder: "e.g. Authorized Person",
      signatureDesignationPlaceholder: "e.g. Manager / Director",
    },
  },
  workOrder: {
    partyType: "SUPPLIER",
    partyPrefix: "supplier",
    dateField: "orderDate",
    hasDeliveryDate: true,
    detailsField: "workOrderDetails",
    priceField: "buyPrice",
    tradeMode: "purchase",
    defaultUnit: "Kg",
    getProductPrice: (product) => Number(product.buyPrice || product.costPrice || 0),
    listPath: "/admin/work-orders",
    metaGridClass: "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4",
    notePresets: [
      "• Supplier must deliver products by delivery date.",
      "• Packaging and seal must be intact on delivery.",
      "• Inspection of quality before final acceptance.",
      "• Payment within agreed credit terms.",
    ],
    defaults: {
      terms: "• Supplier must deliver products by delivery date.",
      signatureName: "Procurement Manager",
      signatureDesignation: "Head of Purchase",
    },
    useListQuery: useWorkOrderListQuery,
    useSaveMutation: useSaveWorkOrderMutation,
    useUpdateMutation: useUpdateWorkOrderMutation,
    text: {
      emptyItemsError: "Please add at least one product to the work order",
      selectPartyError: "Please select a supplier",
      headerEdit: "Edit Work Order",
      headerCreate: "Create New Work Order",
      saveLabel: "Save Work Order",
      updateLabel: "Update Work Order",
      partyLabel: "Supplier",
      refLabel: "Work Order Ref #",
      dateLabel: "Order Date",
      datePlaceholder: "Select order date",
      addressLabel: "Supplier Address",
      addressPlaceholder: "Enter supplier address (e.g. Chittagong, Bangladesh)",
      itemsTitle: "Work Order Items List",
      itemsEmpty: "No products added to work order. Search and add products above.",
      termsLabel: "Supply Terms & Conditions",
      termsPlaceholder: "Enter supply terms & conditions...",
      summaryTitle: "Work Order Summary",
      discountLabel: "Supplier Discount (৳):",
      vatLabel: "Order VAT (৳):",
      signatureTitle: "Procurement Authorization",
      signatureNamePlaceholder: "e.g. Procurement Manager",
      signatureDesignationPlaceholder: "e.g. Head of Purchase",
    },
  },
};

const today = () => moment().format("YYYY-MM-DD");
const defaultDeliveryDate = () => moment().add(7, "days").format("YYYY-MM-DD");

export interface TradeDocumentFormProps {
  docType: TradeDocumentType;
  initialData?: QuotationItem | WorkOrderItem | null;
  onSuccess?: () => void;
}

export const TradeDocumentForm: React.FC<TradeDocumentFormProps> = ({
  docType,
  initialData,
  onSuccess,
}) => {
  const cfg = TRADE_DOCUMENT_CONFIG[docType];
  const { text, partyPrefix, priceField } = cfg;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isEdit = Boolean(initialData?.id);
  // Loosely-typed view of the initial item for the party/date/detail fields
  // whose names depend on the document type.
  const initial = initialData as Record<string, any> | null | undefined;
  const initialPartyId = initial?.[`${partyPrefix}Id`];
  const initialPartyName = initial?.[`${partyPrefix}Name`];
  const initialPartyPhone = initial?.[`${partyPrefix}Phone`];
  const initialPartyAddress = initial?.[`${partyPrefix}Address`];

  const { partyList } = useTradeParties(cfg.partyType);
  const { allProducts } = useTradeProducts();
  const saveMutation = cfg.useSaveMutation();
  const updateMutation = cfg.useUpdateMutation();
  const { data: documentList = [] } = cfg.useListQuery();

  const nextLocalId = useMemo(() => {
    return documentList.length > 0
      ? documentList.reduce((max, item: any) => {
          const val = Number(item.localId ?? item.local_id) || 0;
          return val > max ? val : max;
        }, 0) + 1
      : 1;
  }, [documentList]);

  const nextId = useMemo(() => {
    return documentList.length > 0
      ? documentList.reduce((max, item: any) => {
          const val = Number(item.id) || 0;
          return val > max ? val : max;
        }, 0) + 1
      : 1;
  }, [documentList]);
  const displayRefId = initialData?.id ?? nextId;

  const [userSelectedParty, setUserSelectedParty] = useState<PartyItem | null | undefined>(undefined);
  const selectedParty = useMemo(() => {
    if (userSelectedParty !== undefined) return userSelectedParty;
    if (!initialData) return null;
    if (initialPartyId) {
      return (
        partyList.find((p) => String(p.id || p.partyId) === String(initialPartyId)) || {
          id: initialPartyId,
          name: initialPartyName,
          phone: initialPartyPhone,
          address: initialPartyAddress,
          type: cfg.partyType,
        }
      );
    }
    if (initialPartyName) {
      return {
        id: 0,
        name: initialPartyName,
        phone: initialPartyPhone || "",
        address: initialPartyAddress || "",
        type: cfg.partyType,
      };
    }
    return null;
  }, [
    userSelectedParty,
    initialData,
    partyList,
    initialPartyId,
    initialPartyName,
    initialPartyPhone,
    initialPartyAddress,
    cfg.partyType,
  ]);
  const setSelectedParty = (party: PartyItem | null) => setUserSelectedParty(party);

  const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
  const [partyAddress, setPartyAddress] = useState(initialPartyAddress || "");

  const [documentDate, setDocumentDate] = useState<string>(
    initial?.[cfg.dateField] || today()
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(
    initial?.deliveryDate || defaultDeliveryDate()
  );
  const [userLocalId, setUserLocalId] = useState<number | null>(() => {
    if (initialData?.localId) return Number(initialData.localId);
    if (initialData?.id) return Number(initialData.id);
    return null;
  });
  const localId = userLocalId !== null ? userLocalId : nextLocalId;
  const setLocalId = (val: number) => {
    setUserLocalId(val);
  };
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    initialData?.termsAndConditions || cfg.defaults.terms
  );
  const [signatureName, setSignatureName] = useState<string>(
    initialData?.signatureName || cfg.defaults.signatureName
  );
  const [signatureDesignation, setSignatureDesignation] = useState<string>(
    initialData?.signatureDesignation || cfg.defaults.signatureDesignation
  );

  const [details, setDetails] = useState<any[]>(() => {
    const initialDetails = initial?.[cfg.detailsField] as any[] | undefined;
    if (!initialDetails) return [];
    return initialDetails.map((d) => ({
      ...d,
      [priceField]: d.unitPrice,
    }));
  });

  const [vat, setVat] = useState<number>(Number(initialData?.vat ?? 0));
  const [deliveryCharge, setDeliveryCharge] = useState<number>(
    Number(initialData?.deliveryCharge ?? 0)
  );
  const [discount, setDiscount] = useState<number>(
    Number(initialData?.discount ?? 0)
  );

  const handleAddProduct = (product: ProductItem) => {
    const productId = String(product.id || product.pcode || "");
    const productCode = String(product.productCode || product.pcode || "");
    const productName = String(product.name || product.productName || "Product");
    const unit = String(product.unit || cfg.defaultUnit);
    const unitPrice = cfg.getProductPrice(product);

    const existingIdx = details.findIndex((d) => d.productId === productId);
    if (existingIdx >= 0) {
      const updated = [...details];
      const newQty = Number(updated[existingIdx].quantity || 0) + 1;
      updated[existingIdx] = {
        ...updated[existingIdx],
        quantity: newQty,
        total: Number((newQty * updated[existingIdx][priceField]).toFixed(2)),
      };
      setDetails(updated);
    } else {
      setDetails([
        ...details,
        {
          productId,
          productCode,
          productName,
          unit,
          quantity: 1,
          unitPrice,
          [priceField]: unitPrice,
          stock: Number(product.stock) || 0,
          total: unitPrice,
        },
      ]);
    }
  };

  const productSearch = useTradeProductSearch({
    allProducts,
    onAddProduct: handleAddProduct,
    mode: cfg.tradeMode,
  });

  const handleUpdateQuantity = (index: number, newQtyStr: string) => {
    const safeQty = Math.max(1, Number(newQtyStr) || 1);
    const updated = [...details];
    const price = Number(updated[index][priceField] || updated[index].unitPrice || 0);
    updated[index] = {
      ...updated[index],
      quantity: safeQty,
      total: Number((safeQty * price).toFixed(2)),
    };
    setDetails(updated);
  };

  const handleUpdatePrice = (index: number, newPriceStr: string) => {
    const safePrice = Math.max(0, Number(newPriceStr) || 0);
    const updated = [...details];
    const qty = Number(updated[index].quantity || 1);
    updated[index] = {
      ...updated[index],
      unitPrice: safePrice,
      [priceField]: safePrice,
      total: Number((qty * safePrice).toFixed(2)),
    };
    setDetails(updated);
  };

  const handleRequestDelete = (index: number) => {
    setDetails(details.filter((_, idx) => idx !== index));
  };

  // Calculations directly without useMemo
  const subtotal = details.reduce((acc, curr) => acc + (Number(curr.total) || 0), 0);
  const totalAmount = Math.max(
    0,
    subtotal + Number(vat) + Number(deliveryCharge) - Number(discount)
  );

  const isSubmitting = saveMutation.isPending || updateMutation.isPending;

  const handleReset = () => {
    setDetails([]);
    setSelectedParty(null);
    setPartyAddress("");
    setVat(0);
    setDeliveryCharge(0);
    setDiscount(0);
    setLocalId(nextLocalId);
    setDocumentDate(today());
    if (cfg.hasDeliveryDate) setDeliveryDate(defaultDeliveryDate());
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (details.length === 0) {
      showErrorToast(t(text.emptyItemsError));
      return;
    }

    const partyName = selectedParty ? selectedParty.name : "";
    if (!partyName) {
      showErrorToast(t(text.selectPartyError));
      return;
    }

    const partyPhone = selectedParty?.phone || "";
    const address = selectedParty?.address || partyAddress;
    const partyId = selectedParty?.id ? Number(selectedParty.id) : 0;

    const payload: any = {
      localId: Number(localId) || 1,
      [`${partyPrefix}Id`]: partyId,
      [`${partyPrefix}Name`]: partyName,
      [`${partyPrefix}Phone`]: partyPhone || "",
      [`${partyPrefix}Address`]: address || "",
      [cfg.dateField]: documentDate,
      ...(cfg.hasDeliveryDate ? { deliveryDate } : {}),
      subtotal,
      vat: Number(vat) || 0,
      deliveryCharge: Number(deliveryCharge) || 0,
      discount: Number(discount) || 0,
      totalAmount,
      termsAndConditions,
      signatureName,
      signatureDesignation,
      [cfg.detailsField]: details.map((d) => ({
        productId: String(d.productId),
        productCode: d.productCode,
        productName: d.productName,
        unit: d.unit,
        quantity: Number(d.quantity),
        unitPrice: Number(d[priceField] ?? d.unitPrice),
        total: Number(d.total),
      })),
    };

    try {
      if (isEdit && initialData?.id) {
        await updateMutation.mutateAsync({
          ...payload,
          id: initialData.id,
        });
      } else {
        await saveMutation.mutateAsync(payload);
      }
    } catch {
      // The mutation hook reports the error; keep the form open.
      return;
    }

    if (onSuccess) onSuccess();
    else navigate(cfg.listPath);
  };

  return (
    <FormKeyboardNav
      autoFocusFirst={false}
      className="flex w-full flex-col gap-2 px-2 py-1.5 sm:px-3 sm:py-2"
    >
      {/* Top Header Bar */}
      <TradeFormHeader
        title={
          docType === "workOrder"
            ? `${t(isEdit ? text.headerEdit : text.headerCreate)} (#${displayRefId})`
            : isEdit
            ? text.headerEdit
            : text.headerCreate
        }
        onReset={handleReset}
        onCancel={() => navigate(cfg.listPath)}
        extraActions={
          <Button
            type="button"
            onClick={() => handleSubmit()}
            label={isEdit ? t(text.updateLabel) : t(text.saveLabel)}
            color="var(--primary-color)"
            hoverColor="var(--primary-color-hover)"
            icon={<FaSave className="text-white text-xs" />}
            isLoading={isSubmitting}
            disabled={isSubmitting}
            className="!h-[var(--ui-control-h-xs)] !py-0 !px-3 text-[length:var(--ui-font-size-xs)] font-medium !rounded-md"
          />
        }
      />

      <form onSubmit={handleSubmit} className="w-full">
        {/* Workspace: Left Entry column + Right Summary rail */}
        <div className="grid grid-cols-1 items-start gap-2 xl:grid-cols-12">
          {/* ---------- Left Entry Column ---------- */}
          <div className="flex flex-col gap-2 xl:col-span-8">
            {/* Party & Document Meta Card */}
            <div className="ui-card p-2 sm:p-2.5">
              <div className={cfg.metaGridClass}>
                {/* Party Selector */}
                <TradePartySelector
                  partyType={partyPrefix}
                  label={t(text.partyLabel)}
                  required
                  selectedParty={selectedParty}
                  partyList={partyList}
                  onSelectParty={(party) => {
                    setSelectedParty(party);
                    if (party?.address) setPartyAddress(party.address);
                  }}
                  onOpenNewPartyModal={() => setIsPartyModalOpen(true)}
                  allowWalkIn={false}
                  autoFocus
                />

                {/* Ref ID (shown in grid for quotation; shown in header for workOrder) */}
                {docType !== "workOrder" && (
                  <TextInput
                    label={t(text.refLabel)}
                    required
                    type="number"
                    size="sm"
                    value={displayRefId}
                    readOnly
                    tabIndex={-1}
                    wrapperClass="!bg-[var(--ui-border)] cursor-default"
                    inputClass="font-bold tabular-nums !cursor-default pointer-events-none select-none"
                  />
                )}

                {/* Document Date */}
                <div>
                  <label className="ui-label block mb-1">
                    {t(text.dateLabel)}{" "}
                    <span className="text-[var(--ui-danger)]">*</span>
                  </label>
                  <DatePicker
                    value={documentDate}
                    onChange={(dateStr) => setDocumentDate(dateStr || today())}
                    size="md"
                    isClearable={false}
                    displayFormat="DD MMM, YYYY"
                    placeholder={t(text.datePlaceholder)}
                  />
                </div>

                {/* Delivery Date (work order only) */}
                {cfg.hasDeliveryDate && (
                  <div>
                    <label className="ui-label block mb-1">
                      {t("Delivery Date")}{" "}
                      <span className="text-[var(--ui-danger)]">*</span>
                    </label>
                    <DatePicker
                      value={deliveryDate}
                      onChange={(dateStr) => setDeliveryDate(dateStr || defaultDeliveryDate())}
                      size="md"
                      isClearable={false}
                      displayFormat="DD MMM, YYYY"
                      placeholder={t("Select delivery date")}
                    />
                  </div>
                )}
                {/* Party Address */}
                <TextInput
                  label={t(text.addressLabel)}
                  size="sm"
                  placeholder={t("Address")}
                  value={partyAddress}
                  onChange={(val) =>
                    setPartyAddress(typeof val === "string" ? val : (val as any)?.target?.value || "")
                  }
                />
              </div>
            </div>

            {/* Product Live Search & Barcode Scan Bar */}
            <TradeProductSearch
              search={productSearch}
              lineItems={details}
              mode={cfg.tradeMode}
              isProductAlreadyInList={(product) =>
                details.some(
                  (d) => d.productId === String(product.id || product.pcode)
                )
              }
              onToggleProduct={(product) => handleAddProduct(product)}
              autoFocus={false}
            />

            {/* Line Items Table using Shared TradeLineItemsTable */}
            <TradeLineItemsTable
              title={text.itemsTitle}
              subtotal={subtotal}
              lineItems={details}
              priceHeader="Unit Price (৳)"
              priceField={priceField}
              onUpdatePrice={handleUpdatePrice}
              onUpdateQuantity={handleUpdateQuantity}
              onRequestDelete={handleRequestDelete}
              emptyMessage={text.itemsEmpty}
            />

            {/* Terms and Conditions Card */}
            <div className="ui-card p-2 sm:p-2.5">
              <TradeNotesInput
                label={t(text.termsLabel)}
                value={termsAndConditions}
                onChange={setTermsAndConditions}
                placeholder={t(text.termsPlaceholder)}
                presets={cfg.notePresets}
              />
            </div>
          </div>

          {/* ---------- Right Summary Rail ---------- */}
          <aside className="flex flex-col gap-2 xl:sticky xl:top-[3.5rem] xl:col-span-4">
            {/* Financial Summary Card */}
            <div className="ui-card flex flex-col gap-2 p-2 sm:p-2.5">
              <h3 className="text-[13px] font-semibold text-[var(--ui-text)]">
                {t(text.summaryTitle)}
              </h3>

              <TradeLedgerSummary
                subtotal={subtotal}
                discount={discount}
                extraLabel="VAT & Delivery"
                extraAmount={Number(vat) + Number(deliveryCharge)}
                grandTotal={totalAmount}
              />

              <div className="flex flex-col gap-1.5 pt-1.5 border-t border-[var(--ui-border)]">
                <CurrencyInput
                  label={t(text.discountLabel)}
                  value={discount ? String(discount) : ""}
                  onChange={(val) => setDiscount(Number(val) || 0)}
                  navAnchor="after-items"
                />

                <CurrencyInput
                  label={t(text.vatLabel)}
                  value={vat ? String(vat) : ""}
                  onChange={(val) => setVat(Number(val) || 0)}
                />

                <CurrencyInput
                  label={t("Delivery Charge (৳):")}
                  value={deliveryCharge ? String(deliveryCharge) : ""}
                  onChange={(val) => setDeliveryCharge(Number(val) || 0)}
                />
              </div>
            </div>

            {/* Signatures Card */}
            <div className="ui-card flex flex-col gap-2 p-2 sm:p-2.5">
              <h3 className="text-[13px] font-semibold text-[var(--ui-text)]">
                {t(text.signatureTitle)}
              </h3>
              <TextInput
                label={t("Authorized Person")}
                size="sm"
                value={signatureName}
                onChange={(val) =>
                  setSignatureName(typeof val === "string" ? val : (val as any)?.target?.value || "")
                }
                placeholder={t(text.signatureNamePlaceholder)}
              />
              <TextInput
                label={t("Designation")}
                size="sm"
                value={signatureDesignation}
                onChange={(val) =>
                  setSignatureDesignation(typeof val === "string" ? val : (val as any)?.target?.value || "")
                }
                placeholder={t(text.signatureDesignationPlaceholder)}
              />
            </div>

            {/* Primary action at the end of the keyboard flow: Enter on the last field moves here,
                Enter here submits (the header button sits outside the form and is skipped). */}
            <div className="ui-card flex items-center p-2 sm:p-2.5">
              <Button
                type="submit"
                label={isEdit ? t(text.updateLabel) : t(text.saveLabel)}
                color="var(--primary-color)"
                hoverColor="var(--primary-color-hover)"
                icon={<FaSave className="text-white text-xs" />}
                isLoading={isSubmitting}
                disabled={isSubmitting}
                buttonClass="flex-1 !w-auto justify-center !py-2 text-[length:var(--ui-font-size-sm)] font-semibold !text-white"
              />
            </div>
          </aside>
        </div>
      </form>

      {/* Party Modal */}
      <PartyModal
        isOpen={isPartyModalOpen}
        onClose={() => setIsPartyModalOpen(false)}
        partyType={cfg.partyType}
      />
    </FormKeyboardNav>
  );
};

export default TradeDocumentForm;

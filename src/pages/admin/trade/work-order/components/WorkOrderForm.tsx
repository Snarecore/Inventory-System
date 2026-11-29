import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { FaSave } from "react-icons/fa";

import type { PartyItem, ProductItem } from "@/types";
import type { WorkOrderItem, WorkOrderDetail } from "@/types/work-order.types";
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
  useWorkOrderListQuery,
  useSaveWorkOrderMutation,
  useUpdateWorkOrderMutation,
} from "@/hooks/useWorkOrderQueries";

export interface WorkOrderFormProps {
  initialData?: WorkOrderItem | null;
  onSuccess?: () => void;
}

export const WorkOrderForm: React.FC<WorkOrderFormProps> = ({
  initialData,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isEdit = Boolean(initialData?.id);

  const { partyList } = useTradeParties("SUPPLIER");
  const { allProducts } = useTradeProducts();
  const saveMutation = useSaveWorkOrderMutation();
  const updateMutation = useUpdateWorkOrderMutation();
  const { data: workOrderList = [] } = useWorkOrderListQuery();

  const nextLocalId =
    workOrderList.length > 0
      ? workOrderList.reduce((max, item) => {
          const val = Math.max(Number(item.localId) || 0, Number(item.id) || 0);
          return val > max ? val : max;
        }, 0) + 1
      : 1;

  const [selectedParty, setSelectedParty] = useState<PartyItem | null>(null);
  const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [supplierAddress, setSupplierAddress] = useState("");

  const [orderDate, setOrderDate] = useState<string>(
    initialData?.orderDate || moment().format("YYYY-MM-DD")
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(
    initialData?.deliveryDate || moment().add(7, "days").format("YYYY-MM-DD")
  );
  const [isLocalIdTouched, setIsLocalIdTouched] = useState(false);
  const [localId, setLocalId] = useState<number>(() => {
    if (initialData?.localId) return Number(initialData.localId);
    if (initialData?.id) return Number(initialData.id);
    return nextLocalId;
  });
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    initialData?.termsAndConditions ||
      "• Supplier must deliver products by delivery date."
  );
  const [signatureName, setSignatureName] = useState<string>(
    initialData?.signatureName || "Procurement Manager"
  );
  const [signatureDesignation, setSignatureDesignation] = useState<string>(
    initialData?.signatureDesignation || "Head of Purchase"
  );

  const [details, setDetails] = useState<any[]>(() => {
    if (!initialData?.workOrderDetails) return [];
    return initialData.workOrderDetails.map((d) => ({
      ...d,
      buyPrice: d.unitPrice,
    }));
  });

  const [vat, setVat] = useState<number>(Number(initialData?.vat ?? 0));
  const [deliveryCharge, setDeliveryCharge] = useState<number>(
    Number(initialData?.deliveryCharge ?? 0)
  );
  const [discount, setDiscount] = useState<number>(
    Number(initialData?.discount ?? 0)
  );

  useEffect(() => {
    if (initialData) {
      setOrderDate(initialData.orderDate);
      setDeliveryDate(initialData.deliveryDate);
      setLocalId(initialData.localId ?? (initialData.id ? Number(initialData.id) : 1));
      setSupplierAddress(initialData.supplierAddress || "");
      setTermsAndConditions(initialData.termsAndConditions);
      setSignatureName(initialData.signatureName);
      setSignatureDesignation(initialData.signatureDesignation);
      setVat(Number(initialData.vat || 0));
      setDeliveryCharge(Number(initialData.deliveryCharge || 0));
      setDiscount(Number(initialData.discount || 0));
      setDetails(
        (initialData.workOrderDetails || []).map((d) => ({
          ...d,
          buyPrice: d.unitPrice,
        }))
      );

      if (initialData.supplierId) {
        const found = partyList.find(
          (p) => String(p.id || p.partyId) === String(initialData.supplierId)
        );
        if (found) {
          setSelectedParty(found);
        } else {
          setSelectedParty({
            id: initialData.supplierId,
            name: initialData.supplierName,
            phone: initialData.supplierPhone,
            address: initialData.supplierAddress,
            type: "SUPPLIER",
          });
        }
      } else {
        setWalkInName(initialData.supplierName || "");
        setWalkInPhone(initialData.supplierPhone || "");
      }
    } else if (!isLocalIdTouched && workOrderList.length > 0) {
      setLocalId(nextLocalId);
    }
  }, [initialData, partyList, workOrderList, isLocalIdTouched, nextLocalId]);

  const handleAddProduct = (product: ProductItem) => {
    const productId = String(product.id || product.pcode || "");
    const productCode = String(product.productCode || product.pcode || "");
    const productName = String(product.name || product.productName || "Product");
    const unit = String(product.unit || "Kg");
    const unitPrice = Number(product.buyPrice || product.costPrice || 0);

    const existingIdx = details.findIndex((d) => d.productId === productId);
    if (existingIdx >= 0) {
      const updated = [...details];
      const newQty = Number(updated[existingIdx].quantity || 0) + 1;
      updated[existingIdx] = {
        ...updated[existingIdx],
        quantity: newQty,
        total: Number((newQty * updated[existingIdx].buyPrice).toFixed(2)),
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
          buyPrice: unitPrice,
          stock: Number(product.stock) || 0,
          total: unitPrice,
        },
      ]);
    }
  };

  const productSearch = useTradeProductSearch({
    allProducts,
    onAddProduct: handleAddProduct,
    mode: "purchase",
  });

  const handleUpdateQuantity = (index: number, newQtyStr: string) => {
    const safeQty = Math.max(1, Number(newQtyStr) || 1);
    const updated = [...details];
    const price = Number(updated[index].buyPrice || updated[index].unitPrice || 0);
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
      buyPrice: safePrice,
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
    setWalkInName("");
    setWalkInPhone("");
    setSupplierAddress("");
    setVat(0);
    setDeliveryCharge(0);
    setDiscount(0);
    setIsLocalIdTouched(false);
    setLocalId(nextLocalId);
    setOrderDate(moment().format("YYYY-MM-DD"));
    setDeliveryDate(moment().add(7, "days").format("YYYY-MM-DD"));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (details.length === 0) {
      showErrorToast(t("Please add at least one product to the work order"));
      return;
    }

    const supplierName = selectedParty ? selectedParty.name : walkInName.trim();
    if (!supplierName) {
      showErrorToast(t("Please select or enter supplier name"));
      return;
    }

    const supplierPhone = selectedParty ? selectedParty.phone : walkInPhone.trim();
    const address = selectedParty ? selectedParty.address || supplierAddress : supplierAddress;
    const supplierId = selectedParty?.id ? Number(selectedParty.id) : 0;

    const payload: any = {
      localId: Number(localId) || 1,
      supplierId,
      supplierName,
      supplierPhone: supplierPhone || "",
      supplierAddress: address || "",
      orderDate,
      deliveryDate,
      subtotal,
      vat: Number(vat) || 0,
      deliveryCharge: Number(deliveryCharge) || 0,
      discount: Number(discount) || 0,
      totalAmount,
      termsAndConditions,
      signatureName,
      signatureDesignation,
      workOrderDetails: details.map((d) => ({
        productId: String(d.productId),
        productCode: d.productCode,
        productName: d.productName,
        unit: d.unit,
        quantity: Number(d.quantity),
        unitPrice: Number(d.buyPrice ?? d.unitPrice),
        total: Number(d.total),
      })),
    };

    if (isEdit && initialData?.id) {
      await updateMutation.mutateAsync({
        ...payload,
        id: initialData.id,
      });
    } else {
      await saveMutation.mutateAsync(payload);
    }

    if (onSuccess) onSuccess();
    else navigate("/admin/work-orders");
  };

  return (
    <FormKeyboardNav className="flex w-full flex-col gap-2 px-2 py-1.5 sm:px-3 sm:py-2">
      {/* Top Header Bar */}
      <TradeFormHeader
        title={isEdit ? "Edit Work Order" : "Create New Work Order"}
        invoiceNo={`#${localId || 1}`}
        onReset={handleReset}
        onCancel={() => navigate("/admin/work-orders")}
        extraActions={
          <Button
            type="button"
            onClick={() => handleSubmit()}
            label={isEdit ? "Update Work Order" : "Save Work Order"}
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
            {/* Supplier & Order Meta Card */}
            <div className="ui-card p-2 sm:p-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {/* Supplier Selector */}
                <TradePartySelector
                  partyType="supplier"
                  label={t("Supplier")}
                  required
                  selectedParty={selectedParty}
                  partyList={partyList}
                  onSelectParty={(party) => {
                    setSelectedParty(party);
                    if (party?.address) setSupplierAddress(party.address);
                  }}
                  onOpenNewPartyModal={() => setIsPartyModalOpen(true)}
                  allowWalkIn
                  walkInName={walkInName}
                  walkInPhone={walkInPhone}
                  onChangeWalkInName={setWalkInName}
                  onChangeWalkInPhone={setWalkInPhone}
                />

                {/* Local Ref / ID */}
                <TextInput
                  label={t("Work Order Ref #")}
                  required
                  type="number"
                  size="sm"
                  value={localId}
                  onChange={(val) => {
                    setIsLocalIdTouched(true);
                    setLocalId(Number(val) || 1);
                  }}
                  inputClass="font-bold tabular-nums"
                />

                {/* Order Date */}
                <div>
                  <label className="ui-label block mb-1">
                    {t("Order Date")}{" "}
                    <span className="text-[var(--ui-danger)]">*</span>
                  </label>
                  <DatePicker
                    value={orderDate}
                    onChange={(dateStr) =>
                      setOrderDate(dateStr || moment().format("YYYY-MM-DD"))
                    }
                    size="md"
                    isClearable={false}
                    displayFormat="DD MMM, YYYY"
                    placeholder={t("Select order date")}
                  />
                </div>

                {/* Delivery Date */}
                <div>
                  <label className="ui-label block mb-1">
                    {t("Delivery Date")}{" "}
                    <span className="text-[var(--ui-danger)]">*</span>
                  </label>
                  <DatePicker
                    value={deliveryDate}
                    onChange={(dateStr) =>
                      setDeliveryDate(
                        dateStr || moment().add(7, "days").format("YYYY-MM-DD")
                      )
                    }
                    size="md"
                    isClearable={false}
                    displayFormat="DD MMM, YYYY"
                    placeholder={t("Select delivery date")}
                  />
                </div>
              </div>

              {/* Supplier Address */}
              <div className="mt-2">
                <TextInput
                  label={t("Supplier Address")}
                  size="sm"
                  placeholder={t("Enter supplier address (e.g. Chittagong, Bangladesh)")}
                  value={supplierAddress}
                  onChange={(val) =>
                    setSupplierAddress(typeof val === "string" ? val : (val as any)?.target?.value || "")
                  }
                />
              </div>
            </div>

            {/* Product Live Search & Barcode Scan Bar */}
            <TradeProductSearch
              search={productSearch}
              lineItems={details}
              mode="purchase"
              isProductAlreadyInList={(product) =>
                details.some(
                  (d) => d.productId === String(product.id || product.pcode)
                )
              }
              onToggleProduct={(product) => handleAddProduct(product)}
            />

            {/* Line Items Table using Shared TradeLineItemsTable */}
            <TradeLineItemsTable
              title="Work Order Items List"
              subtotal={subtotal}
              lineItems={details}
              priceHeader="Unit Price (৳)"
              priceField="buyPrice"
              onUpdatePrice={handleUpdatePrice}
              onUpdateQuantity={handleUpdateQuantity}
              onRequestDelete={handleRequestDelete}
              emptyMessage="No products added to work order. Search and add products above."
            />

            {/* Terms and Conditions Card */}
            <div className="ui-card p-2 sm:p-2.5">
              <TradeNotesInput
                label={t("Supply Terms & Conditions")}
                value={termsAndConditions}
                onChange={setTermsAndConditions}
                placeholder={t("Enter supply terms & conditions...")}
                presets={[
                  "• Supplier must deliver products by delivery date.",
                  "• Packaging and seal must be intact on delivery.",
                  "• Inspection of quality before final acceptance.",
                  "• Payment within agreed credit terms.",
                ]}
              />
            </div>
          </div>

          {/* ---------- Right Summary Rail ---------- */}
          <aside className="flex flex-col gap-2 xl:sticky xl:top-[3.5rem] xl:col-span-4">
            {/* Financial Summary Card */}
            <div className="ui-card flex flex-col gap-2 p-2 sm:p-2.5">
              <h3 className="text-[13px] font-semibold text-[var(--ui-text)]">
                {t("Work Order Summary")}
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
                  label={t("Supplier Discount (৳):")}
                  value={discount ? String(discount) : ""}
                  onChange={(val) => setDiscount(Number(val) || 0)}
                />

                <CurrencyInput
                  label={t("Order VAT (৳):")}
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

            {/* Procurement Signatures Card */}
            <div className="ui-card flex flex-col gap-2 p-2 sm:p-2.5">
              <h3 className="text-[13px] font-semibold text-[var(--ui-text)]">
                {t("Procurement Authorization")}
              </h3>
              <TextInput
                label={t("Authorized Person")}
                size="sm"
                value={signatureName}
                onChange={(val) =>
                  setSignatureName(typeof val === "string" ? val : (val as any)?.target?.value || "")
                }
                placeholder={t("e.g. Procurement Manager")}
              />
              <TextInput
                label={t("Designation")}
                size="sm"
                value={signatureDesignation}
                onChange={(val) =>
                  setSignatureDesignation(typeof val === "string" ? val : (val as any)?.target?.value || "")
                }
                placeholder={t("e.g. Head of Purchase")}
              />
            </div>
          </aside>
        </div>
      </form>

      {/* Supplier Modal */}
      <PartyModal
        isOpen={isPartyModalOpen}
        onClose={() => setIsPartyModalOpen(false)}
        partyType="SUPPLIER"
      />
    </FormKeyboardNav>
  );
};

export default WorkOrderForm;

import React, { useRef, useEffect, useMemo } from "react";
import Modal from "@/components/modal/Modal";
import { FaPrint } from "react-icons/fa";
import { getUserInfo, getStoredUser } from "@/utils/auth-storage";
import { formatMoney } from "@/utils/formatters";
import { useBusinessProfileQuery } from "@/hooks/useBusinessProfile";
import { useInvoiceProfileSetupQuery } from "@/hooks/useInvoiceProfileSetup";
import type { InvoiceProfileSetupData } from "@/types/invoice-profile.types";
import moment from "moment";

export type TradeInvoiceType = "SALE" | "PURCHASE" | "SALES_RETURN" | "PURCHASE_RETURN";

export interface TradeInvoiceLineItem {
  id?: string | number;
  productName: string;
  productCode?: string;
  unit?: string;
  price: number;
  quantity: number;
  discount?: number;
  vat?: number;
  total: number;
  returnReason?: string;
  returnRemarks?: string;
}

export interface TradeInvoiceData {
  type: TradeInvoiceType;
  invoiceTitle?: string;
  invoiceNo: string;
  date?: string;
  status?: string;

  // Party
  partyTypeTitle?: string;
  partyName: string;
  partyPhone?: string;
  partyAddress?: string;

  // Payment / Channel
  paymentMethod?: string;
  cashAmount?: number;
  bankName?: string;
  bankAmount?: number;
  accountNo?: string;
  mfsName?: string;
  mfsAmount?: number;
  mfsPhone?: string;
  customerPaid?: number;
  returnAmount?: number;

  // Logistics & Attachments
  challanNo?: string;
  vehicleNo?: string;
  driverName?: string;
  driverPhone?: string;
  attachmentUrl?: string | null;

  // Items
  items: TradeInvoiceLineItem[];

  // Totals
  subtotal: number;
  discount?: number;
  vat?: number;
  deliveryCharge?: number;
  grandTotal: number;
  paidAmount?: number;
  dueAmount?: number;
  refundAmount?: number;
  previousDue?: number;
  previousDueInvoices?: TradeInvoiceDueItem[];
  totalDueWithCurrent?: number;

  notes?: string;
}

export interface TradeInvoiceDueItem {
  id?: string | number;
  invoiceNo: string;
  date?: string | null;
  payMode?: string;
  invoiceAmount: number;
  paidAmount: number;
  dueAmount: number;
}

export interface TradeInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: TradeInvoiceData | null;
  autoPrint?: boolean;
}

/**
 * Converts a numeric amount to English currency words (Taka)
 */
export function numberToWords(num: number): string {
  if (!num || isNaN(num) || num === 0) return "Zero taka only";
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const formatTens = (n: number): string => {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10].toLowerCase() : "");
  };

  const formatHundreds = (n: number): string => {
    let str = "";
    if (n >= 100) {
      str += ones[Math.floor(n / 100)] + " hundred ";
      n %= 100;
    }
    if (n > 0) {
      str += formatTens(n) + " ";
    }
    return str.trim();
  };

  let n = Math.floor(Math.abs(num));
  let words = "";

  if (n >= 10000000) {
    words += formatHundreds(Math.floor(n / 10000000)) + " crore ";
    n %= 10000000;
  }
  if (n >= 100000) {
    words += formatHundreds(Math.floor(n / 100000)) + " lakh ";
    n %= 100000;
  }
  if (n >= 1000) {
    words += formatHundreds(Math.floor(n / 1000)) + " thousand ";
    n %= 1000;
  }
  if (n > 0) {
    words += formatHundreds(n) + " ";
  }

  const result = (words.trim() ? words.trim() : "Zero") + " taka only";
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export interface TradeInvoiceDocumentProps {
  invoice: TradeInvoiceData;
  invoiceSetupOverride?: Partial<InvoiceProfileSetupData> | null;
  isPreview?: boolean;
  printRef?: React.RefObject<HTMLDivElement | null>;
}

export const TradeInvoiceDocument: React.FC<TradeInvoiceDocumentProps> = ({
  invoice: inv,
  invoiceSetupOverride,
  isPreview = false,
  printRef,
}) => {
  const { data: businessProfile } = useBusinessProfileQuery();
  const { data: fetchedInvoiceSetup } = useInvoiceProfileSetupQuery();
  const invoiceSetup = invoiceSetupOverride ?? fetchedInvoiceSetup;
  const userInfo = getUserInfo();

  const showLogo = invoiceSetup?.showLogo ?? true;
  const showBusinessName = invoiceSetup?.showBusinessName ?? true;
  const showAddress = invoiceSetup?.showAddress ?? true;
  const showPhone1 = invoiceSetup?.showPhone1 ?? true;
  const showPhone2 = invoiceSetup?.showPhone2 ?? true;
  const showEmail = invoiceSetup?.showEmail ?? true;
  const showWebsite = invoiceSetup?.showWebsite ?? true;
  const showTradeLicense = invoiceSetup?.showTradeLicenseNo ?? true;
  const showTin = invoiceSetup?.showTinNo ?? true;
  const showBin = invoiceSetup?.showBinNo ?? true;
  const showFooterMessage = invoiceSetup?.showFooterMessage ?? true;

  const isPurchase = inv?.type === "PURCHASE" || inv?.type === "PURCHASE_RETURN";
  const isReturn = inv?.type === "SALES_RETURN" || inv?.type === "PURCHASE_RETURN";

  // Pure English document title
  const docTitle =
    inv?.type === "SALE"
      ? "Invoice"
      : inv?.type === "PURCHASE"
      ? "Material Receiving Report (MRR)"
      : inv?.type === "SALES_RETURN"
      ? "SALES RETURN MEMO"
      : "PURCHASE RETURN MEMO";

  const partyRoleLabel =
    inv?.type === "SALE"
      ? "Bill To"
      : inv?.type === "PURCHASE"
      ? "Supplier"
      : inv?.type === "SALES_RETURN"
      ? "Return From"
      : "Return To";

  const due = Number(inv?.dueAmount ?? 0);
  const grandTotal = Number(inv?.grandTotal ?? 0);
  const paid = Number(inv?.paidAmount ?? 0);
  const currentInvNoKey = String(inv?.invoiceNo ?? "").trim().toLowerCase();
  const filteredPreviousDueInvoices = useMemo(() => {
    if (!Array.isArray(inv?.previousDueInvoices)) return [];
    return inv.previousDueInvoices.filter((dInv) => {
      if (!dInv || Number(dInv.dueAmount ?? 0) <= 0) return false;
      const dNo = String(dInv.invoiceNo ?? "").trim().toLowerCase();
      if (currentInvNoKey && dNo && dNo === currentInvNoKey) return false;
      return true;
    });
  }, [inv?.previousDueInvoices, currentInvNoKey]);
  const previousDue = Array.isArray(inv?.previousDueInvoices)
    ? filteredPreviousDueInvoices.reduce((s, d) => s + Number(d.dueAmount || 0), 0)
    : Number(inv?.previousDue ?? 0);
  const totalDue = due + previousDue;

  const paymentStatus =
    due <= 0
      ? { label: isReturn ? "REFUNDED" : "COMPLETED", color: "#047857", bg: "#ecfdf5", border: "#a7f3d0" }
      : paid > 0
      ? { label: "PARTIAL", color: "#b45309", bg: "#fffbeb", border: "#fde68a" }
      : { label: "PENDING", color: "#b91c1c", bg: "#fef2f2", border: "#fecaca" };

  // Words representation
  const wordsAmount = useMemo(() => {
    return numberToWords(grandTotal);
  }, [grandTotal]);

  // Business details
  const businessName =
    businessProfile?.businessName ||
    userInfo?.businessName ||
    (isPreview ? "Your Business Name" : "Shaha Enterprise");

  const user = getStoredUser();
  const businessAddress =
    businessProfile?.address || (isPreview ? "123 Commercial Road, Dhaka" : "");

  const phone1 =
    businessProfile?.businessPhone1 ||
    userInfo?.phone ||
    userInfo?.phoneNumber ||
    (isPreview ? "01700000000" : "");
  const phone2 =
    businessProfile?.businessPhone2 || (isPreview ? "01800000000" : "");
  const businessEmail =
    businessProfile?.businessEmail ||
    user?.email ||
    (isPreview ? "info@business.com" : "");
  const businessWebsite =
    businessProfile?.website || (isPreview ? "www.business.com" : "");
  const tradeLicenseNo =
    businessProfile?.tradeLicenseNo || (isPreview ? "TRAD-12345" : "");
  const tinNo =
    businessProfile?.tinNo || (isPreview ? "123456789012" : "");
  const binNo =
    businessProfile?.binNo || (isPreview ? "9876543210" : "");

  return (
        <div
          ref={printRef}
          className="trade-invoice-print-target bg-white text-black font-sans border border-slate-300 rounded-sm shadow-xs"
          style={{
            backgroundColor: "#ffffff",
            color: "#000000",
            padding: "22px 26px",
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "11px",
            lineHeight: "1.35",
            display: "flex",
            flexDirection: "column",
            minHeight: isPreview ? "460px" : "540px",
          }}
        >
          {/* 1. Top Corporate Header: Logo (Left) + Business Name & Address */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "8px",
              width: "100%",
              marginBottom: "8px",
            }}
          >
            {showLogo && businessProfile?.businessLogoUrl ? (
              <img
                src={businessProfile.businessLogoUrl}
                alt="Logo"
                style={{
                  maxHeight: "54px",
                  maxWidth: "60px",
                  width: "auto",
                  height: "auto",
                  objectFit: "contain",
                  flexShrink: 0,
                }}
              />
            ) : showLogo && isPreview ? (
              <div
                style={{
                  width: "46px",
                  height: "46px",
                  borderRadius: "6px",
                  border: "1px dashed #94a3b8",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "9px",
                  fontWeight: 600,
                  color: "#64748b",
                  flexShrink: 0,
                }}
              >
                LOGO
              </div>
            ) : null}
            <div style={{ flex: 1 }}>
              {showBusinessName && (
                <h1
                  style={{
                    color: "#000",
                    fontSize: "19px",
                    fontWeight: 400,
                    letterSpacing: "-0.2px",
                    lineHeight: "1.15",
                    margin: 0,
                  }}
                >
                  {businessName}
                </h1>
              )}
              {showAddress && businessAddress && (
                <div style={{ fontSize: "10.5px", color: "#000", marginTop: "1.5px", lineHeight: "1.3" }}>
                  {businessAddress}
                </div>
              )}
              <div style={{ fontSize: "10px", color: "#000", marginTop: "1.5px", lineHeight: "1.35" }}>
                {(showPhone1 || showPhone2) && (phone1 || phone2) && (
                  <div>
                    Phone: {showPhone1 ? phone1 : ""}
                    {showPhone1 && showPhone2 && phone1 && phone2 ? ", " : ""}
                    {showPhone2 ? phone2 : ""}
                  </div>
                )}
                {((showEmail && businessEmail) || (showWebsite && businessWebsite)) && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0 12px" }}>
                    {showEmail && businessEmail && <span>Email: {businessEmail}</span>}
                    {showWebsite && businessWebsite && <span>Web: {businessWebsite}</span>}
                  </div>
                )}
                {((showTradeLicense && tradeLicenseNo) ||
                  (showTin && tinNo) ||
                  (showBin && binNo)) && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0 10px", fontSize: "9.5px" }}>
                    {showTradeLicense && tradeLicenseNo && (
                      <span>TRAD: {tradeLicenseNo}</span>
                    )}
                    {showTin && tinNo && <span>TIN: {tinNo}</span>}
                    {showBin && binNo && <span>BIN: {binNo}</span>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Centered Underlined Document Title */}
          <div style={{ textAlign: "center", margin: "6px 0 10px 0" }}>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#0f172a",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
                letterSpacing: "0.4px",
              }}
            >
              {docTitle}
            </span>
          </div>

          {/* 3. Two Side-by-Side Bordered Info Boxes (Party Info Left + Invoice Meta Right) */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "stretch",
              gap: "8px",
              width: "100%",
              marginBottom: "9px",
            }}
          >
            {/* Left Box: Customer / Supplier Info */}
            <div
              style={{
                flex: 1.15,
                border: "1px solid #475569",
                padding: "5px 8px",
                fontSize: "9.5px",
                lineHeight: "1.35",
                color: "#000",
                fontWeight: 400,
                display: "flex",
                flexDirection: "column",
                gap: "2px",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "80px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  {isPurchase ? "Supplier Name" : "Customer Name"}
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ color: "#000", wordBreak: "break-word" }}>
                  {inv.partyName || "Walk-in Customer"}
                </span>
              </div>
              {inv.partyAddress && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                  <span style={{ width: "80px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                    Address
                  </span>
                  <span style={{ flexShrink: 0 }}>:</span>
                  <span style={{ color: "#000", wordBreak: "break-word" }}>{inv.partyAddress}</span>
                </div>
              )}
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "80px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  Phone No.
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ fontFamily: "monospace", color: "#000" }}>
                  {inv.partyPhone || "N/A"}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "80px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  Party Type
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ color: "#000" }}>{partyRoleLabel}</span>
              </div>
            </div>

            {/* Right Box: Invoice / Pay Mode Info */}
            <div
              style={{
                flex: 1,
                border: "1px solid #475569",
                padding: "5px 8px",
                fontSize: "9.5px",
                lineHeight: "1.35",
                color: "#000",
                fontWeight: 400,
                display: "flex",
                flexDirection: "column",
                gap: "2px",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  Pay Mode
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ color: "#000" }}>
                  {(() => {
                    const raw = String(inv.paymentMethod || "").trim().toUpperCase();
                    if (raw.includes("MULTI")) return "MULTI";
                    if (raw) return raw;
                    return due > 0 ? "CREDIT" : isReturn ? "REFUND" : "CASH";
                  })()}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  Invoice No
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ fontFamily: "monospace", color: "#000" }}>{inv.invoiceNo}</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", color: "#000" }}>
                  Invoice Date
                </span>
                <span style={{ flexShrink: 0 }}>:</span>
                <span style={{ fontFamily: "monospace", color: "#000" }}>
                  {inv.date
                    ? moment(inv.date).format("DD-MMM-YYYY").toUpperCase()
                    : moment().format("DD-MMM-YYYY").toUpperCase()}
                </span>
              </div>
              {isReturn && (
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", fontWeight: 500, color: "#475569" }}>
                    Status
                  </span>
                  <span style={{ flexShrink: 0 }}>:</span>
                  <span>
                    <span
                      style={{
                        display: "inline-block",
                        fontWeight: 700,
                        fontSize: "8.5px",
                        letterSpacing: "0.5px",
                        color: paymentStatus.color,
                        backgroundColor: paymentStatus.bg,
                        border: `1px solid ${paymentStatus.border}`,
                        borderRadius: "4px",
                        padding: "1px 6px",
                        lineHeight: "1.2",
                      }}
                    >
                      {paymentStatus.label}
                    </span>
                  </span>
                </div>
              )}
              {inv.challanNo && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                  <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", fontWeight: 500, color: "#475569" }}>
                    Challan No
                  </span>
                  <span style={{ flexShrink: 0 }}>:</span>
                  <span style={{ fontFamily: "monospace", color: "#0f172a" }}>{inv.challanNo}</span>
                </div>
              )}
              {inv.vehicleNo && (
                <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                  <span style={{ width: "70px", flexShrink: 0, whiteSpace: "nowrap", fontWeight: 500, color: "#475569" }}>
                    Vehicle / By
                  </span>
                  <span style={{ flexShrink: 0 }}>:</span>
                  <span style={{ color: "#0f172a" }}>
                    {inv.vehicleNo}
                    {inv.driverName ? ` (${inv.driverName})` : ""}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 4. Full-Grid Bordered Items Table with Total Footer Row */}
          <div style={{ width: "100%", marginBottom: "8px" }}>
            <table
              className="invoice-print-table"
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "10.5px",
              }}
            >
              <thead>
                <tr style={{ backgroundColor: "#f8fafc", color: "#000", fontWeight: 400 }}>
                <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "center", width: "42px", fontWeight: 400, whiteSpace: "nowrap" }}>
                    SL
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "center", width: "125px", fontWeight: 400 }}>
                    Code
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 8px", textAlign: "left", fontWeight: 400 }}>
                    Product Name
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "center", width: "48px", fontWeight: 400 }}>
                    Qty
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "center", width: "52px", fontWeight: 400 }}>
                    Unit
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "right", width: "70px", fontWeight: 400, whiteSpace: "nowrap" }}>
                    Unit Price
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "right", width: "58px", fontWeight: 400 }}>
                    Discount
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 6px", textAlign: "right", width: "54px", fontWeight: 400 }}>
                    VAT
                  </th>
                  <th style={{ border: "1px solid #64748b", padding: "5px 8px", textAlign: "right", width: "82px", fontWeight: 400, whiteSpace: "nowrap" }}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {inv.items && inv.items.length > 0 ? (
                  inv.items.map((item, idx) => {
                    const price = Number(item.price || 0);
                    const qty = Number(item.quantity || 1);
                    const itemDisc = Number(item.discount || 0);
                    const itemVat = Number(item.vat || 0);
                    const total = Number(item.total || price * qty);

                    return (
                      <tr key={idx}>
                        <td style={{ border: "1px solid #64748b", padding: "4px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                          {idx + 1}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontFamily: "monospace", fontSize: "10px" }}>
                          {item.productCode || "-"}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 8px", textAlign: "left" }}>
                          <div style={{ fontWeight: 400 }}>{item.productName}</div>
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                          {qty}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center" }}>
                          {(() => {
                            const u = (item.unit || "Pcs").trim();
                            return u.charAt(0).toUpperCase() + u.slice(1).toLowerCase();
                          })()}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(price)}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(itemDisc)}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(itemVat)}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 8px", textAlign: "right", fontFamily: "monospace", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(total)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={9}
                      style={{
                        border: "1px solid #64748b",
                        padding: "12px 8px",
                        textAlign: "center",
                        color: "#475569",
                      }}
                    >
                      No items recorded
                    </td>
                  </tr>
                )}

                {/* Table Total Row (matching reference style) */}
                <tr style={{ fontWeight: 500, backgroundColor: "#ffffff" }}>
                  <td
                    colSpan={3}
                    style={{
                      border: "1px solid #64748b",
                      padding: "5px 10px",
                      textAlign: "right",
                    }}
                  >
                    Total:
                  </td>
                  <td
                    style={{
                      border: "1px solid #64748b",
                      padding: "5px 6px",
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {inv.items?.reduce((acc, it) => acc + Number(it.quantity || 0), 0) || 0}
                  </td>
                  <td style={{ border: "1px solid #64748b", padding: "5px 6px" }} />
                  <td style={{ border: "1px solid #64748b", padding: "5px 6px" }} />
                  <td
                    style={{
                      border: "1px solid #64748b",
                      padding: "5px 6px",
                      textAlign: "right",
                      fontFamily: "monospace",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatMoney(inv.items?.reduce((acc, it) => acc + Number(it.discount || 0), 0) || 0)}
                  </td>
                  <td
                    style={{
                      border: "1px solid #64748b",
                      padding: "5px 6px",
                      textAlign: "right",
                      fontFamily: "monospace",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatMoney(inv.items?.reduce((acc, it) => acc + Number(it.vat || 0), 0) || 0)}
                  </td>
                  <td
                    style={{
                      border: "1px solid #64748b",
                      padding: "5px 8px",
                      textAlign: "right",
                      fontFamily: "monospace",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatMoney(inv.subtotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 5. In Word (Left) + Net Payable Breakdown (Right) */}
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "16px",
              width: "100%",
              marginBottom: "10px",
            }}
          >
            {/* Left: In Word + Payment Channels + Notes */}
            <div style={{ flex: 1, fontSize: "10px", lineHeight: "1.35" }}>
              <div style={{ marginBottom: "5px" }}>
                <span style={{ fontWeight: 600 }}>In Word : </span>
                <span style={{ fontWeight: 500 }}>{wordsAmount}</span>
              </div>

              {(Number(inv.cashAmount || 0) > 0 ||
                Number(inv.bankAmount || 0) > 0 ||
                Number(inv.mfsAmount || 0) > 0) && (
                <div style={{ fontSize: "9.5px", color: "#000", marginBottom: "5px", display: "flex", flexDirection: "column", gap: "2px" }}>
                  {Number(inv.cashAmount || 0) > 0 && (
                    <div>Cash: {formatMoney(Number(inv.cashAmount))}</div>
                  )}
                  {Number(inv.bankAmount || 0) > 0 && (
                    <div>Bank{inv.accountNo ? ` (${inv.accountNo})` : ""}: {formatMoney(Number(inv.bankAmount))}</div>
                  )}
                  {Number(inv.mfsAmount || 0) > 0 && (
                    <div>MFS{inv.mfsPhone ? ` (${inv.mfsPhone})` : ""}: {formatMoney(Number(inv.mfsAmount))}</div>
                  )}
                </div>
              )}

              {inv.notes && (
                <div
                  style={{
                    fontSize: "9.5px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#f8fafc",
                    padding: "4px 8px",
                    marginTop: "4px",
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Note: </span>
                  <span>{inv.notes}</span>
                </div>
              )}
            </div>

            {/* Right: Aligned Totals Breakdown */}
            <div
              style={{
                width: "255px",
                flexShrink: 0,
                fontSize: "10px",
                lineHeight: "1.35",
                display: "flex",
                flexDirection: "column",
                gap: "3px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                <span style={{ color: "#334155", whiteSpace: "nowrap" }}>Net Amount</span>
                <span style={{ width: "8px", textAlign: "center" }}>:</span>
                <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {formatMoney(inv.subtotal)}
                </span>
              </div>

              {Number(inv.discount ?? 0) > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                  <span style={{ color: "#334155", whiteSpace: "nowrap" }}>Discount</span>
                  <span style={{ width: "8px", textAlign: "center" }}>:</span>
                  <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    -{formatMoney(Number(inv.discount))}
                  </span>
                </div>
              )}

              {Number(inv.vat ?? 0) > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                  <span style={{ color: "#334155", whiteSpace: "nowrap" }}>VAT</span>
                  <span style={{ width: "8px", textAlign: "center" }}>:</span>
                  <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    +{formatMoney(Number(inv.vat))}
                  </span>
                </div>
              )}

              {Number(inv.deliveryCharge ?? 0) > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                  <span style={{ color: "#334155", whiteSpace: "nowrap" }}>Delivery Charge</span>
                  <span style={{ width: "8px", textAlign: "center" }}>:</span>
                  <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    +{formatMoney(Number(inv.deliveryCharge))}
                  </span>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: "6px",
                  fontWeight: 600,
                  fontSize: "10.5px",
                  paddingTop: "1px",
                }}
              >
                <span style={{ whiteSpace: "nowrap" }}>Net Payable Amount [Tk.]</span>
                <span style={{ width: "8px", textAlign: "center" }}>:</span>
                <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {formatMoney(inv.grandTotal)}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                <span style={{ color: "#334155", whiteSpace: "nowrap" }}>
                  {isReturn ? "Refunded Amount" : "Paid Amount"}
                </span>
                <span style={{ width: "8px", textAlign: "center" }}>:</span>
                <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {formatMoney(paid)}
                </span>
              </div>

              {due > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: "6px",
                    color: "#b91c1c",
                    fontWeight: 500,
                  }}
                >
                  <span style={{ whiteSpace: "nowrap" }}>Outstanding</span>
                  <span style={{ width: "8px", textAlign: "center" }}>:</span>
                  <span style={{ fontFamily: "monospace", width: "76px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {formatMoney(due)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 6. Outstanding Details Table (Only shown when there are previous outstanding invoices) */}
          {(filteredPreviousDueInvoices.length > 0 || previousDue > 0) && (
            <div style={{ marginTop: "8px", marginBottom: "10px" }}>
              <div style={{ fontSize: "10.5px", fontWeight: 500, marginBottom: "4px", color: "#0f172a" }}>
                <span style={{ textDecoration: "underline" }}>Outstanding Details</span> :
              </div>
              <table
                className="invoice-print-table"
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "10px",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#f8fafc", fontWeight: 500, color: "#1e293b" }}>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", width: "36px", fontWeight: 500 }}>
                      SN
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "left", fontWeight: 500 }}>
                      Invoice No
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontWeight: 500 }}>
                      Invoice Date
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontWeight: 500 }}>
                      Pay Mode
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontWeight: 500 }}>
                      Invoice Amt
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontWeight: 500 }}>
                      Paid Amount
                    </th>
                    <th style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontWeight: 500 }}>
                      Outstanding
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPreviousDueInvoices.length > 0 ? (
                    filteredPreviousDueInvoices.map((dInv, idx) => (
                      <tr key={dInv.id ?? dInv.invoiceNo ?? idx}>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                          {idx + 1}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", fontFamily: "monospace" }}>
                          {dInv.invoiceNo}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center", fontFamily: "monospace" }}>
                          {dInv.date ? moment(dInv.date).format("DD-MMM-YY").toUpperCase() : "-"}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center" }}>
                          {dInv.payMode || "Credit"}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(Number(dInv.invoiceAmount || 0))}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(Number(dInv.paidAmount || 0))}
                        </td>
                        <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                          {formatMoney(Number(dInv.dueAmount || 0))}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center" }}>1</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px" }}>Previous Balance</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center" }}>-</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "center" }}>Credit</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right" }}>-</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right" }}>-</td>
                      <td style={{ border: "1px solid #64748b", padding: "4px 6px", textAlign: "right", fontFamily: "monospace", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                        {formatMoney(previousDue)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div
                style={{
                  textAlign: "right",
                  marginTop: "5px",
                  fontSize: "10.5px",
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                Total Outstanding Amount :{" "}
                <span style={{ fontFamily: "monospace" }}>
                  {formatMoney(
                    filteredPreviousDueInvoices.length > 0
                      ? filteredPreviousDueInvoices.reduce((s, d) => s + Number(d.dueAmount || 0), 0)
                      : previousDue
                  )}
                </span>
              </div>
            </div>
          )}

          {/* 7 & 8. Bottom Signatures + Footer anchored to bottom of page */}
          <div style={{ marginTop: "auto", paddingTop: "32px", width: "100%" }}>
            {/* Signatures Area */}
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-end",
                width: "100%",
                paddingTop: "8px",
              }}
            >
              <div
                style={{
                  width: "170px",
                  borderTop: "1px solid #475569",
                  textAlign: "center",
                  paddingTop: "4px",
                  fontSize: "10.5px",
                  fontWeight: 500,
                  color: "#334155",
                }}
              >
                {isPurchase ? "Supplier Signature" : "Customer Signature"}
              </div>
              <div
                style={{
                  width: "170px",
                  borderTop: "1px solid #475569",
                  textAlign: "center",
                  paddingTop: "4px",
                  fontSize: "10.5px",
                  fontWeight: 500,
                  color: "#334155",
                }}
              >
                Authorized Signature
              </div>
            </div>

            {showFooterMessage && (
              <div
                style={{
                  marginTop: "14px",
                  paddingTop: "6px",
                  borderTop: "1px dashed #cbd5e1",
                  textAlign: "center",
                  fontSize: "9.5px",
                  color: "#64748b",
                }}
              >
                <p style={{ margin: 0, fontWeight: 600, color: "#334155" }}>
                  {businessProfile?.description ||
                    "Goods once sold are not returnable. Thank you for your business!"}
                </p>
              </div>
            )}
          </div>
        </div>
  );
};

export const TradeInvoiceModal: React.FC<TradeInvoiceModalProps> = ({
  isOpen,
  onClose,
  invoice,
  autoPrint = false,
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const inv = invoice;

  const docTitle =
    inv?.type === "SALE"
      ? "Invoice"
      : inv?.type === "PURCHASE"
      ? "Material Receiving Report (MRR)"
      : inv?.type === "SALES_RETURN"
      ? "SALES RETURN MEMO"
      : "PURCHASE RETURN MEMO";

  const modalTitle = inv?.invoiceTitle || docTitle;

  const handlePrint = () => {
    const invoiceElement = printRef.current;
    if (!invoiceElement) return;

    const printWindow = window.open("", "_blank", "width=880,height=960");
    if (!printWindow) {
      const printStyle = document.createElement("style");
      printStyle.media = "print";
      printStyle.textContent = `
        @page {
          size: A4 portrait;
          margin: 8mm 10mm;
        }
        body * {
          visibility: hidden !important;
        }
        .trade-invoice-print-target,
        .trade-invoice-print-target * {
          visibility: visible !important;
        }
        .trade-invoice-print-target {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          width: 100% !important;
          border: none !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
      `;
      document.head.appendChild(printStyle);
      try {
        window.print();
      } finally {
        printStyle.remove();
        if (autoPrint) onClose();
      }
      return;
    }

    const doc = printWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
              box-sizing: border-box !important;
            }
            @page {
              size: A4 portrait;
              margin: 8mm 10mm;
            }
            html, body {
              margin: 0;
              padding: 0;
              width: 100%;
              height: 100%;
              background: #ffffff !important;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              font-size: 11px;
              line-height: 1.35;
              color: #0f172a;
              -webkit-font-smoothing: antialiased;
            }
            .a4-container {
              width: 100%;
              max-width: 100%;
              min-height: 277mm;
              margin: 0 auto;
              background: #ffffff !important;
              padding: 0;
              display: flex;
              flex-direction: column;
            }
            #print-root > div {
              flex: 1;
              display: flex !important;
              flex-direction: column !important;
              min-height: 277mm !important;
              border: none !important;
            }
            table {
              border-collapse: collapse;
              width: 100%;
            }
            .no-print {
              display: none !important;
            }
          </style>
        </head>
        <body style="background: #ffffff; margin: 0; padding: 0;">
          <div id="print-root" class="a4-container"></div>
        </body>
      </html>
    `);
    doc.close();

    // Safely assign title as a DOM property
    doc.title = `${docTitle} - ${inv?.invoiceNo || ""}`;

    // Safely clone DOM node to avoid HTML injection
    const container = doc.getElementById("print-root");
    if (container) {
      container.appendChild(invoiceElement.cloneNode(true));
    }

    printWindow.focus();
    setTimeout(() => {
      try {
        printWindow.print();
      } catch (err) {
        console.error("Print trigger error:", err);
      }
    }, 300);
    printWindow.onafterprint = () => {
      printWindow.close();
    };
    if (autoPrint) onClose();
  };

  useEffect(() => {
    if (isOpen && autoPrint && invoice) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoPrint, invoice]);

  if (!isOpen || !inv) return null;

  const invoiceContent = (
    <div className="space-y-4">
      <TradeInvoiceDocument invoice={inv} printRef={printRef} />

      {!autoPrint && (
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            style={{ backgroundColor: "#01306B" }}
            className="px-5 py-1.5 text-xs font-bold text-white hover:opacity-95 border border-transparent rounded transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
          >
            <FaPrint className="text-xs" />
            <span>Print Invoice</span>
          </button>
        </div>
      )}
    </div>
  );

  if (autoPrint) {
    return (
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: "-10000px",
          width: "760px",
          padding: "14px 20px",
          boxSizing: "border-box",
          pointerEvents: "none",
        }}
      >
        {invoiceContent}
      </div>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      maxWidth="w-full max-w-[760px]"
    >
      {invoiceContent}
    </Modal>
  );
};

export default TradeInvoiceModal;


import type { AccessUser } from "@/utils/access-user";

export interface QuotationDetail {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface QuotationItem {
  id?: number;
  localId?: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  quotationDate: string;
  subtotal: number;
  vat: number;
  deliveryCharge: number;
  discount: number;
  totalAmount: number;
  termsAndConditions: string;
  signatureName: string;
  signatureDesignation: string;
  quotationDetails: QuotationDetail[];
}

export interface SaveQuotationPayload {
  accessUser: AccessUser;
  localId: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  quotationDate: string;
  subtotal: number;
  vat: number;
  deliveryCharge: number;
  discount: number;
  totalAmount: number;
  termsAndConditions: string;
  signatureName: string;
  signatureDesignation: string;
  quotationDetails: QuotationDetail[];
}

export interface UpdateQuotationPayload extends SaveQuotationPayload {
  id: number;
}

export interface ViewQuotationPayload {
  accessUser: AccessUser;
}

export interface DeleteQuotationPayload {
  accessUser: AccessUser;
  id: number;
}

export interface QuotationApiResponse {
  status?: string;
  msg?: string;
  message?: string;
  data?: any;
  quotationList?: QuotationItem[];
}

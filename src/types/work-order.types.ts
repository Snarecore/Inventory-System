import type { AccessUser } from "@/utils/access-user";

export interface WorkOrderDetail {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface WorkOrderItem {
  id?: number;
  localId?: number;
  supplierId: number;
  supplierName: string;
  supplierPhone: string;
  supplierAddress: string;
  orderDate: string;
  deliveryDate: string;
  subtotal: number;
  vat: number;
  deliveryCharge: number;
  discount: number;
  totalAmount: number;
  termsAndConditions: string;
  signatureName: string;
  signatureDesignation: string;
  workOrderDetails: WorkOrderDetail[];
}

export interface SaveWorkOrderPayload {
  accessUser: AccessUser;
  localId: number;
  supplierId: number;
  supplierName: string;
  supplierPhone: string;
  supplierAddress: string;
  orderDate: string;
  deliveryDate: string;
  subtotal: number;
  vat: number;
  deliveryCharge: number;
  discount: number;
  totalAmount: number;
  termsAndConditions: string;
  signatureName: string;
  signatureDesignation: string;
  workOrderDetails: WorkOrderDetail[];
}

export interface UpdateWorkOrderPayload extends SaveWorkOrderPayload {
  id: number;
}

export interface ViewWorkOrderPayload {
  accessUser: AccessUser;
}

export interface DeleteWorkOrderPayload {
  accessUser: AccessUser;
  id: number;
}

export interface WorkOrderApiResponse {
  status?: string;
  msg?: string;
  message?: string;
  data?: any;
  workOrderList?: WorkOrderItem[];
}

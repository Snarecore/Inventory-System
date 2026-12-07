import apiConfig from "@/config/api.json";
import { assertApiSuccess, postData } from "@/services/api-service";
import { buildAccessUser } from "@/utils/access-user";
import type { PurchaseChallanSettings } from "@/types";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readBool = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : value == null ? fallback : Boolean(value);

const readId = (value: unknown): number | string | null =>
  typeof value === "number" || typeof value === "string" ? value : null;

/**
 * Normalizes the raw get-purchase-challan-settings response (which may be wrapped
 * in `data` / `settings` and may use legacy field names) into PurchaseChallanSettings.
 */
export function normalizePurchaseChallanSettings(raw: unknown): PurchaseChallanSettings {
  const root = isRecord(raw) ? raw : {};
  const data = isRecord(root.data) ? root.data : isRecord(root.settings) ? root.settings : root;

  return {
    id: readId(data.id),
    orgId: readId(data.orgId),
    branchId: readId(data.branchId),
    showChallanRefNo: readBool(data.showChallanRefNo ?? data.showChallanNo, true),
    showChallanDate: readBool(data.showChallanDate ?? data.showDeliveryDate, true),
    showVatChallan: readBool(data.showVatChallan, false),
    showVatChallanDate: readBool(data.showVatChallanDate, false),
    attachments: readBool(data.attachments ?? data.enableAttachments, true),
    remarks: readBool(data.remarks ?? data.showNotes, true),
    vehicleNumber: readBool(data.vehicleNumber ?? data.showVehicleNo, true),
    capacityCft: readBool(data.capacityCft, true),
    driverName: readBool(data.driverName ?? data.showDriverName, true),
    driverPhone: readBool(data.driverPhone ?? data.showDriverPhone, true),
  };
}

export async function fetchPurchaseChallanSettings(): Promise<unknown> {
  return postData<unknown>({
    url: apiConfig.purchase.purchaseChallanSettingsUrl,
    body: { accessUser: buildAccessUser() },
  });
}

export async function savePurchaseChallanSettings(
  settings: PurchaseChallanSettings
): Promise<unknown> {
  const payload: Record<string, unknown> = {
    accessUser: buildAccessUser(),
    showChallanRefNo: Boolean(settings.showChallanRefNo),
    showChallanDate: Boolean(settings.showChallanDate),
    showVatChallan: Boolean(settings.showVatChallan),
    showVatChallanDate: Boolean(settings.showVatChallanDate),
    attachments: Boolean(settings.attachments),
    remarks: Boolean(settings.remarks),
    vehicleNumber: Boolean(settings.vehicleNumber),
    capacityCft: Boolean(settings.capacityCft),
    driverName: Boolean(settings.driverName),
    driverPhone: Boolean(settings.driverPhone),
    showChallanNo: Boolean(settings.showChallanRefNo),
    showDeliveryDate: Boolean(settings.showChallanDate),
    showNotes: Boolean(settings.remarks),
    showVehicleNo: Boolean(settings.vehicleNumber),
    enableAttachments: Boolean(settings.attachments),
    showAttachments: Boolean(settings.attachments),
  };

  if (settings.id) payload.id = settings.id;

  const response = await postData<unknown>({
    url: apiConfig.purchase.insertOrUpdatePurchaseChallanSettingsUrl,
    body: payload,
  });

  return assertApiSuccess(response, "Failed to update challan settings");
}

/**
 * Shared helpers for unwrapping loosely-shaped backend list responses.
 */

/**
 * Returns `raw` when it is already an array, otherwise the first array found
 * at `raw[key]` for the given keys (checked in order). Falls back to `[]`.
 *
 * pickArray(raw, ["data", "customerDueList"]) is equivalent to:
 *   Array.isArray(raw) ? raw
 *   : Array.isArray(raw?.data) ? raw.data
 *   : Array.isArray(raw?.customerDueList) ? raw.customerDueList
 *   : []
 */
export const pickArray = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  for (const key of keys) {
    const value = raw?.[key];
    if (Array.isArray(value)) return value;
  }
  return [];
};

type PartyLookupEntry = Record<string, unknown>;

/**
 * Recursively extracts plain-object party records from a list response,
 * looking through the given collection keys and finally `data`.
 */
export const extractPartyRecords = (
  response: unknown,
  collectionKeys: string[]
): PartyLookupEntry[] => {
  if (Array.isArray(response)) {
    return response.filter(
      (item): item is PartyLookupEntry =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }
  if (!response || typeof response !== "object") return [];

  const record = response as Record<string, unknown>;
  for (const key of collectionKeys) {
    const collection = record[key];
    if (Array.isArray(collection)) return extractPartyRecords(collection, collectionKeys);
  }
  return extractPartyRecords(record.data, collectionKeys);
};

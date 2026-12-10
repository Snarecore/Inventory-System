import type { TradeLineItem } from "@/hooks/useTradeLineItems";
import type { ProductItem } from "@/types";
import { getProductConversionFactor, getProductEffectiveUnit } from "@/utils/product-unit";

function decimalParts(value: number | string) {
  const text = String(value).trim();
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
  if (!match || !Number.isFinite(Number(text)) || (!match[2] && !match[3])) return null;

  const fraction = match[3] ?? "";
  const digits = BigInt(`${match[1]}${match[2]}${fraction}`);
  if (digits === 0n || Number(text) === 0) return { digits: 0n, scale: 0 };
  return { digits, scale: fraction.length - Number(match[4] ?? 0) };
}

export function sumSaleQuantities(...values: (number | string)[]): number {
  const parts = values.map(decimalParts);
  if (parts.some((part) => part === null)) return NaN;

  const scale = Math.max(0, ...parts.map((part) => part.scale));
  const total = parts.reduce(
    (sum, part) => sum + part.digits * 10n ** BigInt(scale - part.scale),
    0n
  );
  return Number(`${total}e-${scale}`);
}

export function getAvailableProductStock(product: ProductItem): number {
  const stock = Number(product.quantity ?? product.stock ?? product.qty ?? 0);
  return Number.isFinite(stock) ? Math.max(0, stock) : 0;
}

function getSaleUnitFactor(product: ProductItem, unit: string): number | null {
  const effectiveUnit = getProductEffectiveUnit(product).toLowerCase();
  if (!unit || unit.trim().toLowerCase() === effectiveUnit) return 1;

  const primaryUnit = String(product.primaryUnit || product.unit || "").trim().toLowerCase();
  const factor = unit.trim().toLowerCase() === primaryUnit ? getProductConversionFactor(product) : null;
  return factor && Number.isFinite(factor) ? factor : null;
}

export function getProductStockInSaleUnit(product: ProductItem, unit: string): number {
  const factor = getSaleUnitFactor(product, unit);
  if (!factor) return 0;
  const stock = getAvailableProductStock(product);
  if (factor === 1 || stock === 0) return stock;

  const quotient = stock / factor;
  if (!Number.isFinite(quotient) || quotient === 0) return 0;
  const rounded = Number(quotient.toPrecision(15));
  const roundingDifference = sumSaleQuantities(toStockQuantity(rounded, factor), -stock);
  if (roundingDifference === 0) return rounded;
  if (sumSaleQuantities(toStockQuantity(quotient, factor), -stock) <= 0) return quotient;
  // A non-terminating decimal conversion must never round above the stock limit.
  return roundingDifference < 0 ? rounded : quotient - quotient * Number.EPSILON;
}

export function getSaleLineLimit(item: TradeLineItem): number {
  return sumSaleQuantities(Math.max(0, Number(item.stock) || 0), item.originalQty ?? 0);
}

export function matchesSaleProduct(item: TradeLineItem, product: ProductItem): boolean {
  const id = String(item.productId ?? "").trim();
  const code = item.productCode.trim().toLowerCase();
  return Boolean(
    (id && [product.id, product.productId].some((key) => String(key ?? "").trim() === id)) ||
    (code && [product.pcode, product.productCode].some((key) => key?.trim().toLowerCase() === code))
  );
}

function toStockQuantity(value: string | number, factor: number): string {
  const quantity = decimalParts(value);
  const multiplier = decimalParts(factor);
  return `${quantity.digits * multiplier.digits}e${-(quantity.scale + multiplier.scale)}`;
}

export function getSaleStockError(
  items: TradeLineItem[],
  products: ProductItem[],
  originalItems: TradeLineItem[]
): string | undefined {
  const requestedByProduct = new Map<ProductItem, { name: string; quantities: string[] }>();

  for (const item of items) {
    if (!decimalParts(item.quantity) || Number(item.quantity) <= 0) {
      return `Please enter a valid quantity for "${item.productName}"`;
    }
    const returned = Math.max(0, item.returnedQty ?? 0);
    if (sumSaleQuantities(item.quantity, -returned) < 0) {
      return `Quantity for "${item.productName}" cannot be less than the returned quantity (${returned})`;
    }

    const product = products.find((candidate) => matchesSaleProduct(item, candidate));
    const factor = product && getSaleUnitFactor(product, item.unit);
    if (!product || !factor) return `Could not verify available stock for "${item.productName}"`;

    const requested = requestedByProduct.get(product) ?? { name: item.productName, quantities: [] };
    requested.quantities.push(toStockQuantity(item.quantity, factor), toStockQuantity(-returned, factor));
    requestedByProduct.set(product, requested);
  }

  for (const [product, { name, quantities }] of requestedByProduct) {
    const available = getAvailableProductStock(product);
    const allocated = originalItems.filter((item) => matchesSaleProduct(item, product)).map((item) => {
      const factor = getSaleUnitFactor(product, item.unit);
      const original = item.originalQty ?? Number(item.quantity);
      if (!factor || !Number.isFinite(original) || original <= 0) return "0";
      const returned = Math.min(original, Math.max(0, item.returnedQty ?? 0));
      return toStockQuantity(sumSaleQuantities(original, -returned), factor);
    });
    const limit = sumSaleQuantities(available, ...allocated);
    const difference = sumSaleQuantities(
      available,
      ...allocated,
      ...quantities.map((quantity) => quantity.startsWith("-") ? quantity.slice(1) : `-${quantity}`)
    );
    if (!Number.isFinite(difference) || difference < 0) {
      return `Quantity for "${name}" cannot exceed available stock (${limit} ${getProductEffectiveUnit(product)})`;
    }
  }
}

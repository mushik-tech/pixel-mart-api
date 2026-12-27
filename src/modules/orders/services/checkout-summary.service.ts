import type { ObjectId } from "mongodb";

import {
  getResolvedCart,
  resolveAvailableProduct,
  type ResolvedAvailableCartItem,
  type ResolvedUnavailableCartItem,
} from "../../cart/services/cart.service.ts";

export type CheckoutMode = "cart" | "buy_now";

function serializeSummaryItem(item: ResolvedAvailableCartItem) {
  const quantity = Math.max(1, item.quantity);
  const lineSubtotal = item.regularPrice * quantity;
  const lineTotal = item.effectivePrice * quantity;
  const lineDiscount = lineSubtotal - lineTotal;

  return {
    productId: item.productId,
    name: item.name,
    thumbnailUrl: item.thumbnailUrl,
    fileType: item.fileType,
    quantity,
    seller: item.seller,
    regularPrice: item.regularPrice,
    discountPrice: item.discountPrice,
    effectivePrice: item.effectivePrice,
    currency: item.currency,
    lineSubtotal,
    lineDiscount,
    lineTotal,
  };
}

function buildSummary(
  mode: CheckoutMode,
  items: ResolvedAvailableCartItem[],
  unavailableItems: ResolvedUnavailableCartItem[] = [],
) {
  const summaryItems = items.map(serializeSummaryItem);
  const subtotal = summaryItems.reduce(
    (total, item) => total + item.lineSubtotal,
    0,
  );
  const discountTotal = summaryItems.reduce(
    (total, item) => total + item.lineDiscount,
    0,
  );
  const totalAmount = summaryItems.reduce(
    (total, item) => total + item.lineTotal,
    0,
  );
  const itemCount = summaryItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return {
    mode,
    items: summaryItems,
    unavailableItems,
    subtotal,
    discountTotal,
    totalAmount,
    itemCount,
    currency: "BDT" as const,
  };
}

/**
 * Builds the pre-payment order summary:
 * - without productId: available items currently in the buyer's cart
 * - with productId: a direct Buy Now summary for that one product (cart untouched)
 */
export async function getCheckoutSummary(
  userId: ObjectId,
  productId: ObjectId | null,
) {
  if (productId) {
    const product = await resolveAvailableProduct(productId);
    return buildSummary("buy_now", [product]);
  }

  const resolvedItems = await getResolvedCart(userId);
  const availableItems: ResolvedAvailableCartItem[] = [];
  const unavailableItems: ResolvedUnavailableCartItem[] = [];

  for (const item of resolvedItems) {
    if (item.available) {
      availableItems.push(item);
    } else {
      unavailableItems.push(item);
    }
  }

  return buildSummary("cart", availableItems, unavailableItems);
}

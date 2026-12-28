import crypto from "node:crypto";
import { ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  COMMISSION_RATE_BPS,
  calculateCommissionAmount,
  type OrderDocument,
  type OrderItemDocument,
} from "../models/order.model.ts";
import { getCheckoutSummary } from "./checkout-summary.service.ts";

export const orders = db.collection<OrderDocument>("orders");

function generateOrderNumber(now: Date): string {
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `PM-${datePart}-${randomPart}`;
}

export async function ensureOrderIndexes() {
  await orders.createIndexes([
    { key: { orderNumber: 1 }, name: "orderNumber_unique", unique: true },
    { key: { buyerId: 1, createdAt: -1 }, name: "buyerId_createdAt" },
    { key: { status: 1, createdAt: -1 }, name: "status_createdAt" },
    { key: { status: 1, paidAt: -1 }, name: "status_paidAt" },
    {
      key: { "items.sellerId": 1, status: 1, paidAt: -1 },
      name: "seller_sales",
    },
  ]);
}

/**
 * Creates one pending order with immutable item snapshots from the live
 * checkout summary (cart mode when productId is null, Buy Now otherwise).
 */
export async function createOrderFromCheckout(
  buyerId: ObjectId,
  productId: ObjectId | null,
): Promise<OrderDocument> {
  const summary = await getCheckoutSummary(buyerId, productId);

  if (summary.items.length === 0) {
    throw new HttpError(
      400,
      summary.unavailableItems.length > 0
        ? "No available cart items to check out"
        : "Your cart is empty",
    );
  }

  const now = new Date();
  const items: OrderItemDocument[] = summary.items.map((item) => {
    const quantity = Math.max(1, item.quantity);
    const lineTotal = item.lineTotal;
    const commissionAmount = calculateCommissionAmount(lineTotal);

    return {
      productId: new ObjectId(item.productId),
      sellerId: new ObjectId(item.seller.id),
      sellerStoreName: item.seller.storeName,
      productName: item.name,
      quantity,
      unitRegularPrice: item.regularPrice,
      unitPaidPrice: item.effectivePrice,
      lineTotal,
      commissionRateBps: COMMISSION_RATE_BPS,
      commissionAmount,
      sellerNetAmount: lineTotal - commissionAmount,
    };
  });

  const order: OrderDocument = {
    _id: new ObjectId(),
    orderNumber: generateOrderNumber(now),
    buyerId,
    status: "pending",
    currency: "BDT",
    subtotal: summary.subtotal,
    discountTotal: summary.discountTotal,
    totalAmount: summary.totalAmount,
    itemCount: summary.itemCount,
    items,
    paidAt: null,
    failedAt: null,
    cancelledAt: null,
    createdAt: now,
    updatedAt: now,
  };

  await orders.insertOne(order);
  return order;
}

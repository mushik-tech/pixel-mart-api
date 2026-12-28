import type { ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import type { PaymentDocument } from "../../payments/models/payment.model.ts";
import { orders } from "./order.service.ts";

const payments = db.collection<PaymentDocument>("payments");

function toIsoDate(value: Date | null): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

/** Returns every order belonging to one buyer, newest first, with payment status. */
export async function listOrdersForBuyer(buyerId: ObjectId) {
  const buyerOrders = await orders
    .find({ buyerId })
    .sort({ createdAt: -1 })
    .toArray();

  if (buyerOrders.length === 0) {
    return [];
  }

  const paymentDocs = await payments
    .find(
      { orderId: { $in: buyerOrders.map((order) => order._id) } },
      { projection: { orderId: 1, status: 1 } },
    )
    .toArray();

  const paymentStatusByOrderId = new Map(
    paymentDocs.map((payment) => [
      payment.orderId.toHexString(),
      payment.status,
    ]),
  );

  return buyerOrders.map((order) => ({
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: paymentStatusByOrderId.get(order._id.toHexString()) ?? null,
    currency: order.currency,
    subtotal: order.subtotal,
    discountTotal: order.discountTotal,
    totalAmount: order.totalAmount,
    itemCount: order.itemCount,
    items: order.items.map((item) => ({
      productId: item.productId.toHexString(),
      productName: item.productName,
      sellerStoreName: item.sellerStoreName,
      quantity: item.quantity,
      unitRegularPrice: item.unitRegularPrice,
      unitPaidPrice: item.unitPaidPrice,
      lineTotal: item.lineTotal,
    })),
    paidAt: toIsoDate(order.paidAt),
    failedAt: toIsoDate(order.failedAt),
    cancelledAt: toIsoDate(order.cancelledAt),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  }));
}

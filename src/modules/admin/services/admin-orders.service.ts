import { ObjectId, type Filter } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import type { OrderDocument } from "../../orders/models/order.model.ts";
import { orders } from "../../orders/services/order.service.ts";
import type { PaymentDocument } from "../../payments/models/payment.model.ts";
import {
  escapeRegex,
  loadAdminBuyers,
  resolveAdminBuyer,
  serializeAdminPaymentDetail,
  type AdminBuyerDocument,
} from "./admin-payments.service.ts";
import type { AdminOrderListQuery } from "../validators/admin-orders.validator.ts";

const users = db.collection<AdminBuyerDocument>("users");
const payments = db.collection<PaymentDocument>("payments");
const PAGE_SIZE = 25;

function toIsoDate(value: Date | null | undefined): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

export async function listAdminOrders({
  page,
  search,
  status,
}: AdminOrderListQuery) {
  const query: Filter<OrderDocument> = {};

  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" };
    const matchingBuyers = await users
      .find({ email: pattern }, { projection: { _id: 1 } })
      .toArray();
    const buyerIds = matchingBuyers.map((buyer) => buyer._id);

    query.$or =
      buyerIds.length > 0
        ? [{ orderNumber: pattern }, { buyerId: { $in: buyerIds } }]
        : [{ orderNumber: pattern }];
  }

  if (status) query.status = status;

  const [total, orderDocuments] = await Promise.all([
    orders.countDocuments(query),
    orders
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
  ]);

  const buyerMap = await loadAdminBuyers(
    orderDocuments.map((order) => order.buyerId),
  );

  return {
    orders: orderDocuments.map((order) => ({
      id: order._id.toHexString(),
      orderNumber: order.orderNumber,
      status: order.status,
      currency: order.currency,
      totalAmount: order.totalAmount,
      itemCount: order.itemCount,
      items: order.items.map((item) => ({
        productId: item.productId.toHexString(),
        productName: item.productName,
        sellerStoreName: item.sellerStoreName,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      })),
      buyer: resolveAdminBuyer(order.buyerId, buyerMap),
      createdAt: order.createdAt.toISOString(),
      paidAt: toIsoDate(order.paidAt),
      failedAt: toIsoDate(order.failedAt),
      cancelledAt: toIsoDate(order.cancelledAt),
      updatedAt: order.updatedAt.toISOString(),
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getAdminOrder(orderNumber: string) {
  const order = await orders.findOne({ orderNumber });

  if (!order) {
    throw new HttpError(404, "Order not found");
  }

  const [buyerMap, payment] = await Promise.all([
    loadAdminBuyers([order.buyerId]),
    payments.findOne({ orderId: order._id }),
  ]);
  const buyer = resolveAdminBuyer(order.buyerId, buyerMap);

  return {
    id: order._id.toHexString(),
    orderNumber: order.orderNumber,
    status: order.status,
    currency: order.currency,
    subtotal: order.subtotal,
    discountTotal: order.discountTotal,
    totalAmount: order.totalAmount,
    itemCount: order.itemCount,
    items: order.items.map((item) => ({
      productId: item.productId.toHexString(),
      productName: item.productName,
      sellerId: item.sellerId.toHexString(),
      sellerStoreName: item.sellerStoreName,
      quantity: item.quantity,
      unitRegularPrice: item.unitRegularPrice,
      unitPaidPrice: item.unitPaidPrice,
      lineTotal: item.lineTotal,
      commissionRateBps: item.commissionRateBps,
      commissionAmount: item.commissionAmount,
      sellerNetAmount: item.sellerNetAmount,
    })),
    buyer,
    paidAt: toIsoDate(order.paidAt),
    failedAt: toIsoDate(order.failedAt),
    cancelledAt: toIsoDate(order.cancelledAt),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    payment: payment
      ? serializeAdminPaymentDetail(payment, order.orderNumber, buyer)
      : null,
  };
}

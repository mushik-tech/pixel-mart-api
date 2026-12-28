import { ObjectId, type Filter } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import { orders } from "../../orders/services/order.service.ts";
import type { PaymentDocument } from "../../payments/models/payment.model.ts";
import type { AdminPaymentListQuery } from "../validators/admin-payments.validator.ts";

const payments = db.collection<PaymentDocument>("payments");
const users = db.collection<AdminBuyerDocument>("users");
const PAGE_SIZE = 25;

export interface AdminBuyerDocument {
  _id: ObjectId;
  name?: unknown;
  email?: unknown;
}

export interface AdminBuyerSummary {
  id: string;
  name: string;
  email: string;
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toIsoDate(value: Date | null | undefined): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

export async function loadAdminBuyers(buyerIds: ObjectId[]) {
  const uniqueIds = [
    ...new Map(buyerIds.map((id) => [id.toHexString(), id])).values(),
  ];
  const buyerMap = new Map<string, AdminBuyerSummary>();

  if (uniqueIds.length === 0) {
    return buyerMap;
  }

  const documents = await users
    .find(
      { _id: { $in: uniqueIds } },
      { projection: { name: 1, email: 1 } },
    )
    .toArray();

  for (const buyer of documents) {
    buyerMap.set(buyer._id.toHexString(), {
      id: buyer._id.toHexString(),
      name: typeof buyer.name === "string" ? buyer.name : "",
      email: typeof buyer.email === "string" ? buyer.email : "",
    });
  }

  return buyerMap;
}

export function resolveAdminBuyer(
  buyerId: ObjectId,
  buyerMap: Map<string, AdminBuyerSummary>,
): AdminBuyerSummary {
  return (
    buyerMap.get(buyerId.toHexString()) ?? {
      id: buyerId.toHexString(),
      name: "",
      email: "",
    }
  );
}

export function serializeAdminPaymentSummary(
  payment: PaymentDocument,
  orderNumber: string | null,
  buyer: AdminBuyerSummary,
) {
  return {
    id: payment._id.toHexString(),
    transactionId: payment.transactionId,
    orderNumber,
    buyer,
    gateway: payment.gateway,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    validatedAt: toIsoDate(payment.validatedAt),
    createdAt: payment.createdAt.toISOString(),
  };
}

/** Whitelists safe payment fields plus sanitized gateway metadata only. */
export function serializeAdminPaymentDetail(
  payment: PaymentDocument,
  orderNumber: string | null,
  buyer: AdminBuyerSummary,
) {
  return {
    ...serializeAdminPaymentSummary(payment, orderNumber, buyer),
    gatewayValidationId: payment.gatewayValidationId,
    gatewayMeta: payment.gatewayMeta
      ? {
          gatewayStatus: payment.gatewayMeta.gatewayStatus,
          bankTransactionId: payment.gatewayMeta.bankTransactionId,
        }
      : null,
    updatedAt: payment.updatedAt.toISOString(),
    attempts: payment.attempts.map((attempt) => ({
      attemptNumber: attempt.attemptNumber,
      gatewayTransactionId: attempt.gatewayTransactionId,
      amount: attempt.amount,
      currency: attempt.currency,
      status: attempt.status,
      gatewayValidationId: attempt.gatewayValidationId,
      gatewayStatus: attempt.gatewayStatus,
      initiatedAt: attempt.initiatedAt.toISOString(),
      completedAt: toIsoDate(attempt.completedAt),
    })),
  };
}

export async function listAdminPayments({
  page,
  search,
  status,
}: AdminPaymentListQuery) {
  const query: Filter<PaymentDocument> = {};

  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" };
    query.$or = [
      { transactionId: pattern },
      { "attempts.gatewayTransactionId": pattern },
    ];
  }

  if (status) query.status = status;

  const [total, paymentDocuments] = await Promise.all([
    payments.countDocuments(query),
    payments
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
  ]);

  if (paymentDocuments.length === 0) {
    return { payments: [], total, page, pageSize: PAGE_SIZE };
  }

  const orderIds = [
    ...new Map(
      paymentDocuments.map((payment) => [
        payment.orderId.toHexString(),
        payment.orderId,
      ]),
    ).values(),
  ];

  const [orderDocuments, buyerMap] = await Promise.all([
    orders
      .find(
        { _id: { $in: orderIds } },
        { projection: { orderNumber: 1 } },
      )
      .toArray(),
    loadAdminBuyers(paymentDocuments.map((payment) => payment.buyerId)),
  ]);

  const orderNumberByOrderId = new Map(
    orderDocuments.map((order) => [order._id.toHexString(), order.orderNumber]),
  );

  return {
    payments: paymentDocuments.map((payment) =>
      serializeAdminPaymentSummary(
        payment,
        orderNumberByOrderId.get(payment.orderId.toHexString()) ?? null,
        resolveAdminBuyer(payment.buyerId, buyerMap),
      ),
    ),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getAdminPayment(paymentId: ObjectId) {
  const payment = await payments.findOne({ _id: paymentId });

  if (!payment) {
    throw new HttpError(404, "Payment not found");
  }

  const [order, buyerMap] = await Promise.all([
    orders.findOne(
      { _id: payment.orderId },
      { projection: { orderNumber: 1 } },
    ),
    loadAdminBuyers([payment.buyerId]),
  ]);

  return serializeAdminPaymentDetail(
    payment,
    order?.orderNumber ?? null,
    resolveAdminBuyer(payment.buyerId, buyerMap),
  );
}

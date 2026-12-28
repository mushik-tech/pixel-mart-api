import crypto from "node:crypto";
import { ObjectId } from "mongodb";

import { db, mongoClient } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import type { AuthUser } from "../../auth/types.ts";
import { removeCartItems } from "../../cart/services/cart.service.ts";
import type { OrderDocument } from "../../orders/models/order.model.ts";
import {
  createOrderFromCheckout,
  orders,
} from "../../orders/services/order.service.ts";
import type { ProductDocument } from "../../products/models/product.model.ts";
import type {
  PaymentAttemptDocument,
  PaymentAttemptStatus,
  PaymentDocument,
  PaymentGatewayMeta,
} from "../models/payment.model.ts";
import type { PurchaseDocument } from "../models/purchase.model.ts";
import {
  initiateSslCommerzPayment,
  validateSslCommerzPayment,
  type SslCommerzValidation,
} from "./sslcommerz.service.ts";

interface SaleNotificationDocument {
  _id: ObjectId;
  userId: ObjectId;
  type: "sale_completed";
  title: string;
  message: string;
  data: {
    orderId: ObjectId;
    orderNumber: string;
    productId: ObjectId;
  };
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

const payments = db.collection<PaymentDocument>("payments");
const purchases = db.collection<PurchaseDocument>("purchases");
const products = db.collection<ProductDocument>("products");
const notifications = db.collection<SaleNotificationDocument>("notifications");

export interface GatewayCallbackPayload {
  tran_id: string | null;
  val_id: string | null;
  status: string | null;
}

export interface InitiatePaymentResult {
  paymentUrl: string;
  orderNumber: string;
  transactionId: string;
  amount: number;
  currency: "BDT";
}

export type GatewaySuccessOutcome =
  | { status: "paid" | "already_paid"; orderNumber: string }
  | { status: "invalid"; orderNumber: string | null }
  | { status: "unknown" };

export interface UnsuccessfulCallbackResult {
  orderNumber: string | null;
  orderPaid: boolean;
}

export interface VerifiedGatewayData {
  valId: string;
  gatewayStatus: string;
  amountPoisha: number;
  bankTransactionId: string | null;
}

type UnsuccessfulAttemptStatus = Extract<
  PaymentAttemptStatus,
  "failed" | "cancelled" | "invalid"
>;

export async function ensurePaymentIndexes() {
  await payments.createIndexes([
    { key: { orderId: 1 }, name: "orderId_unique", unique: true },
    {
      key: { "attempts.gatewayTransactionId": 1 },
      name: "gatewayTransactionId_unique",
      unique: true,
    },
    { key: { transactionId: 1 }, name: "transactionId" },
    { key: { status: 1, createdAt: -1 }, name: "status_createdAt" },
  ]);

  await purchases.createIndexes([
    {
      key: { buyerId: 1, productId: 1 },
      name: "buyer_product_unique",
      unique: true,
    },
    { key: { buyerId: 1, purchasedAt: -1 }, name: "buyer_purchasedAt" },
    { key: { productId: 1, buyerId: 1 }, name: "product_buyer" },
  ]);

  await notifications.createIndexes([
    { key: { userId: 1, createdAt: -1 }, name: "userId_createdAt" },
    { key: { userId: 1, isRead: 1 }, name: "userId_isRead" },
  ]);
}

function generateTransactionId(): string {
  return `PM${Date.now().toString(36).toUpperCase()}${crypto
    .randomBytes(4)
    .toString("hex")
    .toUpperCase()}`;
}

function sanitizeLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return normalized || fallback;
}

/** Parses a gateway BDT taka amount (e.g. "590.00") into integer poisha. */
function parseTakaToPoisha(value: unknown): number | null {
  const raw =
    typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : typeof value === "string"
        ? value.trim()
        : "";

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) {
    return null;
  }

  const whole = Number(match[1]);
  if (!Number.isSafeInteger(whole)) {
    return null;
  }

  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const poisha = whole * 100 + fraction;
  return Number.isSafeInteger(poisha) ? poisha : null;
}

function toIsoDate(value: Date | null | undefined): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

export async function initiatePayment(
  user: AuthUser,
  productId: ObjectId | null,
): Promise<InitiatePaymentResult> {
  const buyerId = new ObjectId(user.id);
  const order = await createOrderFromCheckout(buyerId, productId);

  // Cart checkout clears purchased items after order creation; Buy Now leaves
  // the cart untouched. Cleanup failure must not invalidate the order.
  if (!productId) {
    try {
      await removeCartItems(
        buyerId,
        order.items.map((item) => item.productId),
      );
    } catch (error) {
      console.error(
        `Cart cleanup after order creation failed: ${
          error instanceof Error ? error.name : "UnknownError"
        }`,
      );
    }
  }

  const now = new Date();
  const tranId = generateTransactionId();
  const attempt: PaymentAttemptDocument = {
    attemptNumber: 1,
    gatewayTransactionId: tranId,
    amount: order.totalAmount,
    currency: "BDT",
    status: "pending",
    gatewayValidationId: null,
    gatewayStatus: null,
    initiatedAt: now,
    completedAt: null,
  };

  const payment: PaymentDocument = {
    _id: new ObjectId(),
    orderId: order._id,
    buyerId,
    gateway: "sslcommerz",
    amount: order.totalAmount,
    currency: "BDT",
    status: "pending",
    transactionId: tranId,
    gatewayValidationId: null,
    validatedAt: null,
    gatewayMeta: null,
    attempts: [attempt],
    createdAt: now,
    updatedAt: now,
  };

  await payments.insertOne(payment);

  try {
    const { gatewayUrl } = await initiateSslCommerzPayment({
      orderNumber: order.orderNumber,
      tranId,
      amountPoisha: order.totalAmount,
      itemCount: order.itemCount,
      productName: order.items.map((item) => item.productName).join(", "),
      customerName: user.name,
      customerEmail: user.email,
    });

    return {
      paymentUrl: gatewayUrl,
      orderNumber: order.orderNumber,
      transactionId: tranId,
      amount: order.totalAmount,
      currency: order.currency,
    };
  } catch {
    try {
      await recordUnsuccessfulAttempt(
        payment._id,
        tranId,
        "failed",
        "INITIATION_FAILED",
      );
    } catch (cleanupError) {
      console.error(
        `Marking initiation failure failed: ${
          cleanupError instanceof Error ? cleanupError.name : "UnknownError"
        }`,
      );
    }

    throw new HttpError(
      502,
      "Unable to start payment with SSLCOMMERZ. Please try again.",
    );
  }
}

function findVerificationMismatch(
  validation: SslCommerzValidation,
  amountPoisha: number | null,
  requestedValId: string,
  tranId: string,
  payment: PaymentDocument,
  attempt: PaymentAttemptDocument,
  order: OrderDocument,
): string | null {
  const gatewayStatus = sanitizeLabel(
    validation.status,
    "INVALID_GATEWAY_STATUS",
  );

  if (gatewayStatus !== "VALID" && gatewayStatus !== "VALIDATED") {
    return gatewayStatus;
  }

  if (validation.tranId !== tranId) {
    return "TRAN_ID_MISMATCH";
  }

  if (
    validation.currency !== "BDT" ||
    payment.currency !== "BDT" ||
    attempt.currency !== "BDT" ||
    order.currency !== "BDT"
  ) {
    return "CURRENCY_MISMATCH";
  }

  if (
    amountPoisha === null ||
    amountPoisha !== attempt.amount ||
    attempt.amount !== payment.amount ||
    payment.amount !== order.totalAmount
  ) {
    return "AMOUNT_MISMATCH";
  }

  if (validation.valId && validation.valId !== requestedValId) {
    return "VAL_ID_MISMATCH";
  }

  return null;
}

async function handleInvalidVerification(
  paymentId: ObjectId,
  tranId: string,
  reason: string,
): Promise<GatewaySuccessOutcome> {
  const result = await recordUnsuccessfulAttempt(
    paymentId,
    tranId,
    "invalid",
    reason,
  );

  if (result.orderPaid && result.orderNumber) {
    return { status: "already_paid", orderNumber: result.orderNumber };
  }

  return result.orderNumber
    ? { status: "invalid", orderNumber: result.orderNumber }
    : { status: "unknown" };
}

export async function handleGatewaySuccess(
  payload: GatewayCallbackPayload,
): Promise<GatewaySuccessOutcome> {
  const tranId = payload.tran_id?.trim() ?? "";
  if (!tranId || tranId.length > 64) {
    return { status: "unknown" };
  }

  const payment = await payments.findOne({
    "attempts.gatewayTransactionId": tranId,
  });
  if (!payment) {
    return { status: "unknown" };
  }

  const order = await orders.findOne({ _id: payment.orderId });
  if (!order) {
    return { status: "unknown" };
  }

  const attempt = payment.attempts.find(
    (entry) => entry.gatewayTransactionId === tranId,
  );
  if (!attempt) {
    return { status: "unknown" };
  }

  // Idempotent duplicate callback for an already verified payment: no gateway
  // call and no new entitlements or notifications.
  if (payment.status === "paid" && order.status === "paid") {
    if (attempt.status !== "verified") {
      await recordUnsuccessfulAttempt(
        payment._id,
        tranId,
        "invalid",
        "ORDER_ALREADY_PAID",
      );
    }

    return { status: "already_paid", orderNumber: order.orderNumber };
  }

  const valId = payload.val_id?.trim() ?? "";
  if (!valId || valId.length > 128) {
    return handleInvalidVerification(payment._id, tranId, "INVALID_VAL_ID");
  }

  const validation = await validateSslCommerzPayment(valId);
  const amountPoisha = parseTakaToPoisha(validation.amount);
  const mismatch = findVerificationMismatch(
    validation,
    amountPoisha,
    valId,
    tranId,
    payment,
    attempt,
    order,
  );

  if (mismatch || amountPoisha === null) {
    return handleInvalidVerification(
      payment._id,
      tranId,
      mismatch ?? "AMOUNT_MISMATCH",
    );
  }

  return applyVerifiedPayment(payment._id, tranId, {
    valId,
    gatewayStatus: validation.status,
    amountPoisha,
    bankTransactionId: validation.bankTransactionId,
  });
}

/**
 * Applies an already SSLCOMMERZ-validated payment in one transaction:
 * attempt/payment/order -> paid, purchases, sales counts, seller notifications.
 */
export async function applyVerifiedPayment(
  paymentId: ObjectId,
  tranId: string,
  verification: VerifiedGatewayData,
): Promise<GatewaySuccessOutcome> {
  const session = mongoClient.startSession();
  let outcome: GatewaySuccessOutcome = { status: "unknown" };

  try {
    await session.withTransaction(async () => {
      outcome = { status: "unknown" };

      const payment = await payments.findOne({ _id: paymentId }, { session });
      if (!payment) {
        return;
      }

      const attempt = payment.attempts.find(
        (entry) => entry.gatewayTransactionId === tranId,
      );
      if (!attempt) {
        return;
      }

      const order = await orders.findOne(
        { _id: payment.orderId },
        { session },
      );
      if (!order) {
        return;
      }

      const now = new Date();

      if (payment.status === "paid" || order.status === "paid") {
        if (payment.status === "paid" && order.status === "paid") {
          if (attempt.status !== "verified") {
            await payments.updateOne(
              {
                _id: payment._id,
                "attempts.gatewayTransactionId": tranId,
              },
              {
                $set: {
                  "attempts.$.status": "invalid",
                  "attempts.$.gatewayStatus": "ORDER_ALREADY_PAID",
                  "attempts.$.completedAt": now,
                  updatedAt: now,
                },
              },
              { session },
            );
          }

          outcome = { status: "already_paid", orderNumber: order.orderNumber };
          return;
        }

        throw new Error("Inconsistent payment state");
      }

      if (attempt.status === "verified") {
        throw new Error("Inconsistent payment state");
      }

      if (
        verification.amountPoisha !== attempt.amount ||
        verification.amountPoisha !== payment.amount ||
        payment.amount !== order.totalAmount ||
        attempt.amount !== order.totalAmount ||
        payment.currency !== "BDT" ||
        attempt.currency !== "BDT" ||
        order.currency !== "BDT"
      ) {
        throw new Error("Payment verification amount mismatch");
      }

      const gatewayStatus = sanitizeLabel(verification.gatewayStatus, "VALID");
      const gatewayMeta: PaymentGatewayMeta = {
        gatewayStatus,
        bankTransactionId: verification.bankTransactionId
          ? verification.bankTransactionId.slice(0, 100)
          : null,
      };

      const updatedPayment = await payments.updateOne(
        {
          _id: payment._id,
          "attempts.gatewayTransactionId": tranId,
          status: { $ne: "paid" },
        },
        {
          $set: {
            "attempts.$.status": "verified",
            "attempts.$.gatewayValidationId": verification.valId,
            "attempts.$.gatewayStatus": gatewayStatus,
            "attempts.$.completedAt": now,
            status: "paid",
            transactionId: tranId,
            gatewayValidationId: verification.valId,
            validatedAt: now,
            gatewayMeta,
            updatedAt: now,
          },
        },
        { session },
      );

      if (updatedPayment.matchedCount !== 1) {
        throw new Error("Payment state changed during verification");
      }

      const updatedOrder = await orders.updateOne(
        { _id: order._id, status: { $ne: "paid" } },
        { $set: { status: "paid", paidAt: now, updatedAt: now } },
        { session },
      );

      if (updatedOrder.matchedCount !== 1) {
        throw new Error("Order state changed during verification");
      }

      for (const item of order.items) {
        await purchases.updateOne(
          { buyerId: order.buyerId, productId: item.productId },
          {
            $setOnInsert: {
              _id: new ObjectId(),
              buyerId: order.buyerId,
              productId: item.productId,
              sellerId: item.sellerId,
              orderId: order._id,
              paidAmount: item.lineTotal,
              currency: "BDT",
              purchasedAt: now,
              downloadCount: 0,
              lastDownloadedAt: null,
              createdAt: now,
              updatedAt: now,
            },
          },
          { upsert: true, session },
        );

        await products.updateOne(
          { _id: item.productId },
          { $inc: { salesCount: item.quantity }, $set: { updatedAt: now } },
          { session },
        );

        await notifications.insertOne(
          {
            _id: new ObjectId(),
            userId: item.sellerId,
            type: "sale_completed",
            title: "New sale completed",
            message: `Your product "${item.productName}" was purchased.`,
            data: {
              orderId: order._id,
              orderNumber: order.orderNumber,
              productId: item.productId,
            },
            isRead: false,
            readAt: null,
            createdAt: now,
          },
          { session },
        );
      }

      outcome = { status: "paid", orderNumber: order.orderNumber };
    });
  } finally {
    await session.endSession();
  }

  return outcome;
}

async function recordUnsuccessfulAttempt(
  paymentId: ObjectId,
  tranId: string,
  attemptStatus: UnsuccessfulAttemptStatus,
  gatewayStatus: string,
): Promise<UnsuccessfulCallbackResult> {
  const session = mongoClient.startSession();
  let result: UnsuccessfulCallbackResult = {
    orderNumber: null,
    orderPaid: false,
  };

  try {
    await session.withTransaction(async () => {
      result = { orderNumber: null, orderPaid: false };

      const payment = await payments.findOne({ _id: paymentId }, { session });
      if (!payment) {
        return;
      }

      const order = await orders.findOne(
        { _id: payment.orderId },
        { session },
      );
      if (!order) {
        return;
      }

      const attempt = payment.attempts.find(
        (entry) => entry.gatewayTransactionId === tranId,
      );
      if (!attempt) {
        return;
      }

      result.orderNumber = order.orderNumber;
      const now = new Date();

      // Paid is terminal: never downgrade a verified order or attempt.
      if (payment.status === "paid" || order.status === "paid") {
        if (payment.status === "paid" && order.status === "paid") {
          result.orderPaid = true;

          if (attempt.status !== "verified") {
            await payments.updateOne(
              {
                _id: payment._id,
                "attempts.gatewayTransactionId": tranId,
              },
              {
                $set: {
                  "attempts.$.status": "invalid",
                  "attempts.$.gatewayStatus": "ORDER_ALREADY_PAID",
                  "attempts.$.completedAt": now,
                  updatedAt: now,
                },
              },
              { session },
            );
          }

          return;
        }

        throw new Error("Inconsistent payment state");
      }

      if (attempt.status === "verified") {
        throw new Error("Inconsistent payment state");
      }

      const outcomeStatus = attemptStatus === "invalid" ? "failed" : attemptStatus;

      if (
        attempt.status === attemptStatus &&
        payment.status === outcomeStatus &&
        order.status === outcomeStatus &&
        attempt.gatewayStatus === gatewayStatus
      ) {
        return;
      }

      await payments.updateOne(
        {
          _id: payment._id,
          "attempts.gatewayTransactionId": tranId,
        },
        {
          $set: {
            "attempts.$.status": attemptStatus,
            "attempts.$.gatewayStatus": gatewayStatus,
            "attempts.$.completedAt": now,
            status: outcomeStatus,
            updatedAt: now,
          },
        },
        { session },
      );

      await orders.updateOne(
        { _id: order._id },
        outcomeStatus === "failed"
          ? {
              $set: {
                status: "failed",
                failedAt: now,
                updatedAt: now,
              },
            }
          : {
              $set: {
                status: "cancelled",
                cancelledAt: now,
                updatedAt: now,
              },
            },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return result;
}

async function handleUnsuccessfulCallback(
  payload: GatewayCallbackPayload,
  kind: "failed" | "cancelled",
): Promise<UnsuccessfulCallbackResult> {
  const tranId = payload.tran_id?.trim() ?? "";
  if (!tranId || tranId.length > 64) {
    return { orderNumber: null, orderPaid: false };
  }

  const payment = await payments.findOne({
    "attempts.gatewayTransactionId": tranId,
  });
  if (!payment) {
    return { orderNumber: null, orderPaid: false };
  }

  return recordUnsuccessfulAttempt(
    payment._id,
    tranId,
    kind,
    sanitizeLabel(payload.status, kind === "failed" ? "FAILED" : "CANCELLED"),
  );
}

export async function handleFailCallback(
  payload: GatewayCallbackPayload,
): Promise<UnsuccessfulCallbackResult> {
  return handleUnsuccessfulCallback(payload, "failed");
}

export async function handleCancelCallback(
  payload: GatewayCallbackPayload,
): Promise<UnsuccessfulCallbackResult> {
  return handleUnsuccessfulCallback(payload, "cancelled");
}

export async function handleIpnNotification(
  payload: GatewayCallbackPayload,
): Promise<void> {
  const status = sanitizeLabel(payload.status, "");

  if (status === "VALID" || status === "VALIDATED") {
    await handleGatewaySuccess(payload);
    return;
  }

  if (status === "FAILED" || status === "EXPIRED" || status === "UNATTEMPTED") {
    await handleUnsuccessfulCallback(payload, "failed");
    return;
  }

  if (status === "CANCELLED") {
    await handleUnsuccessfulCallback(payload, "cancelled");
  }
}

export async function getOrderReceiptForBuyer(
  buyerId: ObjectId,
  orderNumber: string,
) {
  const order = await orders.findOne({ orderNumber, buyerId });
  if (!order) {
    throw new HttpError(404, "Order not found");
  }

  const payment = await payments.findOne({ orderId: order._id });

  return {
    order: {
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
    },
    payment: payment
      ? {
          status: payment.status,
          gateway: payment.gateway,
          amount: payment.amount,
          currency: payment.currency,
          transactionId: payment.transactionId,
          gatewayValidationId: payment.gatewayValidationId,
          validatedAt: toIsoDate(payment.validatedAt),
          gatewayMeta: payment.gatewayMeta
            ? {
                gatewayStatus: payment.gatewayMeta.gatewayStatus,
                bankTransactionId: payment.gatewayMeta.bankTransactionId,
              }
            : null,
        }
      : null,
  };
}

import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import config from "../../../config/env.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import type { AuthUser } from "../../auth/types.ts";
import * as paymentsService from "../services/payments.service.ts";
import {
  validateInitiatePaymentInput,
  validateOrderNumberParam,
} from "../validators/payments.validator.ts";

function getAuthenticatedUser(request: Request): AuthUser {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return request.user;
}

function readCallbackString(request: Request, key: string): string | null {
  const body =
    typeof request.body === "object" && request.body !== null
      ? (request.body as Record<string, unknown>)
      : {};
  const rawBody = body[key];
  const rawQuery = request.query[key];
  const raw = rawBody !== undefined ? rawBody : rawQuery;
  const value = Array.isArray(raw) ? raw[0] : raw;

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readCallbackPayload(
  request: Request,
): paymentsService.GatewayCallbackPayload {
  return {
    tran_id: readCallbackString(request, "tran_id"),
    val_id: readCallbackString(request, "val_id"),
    status: readCallbackString(request, "status"),
  };
}

function buildClientResultUrl(
  path: "/payment/success" | "/payment/failed" | "/payment/cancelled",
  orderNumber: string | null,
): string {
  const url = new URL(path, config.CLIENT_URL);
  if (orderNumber) {
    url.searchParams.set("orderNumber", orderNumber);
  }
  return url.toString();
}

function redirectToResult(
  response: Response,
  path: "/payment/success" | "/payment/failed" | "/payment/cancelled",
  orderNumber: string | null = null,
) {
  response.redirect(303, buildClientResultUrl(path, orderNumber));
}

export async function initiatePayment(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(request);
    const { productId } = validateInitiatePaymentInput(request.body);
    const data = await paymentsService.initiatePayment(user, productId);

    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getOrderReceipt(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(request);
    const orderNumber = validateOrderNumberParam(request.params.orderNumber);
    const data = await paymentsService.getOrderReceiptForBuyer(
      new ObjectId(user.id),
      orderNumber,
    );

    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleSuccessCallback(
  request: Request,
  response: Response,
) {
  try {
    const outcome = await paymentsService.handleGatewaySuccess(
      readCallbackPayload(request),
    );

    if (outcome.status === "paid" || outcome.status === "already_paid") {
      redirectToResult(response, "/payment/success", outcome.orderNumber);
      return;
    }

    redirectToResult(
      response,
      "/payment/failed",
      outcome.status === "invalid" ? outcome.orderNumber : null,
    );
  } catch (error) {
    console.error(
      `Payment success callback failed: ${
        error instanceof Error ? error.name : "UnknownError"
      }`,
    );
    redirectToResult(response, "/payment/failed");
  }
}

export async function handleFailCallback(
  request: Request,
  response: Response,
) {
  try {
    const result = await paymentsService.handleFailCallback(
      readCallbackPayload(request),
    );

    redirectToResult(
      response,
      result.orderPaid ? "/payment/success" : "/payment/failed",
      result.orderNumber,
    );
  } catch (error) {
    console.error(
      `Payment failure callback failed: ${
        error instanceof Error ? error.name : "UnknownError"
      }`,
    );
    redirectToResult(response, "/payment/failed");
  }
}

export async function handleCancelCallback(
  request: Request,
  response: Response,
) {
  try {
    const result = await paymentsService.handleCancelCallback(
      readCallbackPayload(request),
    );

    redirectToResult(
      response,
      result.orderPaid ? "/payment/success" : "/payment/cancelled",
      result.orderNumber,
    );
  } catch (error) {
    console.error(
      `Payment cancel callback failed: ${
        error instanceof Error ? error.name : "UnknownError"
      }`,
    );
    redirectToResult(response, "/payment/cancelled");
  }
}

export async function handleIpn(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    await paymentsService.handleIpnNotification(
      readCallbackPayload(request),
    );
    response.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

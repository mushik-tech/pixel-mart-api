import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const ORDER_NUMBER_PATTERN = /^[A-Za-z0-9-]{6,40}$/;

/** Reads optional `productId` for Buy Now; omitted means cart checkout. */
export function validateInitiatePaymentInput(body: unknown): {
  productId: ObjectId | null;
} {
  if (body === undefined || body === null) {
    return { productId: null };
  }

  if (typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const raw = (body as Record<string, unknown>).productId;
  if (raw === undefined || raw === null || raw === "") {
    return { productId: null };
  }

  if (typeof raw !== "string") {
    throw new HttpError(400, "Invalid product ID");
  }

  const trimmed = raw.trim();
  if (!OBJECT_ID_PATTERN.test(trimmed)) {
    throw new HttpError(400, "Invalid product ID");
  }

  return { productId: new ObjectId(trimmed) };
}

export function validateOrderNumberParam(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    throw new HttpError(400, "Invalid order number");
  }

  const trimmed = raw.trim();
  if (!ORDER_NUMBER_PATTERN.test(trimmed)) {
    throw new HttpError(400, "Invalid order number");
  }

  return trimmed;
}

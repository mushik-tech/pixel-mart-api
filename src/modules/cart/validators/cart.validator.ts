import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export function validateCartProductId(value: unknown): ObjectId {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value.trim())) {
    throw new HttpError(400, "Invalid product ID");
  }

  return new ObjectId(value.trim());
}

export function validateAddToCartInput(body: unknown): {
  productId: ObjectId;
} {
  const record =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  return { productId: validateCartProductId(record.productId) };
}

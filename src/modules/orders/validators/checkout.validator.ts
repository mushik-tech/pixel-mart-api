import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

/** Reads optional `?productId=` used for Buy Now checkout summaries. */
export function validateCheckoutProductId(value: unknown): ObjectId | null {
  if (value === undefined || value === null) {
    return null;
  }

  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") {
    throw new HttpError(400, "Invalid product ID");
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  if (!OBJECT_ID_PATTERN.test(trimmed)) {
    throw new HttpError(400, "Invalid product ID");
  }

  return new ObjectId(trimmed);
}

import { ObjectId } from "mongodb";

import type { PaymentStatus } from "../../payments/models/payment.model.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "pending",
  "paid",
  "failed",
  "cancelled",
];

export type AdminPaymentListQuery = {
  page: number;
  search: string;
  status: PaymentStatus | null;
};

export function validateAdminPaymentListQuery(
  query: Record<string, unknown>,
): AdminPaymentListQuery {
  const search =
    typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const pageValue = Number(query.page ?? 1);
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const status = query.status;

  if (
    status !== undefined &&
    (typeof status !== "string" ||
      !PAYMENT_STATUSES.includes(status as PaymentStatus))
  ) {
    throw new HttpError(400, "Invalid payment status filter");
  }

  return {
    page,
    search,
    status: status === undefined ? null : (status as PaymentStatus),
  };
}

export function validatePaymentId(value: unknown): ObjectId {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new HttpError(400, "Invalid payment ID");
  }

  return new ObjectId(value);
}

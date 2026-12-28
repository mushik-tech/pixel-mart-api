import type { OrderStatus } from "../../orders/models/order.model.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";

const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "paid",
  "failed",
  "cancelled",
];

export type AdminOrderListQuery = {
  page: number;
  search: string;
  status: OrderStatus | null;
};

export function validateAdminOrderListQuery(
  query: Record<string, unknown>,
): AdminOrderListQuery {
  const search =
    typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const pageValue = Number(query.page ?? 1);
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const status = query.status;

  if (
    status !== undefined &&
    (typeof status !== "string" ||
      !ORDER_STATUSES.includes(status as OrderStatus))
  ) {
    throw new HttpError(400, "Invalid order status filter");
  }

  return {
    page,
    search,
    status: status === undefined ? null : (status as OrderStatus),
  };
}

export function validateOrderNumber(value: unknown): string {
  if (typeof value !== "string") {
    throw new HttpError(400, "Invalid order ID");
  }

  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 100) {
    throw new HttpError(400, "Invalid order ID");
  }

  return trimmed;
}

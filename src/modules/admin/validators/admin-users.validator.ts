import { ObjectId } from "mongodb";

import type { AccountStatus, UserRole } from "../../auth/types.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import { ACCOUNT_STATUSES, USER_ROLES } from "../models/admin-user.model.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export type AdminUserListQuery = {
  page: number;
  search: string;
  role: UserRole | null;
  status: AccountStatus | null;
};

export function validateUserId(value: unknown): ObjectId {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new HttpError(400, "Invalid user ID");
  }

  return new ObjectId(value);
}

export function validateListQuery(query: Record<string, unknown>): AdminUserListQuery {
  const search =
    typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const pageValue = Number(query.page ?? 1);
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const role = query.role;
  const status = query.status;

  if (
    role !== undefined &&
    (typeof role !== "string" || !USER_ROLES.includes(role as UserRole))
  ) {
    throw new HttpError(400, "Invalid role filter");
  }

  if (
    status !== undefined &&
    (typeof status !== "string" ||
      !ACCOUNT_STATUSES.includes(status as AccountStatus))
  ) {
    throw new HttpError(400, "Invalid account status filter");
  }

  return {
    page,
    search,
    role: role === undefined ? null : (role as UserRole),
    status: status === undefined ? null : (status as AccountStatus),
  };
}

export function validateRole(value: unknown): UserRole {
  if (typeof value !== "string" || !USER_ROLES.includes(value as UserRole)) {
    throw new HttpError(400, "Role must be buyer, seller, or admin");
  }

  return value as UserRole;
}

export function validateAccountStatusUpdate(
  value: unknown,
): "active" | "blocked" {
  if (value !== "active" && value !== "blocked") {
    throw new HttpError(400, "Account status must be active or blocked");
  }

  return value;
}

import type { ObjectId } from "mongodb";

import type { AccountStatus, UserRole } from "../../auth/types.ts";

export const USER_ROLES = [
  "buyer",
  "seller",
  "admin",
] as const satisfies readonly UserRole[];

export const ACCOUNT_STATUSES = [
  "active",
  "blocked",
  "deleted",
] as const satisfies readonly AccountStatus[];

export type AdminUserDocument = {
  _id: ObjectId;
  name?: unknown;
  email?: unknown;
  image?: unknown;
  emailVerified?: unknown;
  role?: unknown;
  accountStatus?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  blockedAt?: unknown;
  blockedBy?: unknown;
  blockReason?: unknown;
};

export const ADMIN_USER_PROJECTION = {
  name: 1,
  email: 1,
  image: 1,
  emailVerified: 1,
  role: 1,
  accountStatus: 1,
  createdAt: 1,
  updatedAt: 1,
  blockedAt: 1,
  blockReason: 1,
};

export function serializeAdminUser(user: AdminUserDocument) {
  return {
    id: user._id.toHexString(),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    image: typeof user.image === "string" ? user.image : null,
    emailVerified: user.emailVerified === true,
    role: USER_ROLES.includes(user.role as UserRole)
      ? (user.role as UserRole)
      : "buyer",
    accountStatus: ACCOUNT_STATUSES.includes(user.accountStatus as AccountStatus)
      ? (user.accountStatus as AccountStatus)
      : "active",
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : null,
    updatedAt: user.updatedAt instanceof Date ? user.updatedAt.toISOString() : null,
    blockedAt: user.blockedAt instanceof Date ? user.blockedAt.toISOString() : null,
    blockReason: typeof user.blockReason === "string" ? user.blockReason : null,
  };
}

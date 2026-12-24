import { ObjectId, type ClientSession } from "mongodb";

import { db, mongoClient } from "../../../config/db.ts";
import type { UserRole } from "../../auth/types.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  ADMIN_USER_PROJECTION,
  serializeAdminUser,
  type AdminUserDocument,
} from "../models/admin-user.model.ts";
import type { AdminUserListQuery } from "../validators/admin-users.validator.ts";

const users = db.collection<AdminUserDocument>("users");
const sessions = db.collection("sessions");
const PAGE_SIZE = 25;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function protectLastActiveAdmin(
  userId: ObjectId,
  session: ClientSession,
) {
  const target = await users.findOne(
    { _id: userId },
    { session, projection: { role: 1, accountStatus: 1 } },
  );

  if (target?.role !== "admin" || target.accountStatus !== "active") {
    return;
  }

  // Touch one shared active-admin document inside the transaction so concurrent
  // demotions/blocks of different Admins cannot both commit.
  const guard = await users.findOne(
    { role: "admin", accountStatus: "active" },
    { session, projection: { _id: 1 }, sort: { _id: 1 } },
  );

  if (guard) {
    await users.updateOne(
      { _id: guard._id, role: "admin", accountStatus: "active" },
      { $set: { updatedAt: new Date() } },
      { session },
    );
  }

  const activeAdmins = await users.countDocuments(
    { role: "admin", accountStatus: "active" },
    { session },
  );

  if (activeAdmins <= 1) {
    throw new HttpError(
      409,
      "The only active Admin cannot be demoted or blocked",
    );
  }
}

export async function listAdminUsers({
  page,
  search,
  role,
  status,
}: AdminUserListQuery) {
  const query: Record<string, unknown> = {};

  if (search) {
    const escaped = escapeRegex(search);
    query.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ];
  }

  if (role) query.role = role;
  if (status) query.accountStatus = status;

  const [total, documents, activeAdminCount] = await Promise.all([
    users.countDocuments(query),
    users
      .find(query, { projection: ADMIN_USER_PROJECTION })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    users.countDocuments({ role: "admin", accountStatus: "active" }),
  ]);

  return {
    users: documents.map(serializeAdminUser),
    total,
    page,
    pageSize: PAGE_SIZE,
    activeAdminCount,
  };
}

export async function getAdminUser(userId: ObjectId) {
  const user = await users.findOne(
    { _id: userId },
    { projection: ADMIN_USER_PROJECTION },
  );

  if (!user) {
    throw new HttpError(404, "User not found");
  }

  return serializeAdminUser(user);
}

export async function updateAdminUserRole(
  userId: ObjectId,
  role: UserRole,
) {
  const session = mongoClient.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await users.findOne({ _id: userId }, { session });

      if (!user) {
        throw new HttpError(404, "User not found");
      }

      if (role !== "admin") {
        await protectLastActiveAdmin(userId, session);
      }

      await users.updateOne(
        { _id: userId },
        { $set: { role, updatedAt: new Date() } },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  return getAdminUser(userId);
}

export async function updateAdminUserStatus(
  userId: ObjectId,
  accountStatus: "active" | "blocked",
  actorId: ObjectId,
) {
  const session = mongoClient.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await users.findOne({ _id: userId }, { session });

      if (!user) {
        throw new HttpError(404, "User not found");
      }

      if (accountStatus === "blocked") {
        await protectLastActiveAdmin(userId, session);
        await users.updateOne(
          { _id: userId },
          {
            $set: {
              accountStatus: "blocked",
              blockedAt: new Date(),
              blockedBy: actorId,
              updatedAt: new Date(),
            },
          },
          { session },
        );
        await sessions.deleteMany({ userId }, { session });
      } else {
        await users.updateOne(
          { _id: userId },
          {
            $set: { accountStatus: "active", updatedAt: new Date() },
            $unset: { blockedAt: "", blockedBy: "", blockReason: "" },
          },
          { session },
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return getAdminUser(userId);
}

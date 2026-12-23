import { ObjectId } from "mongodb";

import { db } from "../../config/db.ts";
import {
  normalizeAccountStatus,
  normalizeRole,
  type AuthUser,
} from "./types.ts";

export type UserDocument = {
  _id: ObjectId;
  name?: unknown;
  email?: unknown;
  image?: unknown;
  emailVerified?: unknown;
  role?: unknown;
  accountStatus?: unknown;
  [key: string]: unknown;
};

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export async function findUserDocumentById(
  id: string,
): Promise<UserDocument | null> {
  if (!OBJECT_ID_PATTERN.test(id)) {
    return null;
  }

  return db
    .collection<UserDocument>("users")
    .findOne({ _id: new ObjectId(id) });
}

export function toAuthUser(document: UserDocument): AuthUser {
  return {
    id: document._id.toHexString(),
    name: typeof document.name === "string" ? document.name : "",
    email: typeof document.email === "string" ? document.email : "",
    image:
      typeof document.image === "string" && document.image.trim() !== ""
        ? document.image
        : null,
    role: normalizeRole(document.role),
    accountStatus: normalizeAccountStatus(document.accountStatus),
    emailVerified: document.emailVerified === true,
  };
}

export async function findAuthUserById(id: string): Promise<AuthUser | null> {
  const document = await findUserDocumentById(id);
  return document ? toAuthUser(document) : null;
}

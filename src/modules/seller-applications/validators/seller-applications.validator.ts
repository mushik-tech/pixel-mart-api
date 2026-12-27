import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  SELLER_APPLICATION_STATUSES,
  type SellerApplicationStatus,
} from "../models/seller-application.model.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+0-9().\-\s]{6,30}$/;

export type CreateSellerApplicationInput = {
  storeName: string;
  storeDescription: string;
  contactEmail: string;
  contactPhone: string | null;
};

export type AdminSellerApplicationListQuery = {
  page: number;
  search: string;
  status: SellerApplicationStatus | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateSellerApplicationId(value: unknown): ObjectId {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new HttpError(400, "Invalid seller application ID");
  }

  return new ObjectId(value);
}

export function validateCreateSellerApplicationInput(
  body: unknown,
): CreateSellerApplicationInput {
  const record = isRecord(body) ? body : {};
  const storeName = readText(record.storeName);
  const storeDescription = readText(record.storeDescription);
  const contactEmail = readText(record.contactEmail).toLowerCase();
  const contactPhone = readText(record.contactPhone);

  if (storeName.length < 2) {
    throw new HttpError(400, "Store name must be at least 2 characters");
  }

  if (storeName.length > 80) {
    throw new HttpError(400, "Store name must be 80 characters or fewer");
  }

  if (storeDescription.length < 10) {
    throw new HttpError(
      400,
      "Store description must be at least 10 characters",
    );
  }

  if (storeDescription.length > 1000) {
    throw new HttpError(
      400,
      "Store description must be 1000 characters or fewer",
    );
  }

  if (!contactEmail) {
    throw new HttpError(400, "Contact email is required");
  }

  if (contactEmail.length > 254 || !EMAIL_PATTERN.test(contactEmail)) {
    throw new HttpError(400, "Contact email must be a valid email address");
  }

  if (contactPhone && !PHONE_PATTERN.test(contactPhone)) {
    throw new HttpError(
      400,
      "Contact phone must be 6-30 characters using digits, spaces, +, -, or parentheses",
    );
  }

  return {
    storeName,
    storeDescription,
    contactEmail,
    contactPhone: contactPhone || null,
  };
}

export function validateSellerApplicationListQuery(
  query: Record<string, unknown>,
): AdminSellerApplicationListQuery {
  const search =
    typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const pageValue = Number(query.page ?? 1);
  const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const status = query.status;

  if (
    status !== undefined &&
    (typeof status !== "string" ||
      !SELLER_APPLICATION_STATUSES.includes(status as SellerApplicationStatus))
  ) {
    throw new HttpError(400, "Invalid application status filter");
  }

  return {
    page,
    search,
    status:
      status === undefined ? null : (status as SellerApplicationStatus),
  };
}

export function validateRejectionReason(value: unknown): string {
  const reason = readText(value);

  if (!reason) {
    throw new HttpError(400, "Rejection reason is required");
  }

  if (reason.length > 500) {
    throw new HttpError(400, "Rejection reason must be 500 characters or fewer");
  }

  return reason;
}

export function validateDecisionNote(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new HttpError(400, "Decision note must be text");
  }

  const note = value.trim();
  if (note.length === 0) {
    return null;
  }

  if (note.length > 500) {
    throw new HttpError(400, "Decision note must be 500 characters or fewer");
  }

  return note;
}

import type { ObjectId } from "mongodb";

export const SELLER_APPLICATION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

export type SellerApplicationStatus =
  (typeof SELLER_APPLICATION_STATUSES)[number];

export type SellerApplicationDocument = {
  _id: ObjectId;
  applicantId: ObjectId;
  storeName: string;
  storeDescription: string;
  contactEmail: string | null;
  contactPhone: string | null;
  status: SellerApplicationStatus;
  submittedAt: Date;
  reviewedBy: ObjectId | null;
  reviewedAt: Date | null;
  decisionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function normalizeSellerApplicationStatus(
  value: unknown,
): SellerApplicationStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}

function toIsoString(value: unknown): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

export function serializeSellerApplication(
  document: SellerApplicationDocument,
) {
  return {
    id: document._id.toHexString(),
    storeName: document.storeName,
    storeDescription: document.storeDescription,
    contactEmail:
      typeof document.contactEmail === "string" ? document.contactEmail : null,
    contactPhone:
      typeof document.contactPhone === "string" ? document.contactPhone : null,
    status: normalizeSellerApplicationStatus(document.status),
    submittedAt: toIsoString(document.submittedAt),
    reviewedAt: toIsoString(document.reviewedAt),
    decisionReason:
      typeof document.decisionReason === "string"
        ? document.decisionReason
        : null,
    createdAt: toIsoString(document.createdAt),
    updatedAt: toIsoString(document.updatedAt),
  };
}

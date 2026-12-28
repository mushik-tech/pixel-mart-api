import type { ObjectId } from "mongodb";

export type PaymentStatus = "pending" | "paid" | "failed" | "cancelled";

export type PaymentAttemptStatus =
  | "pending"
  | "verified"
  | "failed"
  | "cancelled"
  | "invalid";

export interface PaymentGatewayMeta {
  gatewayStatus: string | null;
  bankTransactionId: string | null;
}

export interface PaymentAttemptDocument {
  attemptNumber: number;
  gatewayTransactionId: string;
  amount: number;
  currency: "BDT";
  status: PaymentAttemptStatus;
  gatewayValidationId: string | null;
  gatewayStatus: string | null;
  initiatedAt: Date;
  completedAt: Date | null;
}

export interface PaymentDocument {
  _id: ObjectId;
  orderId: ObjectId;
  buyerId: ObjectId;
  gateway: "sslcommerz";
  amount: number;
  currency: "BDT";
  status: PaymentStatus;
  transactionId: string | null;
  gatewayValidationId: string | null;
  validatedAt: Date | null;
  gatewayMeta: PaymentGatewayMeta | null;
  attempts: PaymentAttemptDocument[];
  createdAt: Date;
  updatedAt: Date;
}

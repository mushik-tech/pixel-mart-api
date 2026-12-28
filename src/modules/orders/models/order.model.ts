import type { ObjectId } from "mongodb";

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";

export const COMMISSION_RATE_BPS = 1000;

export interface OrderItemDocument {
  productId: ObjectId;
  sellerId: ObjectId;
  sellerStoreName: string;
  productName: string;
  quantity: number;
  unitRegularPrice: number;
  unitPaidPrice: number;
  lineTotal: number;
  commissionRateBps: number;
  commissionAmount: number;
  sellerNetAmount: number;
}

export interface OrderDocument {
  _id: ObjectId;
  orderNumber: string;
  buyerId: ObjectId;
  status: OrderStatus;
  currency: "BDT";
  subtotal: number;
  discountTotal: number;
  totalAmount: number;
  itemCount: number;
  items: OrderItemDocument[];
  paidAt: Date | null;
  failedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Half-up integer commission: 1000 bps (10%) of a poisha line total. */
export function calculateCommissionAmount(lineTotal: number): number {
  return Math.floor((lineTotal * COMMISSION_RATE_BPS + 5000) / 10000);
}

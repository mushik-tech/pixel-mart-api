import type { ObjectId } from "mongodb";

export interface PurchaseDocument {
  _id: ObjectId;
  buyerId: ObjectId;
  productId: ObjectId;
  sellerId: ObjectId;
  orderId: ObjectId;
  paidAmount: number;
  currency: "BDT";
  purchasedAt: Date;
  downloadCount: number;
  lastDownloadedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

import type { ObjectId } from "mongodb";

export interface CartItem {
  productId: ObjectId;
  quantity: number;
  addedAt: Date;
}

export interface CartDocument {
  _id: ObjectId;
  userId: ObjectId;
  items: CartItem[];
  createdAt: Date;
  updatedAt: Date;
}

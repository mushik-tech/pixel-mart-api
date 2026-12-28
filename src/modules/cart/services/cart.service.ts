import { ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import type { ProductDocument } from "../../products/models/product.model.ts";
import type { CartDocument, CartItem } from "../models/cart.model.ts";

const carts = db.collection<CartDocument>("carts");
const products = db.collection<ProductDocument>("products");

type UserRow = {
  _id: ObjectId;
  name?: unknown;
  role?: unknown;
  accountStatus?: unknown;
  sellerStatus?: unknown;
  sellerProfile?: { storeName?: unknown } | null;
};

const users = db.collection<UserRow>("users");

export type ResolvedAvailableCartItem = {
  productId: string;
  available: true;
  name: string;
  thumbnailUrl: string;
  fileType: ProductDocument["fileType"];
  seller: { id: string; storeName: string };
  regularPrice: number;
  discountPrice: number | null;
  effectivePrice: number;
  currency: "BDT";
  quantity: number;
  addedAt: string;
};

export type ResolvedUnavailableCartItem = {
  productId: string;
  available: false;
  quantity: number;
  addedAt: string;
};

export type ResolvedCartItem =
  | ResolvedAvailableCartItem
  | ResolvedUnavailableCartItem;

function trimmedText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toIsoDate(value: unknown): string {
  return value instanceof Date ? value.toISOString() : new Date(0).toISOString();
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function sellerStoreName(seller: UserRow): string {
  return (
    trimmedText(seller.sellerProfile?.storeName) ||
    trimmedText(seller.name) ||
    "PixelMart Seller"
  );
}

async function resolveCartItems(
  rawItems: CartItem[],
): Promise<ResolvedCartItem[]> {
  if (rawItems.length === 0) {
    return [];
  }

  const productIds = rawItems.map((item) => item.productId);
  const productDocs = await products
    .find({ _id: { $in: productIds }, status: "approved" })
    .toArray();

  const productMap = new Map(
    productDocs.map((product) => [product._id.toHexString(), product]),
  );

  const sellerIds = [
    ...new Map(
      productDocs.map((product) => [
        product.sellerId.toHexString(),
        product.sellerId,
      ]),
    ).values(),
  ];

  const sellerDocs =
    sellerIds.length > 0
      ? await users
          .find(
            {
              _id: { $in: sellerIds },
              role: "seller",
              accountStatus: "active",
              sellerStatus: "active",
            },
            { projection: { name: 1, sellerProfile: 1 } },
          )
          .toArray()
      : [];

  const sellerMap = new Map(
    sellerDocs.map((seller) => [seller._id.toHexString(), seller]),
  );

  return rawItems.map((item): ResolvedCartItem => {
    const productId = item.productId.toHexString();
    const product = productMap.get(productId);
    const seller = product
      ? sellerMap.get(product.sellerId.toHexString())
      : undefined;

    if (!product || !seller) {
      return {
        productId,
        available: false,
        quantity: item.quantity,
        addedAt: toIsoDate(item.addedAt),
      };
    }

    const regularPrice = product.regularPrice;
    const discountPrice = product.discountPrice ?? null;
    const effectivePrice = discountPrice ?? regularPrice;

    return {
      productId,
      available: true,
      name: product.name,
      thumbnailUrl: product.thumbnailUrl,
      fileType: product.fileType,
      seller: {
        id: product.sellerId.toHexString(),
        storeName: sellerStoreName(seller),
      },
      regularPrice,
      discountPrice,
      effectivePrice,
      currency: product.currency,
      quantity: item.quantity,
      addedAt: toIsoDate(item.addedAt),
    };
  });
}

function serializeCart(items: ResolvedCartItem[]) {
  return {
    items,
    itemCount: items.length,
    availableItemCount: items.filter((item) => item.available).length,
  };
}

export async function ensureCartIndexes() {
  await carts.createIndexes([
    { key: { userId: 1 }, name: "userId_unique", unique: true },
  ]);
}

async function ensureCartDocument(userId: ObjectId): Promise<CartDocument> {
  const now = new Date();

  try {
    await carts.updateOne(
      { userId },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          userId,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // A concurrent request created the cart; the unique userId index makes
    // the retry read return that cart below.
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
  }

  const cart = await carts.findOne({ userId });

  if (!cart) {
    throw new HttpError(500, "Unable to initialize cart");
  }

  return cart;
}

export async function getResolvedCart(
  userId: ObjectId,
): Promise<ResolvedCartItem[]> {
  const cart = await carts.findOne({ userId });

  if (!cart || (cart.items ?? []).length === 0) {
    return [];
  }

  return resolveCartItems(cart.items);
}

export async function getCartForUser(userId: ObjectId) {
  return serializeCart(await getResolvedCart(userId));
}

export async function resolveAvailableProduct(
  productId: ObjectId,
): Promise<ResolvedAvailableCartItem> {
  const [item] = await resolveCartItems([
    { productId, quantity: 1, addedAt: new Date() },
  ]);

  if (!item || !item.available) {
    throw new HttpError(404, "Product not found or no longer available");
  }

  return item;
}

export async function addCartItem(userId: ObjectId, productId: ObjectId) {
  // Make sure only a currently public, approved product can be added.
  await resolveAvailableProduct(productId);

  await ensureCartDocument(userId);

  const now = new Date();
  await carts.findOneAndUpdate(
    { userId, "items.productId": { $ne: productId } },
    {
      $push: {
        items: { productId, quantity: 1, addedAt: now },
      },
      $set: { updatedAt: now },
    },
    { returnDocument: "after" },
  );

  return getCartForUser(userId);
}

/** Best-effort removal of ordered products from the buyer's cart. */
export async function removeCartItems(
  userId: ObjectId,
  productIds: ObjectId[],
) {
  if (productIds.length === 0) {
    return;
  }

  await carts.updateOne(
    { userId },
    {
      $pull: { items: { productId: { $in: productIds } } },
      $set: { updatedAt: new Date() },
    },
  );
}

export async function removeCartItem(userId: ObjectId, productId: ObjectId) {
  const updated = await carts.findOneAndUpdate(
    { userId },
    {
      $pull: { items: { productId } },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    return { items: [], itemCount: 0, availableItemCount: 0 };
  }

  const items = await resolveCartItems(updated.items ?? []);
  return serializeCart(items);
}

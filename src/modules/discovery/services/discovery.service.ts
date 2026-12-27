import type { Document, ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  getProductCategoryId,
  type ProductDocument,
} from "../../products/models/product.model.ts";
import type {
  DiscoveryQuery,
  DiscoverySort,
} from "../validators/discovery.validator.ts";

const products = db.collection<ProductDocument>("products");
const users = db.collection("users");
const categories = db.collection("categories");

const SORT_STAGES: Record<DiscoverySort, Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { effectivePrice: 1, _id: -1 },
  price_desc: { effectivePrice: -1, _id: -1 },
  best_selling: { salesCount: -1, _id: -1 },
};

type SellerSnapshot = {
  _id: ObjectId;
  name?: unknown;
  image?: unknown;
  sellerProfile?: {
    storeName?: unknown;
  } | null;
};

type CategorySnapshot = {
  _id?: ObjectId;
  name?: unknown;
  slug?: unknown;
} | null;

type DiscoveryProductRow = {
  _id: ObjectId;
  name: string;
  shortDescription: string;
  thumbnailUrl: string;
  categoryId: ObjectId;
  category: CategorySnapshot;
  seller: SellerSnapshot;
  regularPrice: number;
  discountPrice: number | null;
  effectivePrice: number;
  currency: string;
  fileType: string;
  assetType: string | null;
  tags: string[];
  software: string[];
  ratingSummary?: { average?: number; count?: number };
  salesCount?: number;
  createdAt: Date;
  approvedAt: Date | null;
};

type DiscoveryFacetResult = {
  items: DiscoveryProductRow[];
  total: { count: number }[];
};

let discoveryIndexesPromise: Promise<void> | null = null;

/**
 * Creates the product indexes used by public discovery. Safe to call more than
 * once; the promise is shared per server process.
 */
export function ensureDiscoveryIndexes(): Promise<void> {
  if (!discoveryIndexesPromise) {
    discoveryIndexesPromise = products
      .createIndexes([
        {
          key: { status: 1, categoryId: 1, effectivePrice: 1 },
          name: "discovery_status_category_price",
        },
        {
          key: { status: 1, effectivePrice: 1 },
          name: "discovery_status_price",
        },
        {
          key: { status: 1, fileType: 1, effectivePrice: 1 },
          name: "discovery_status_filetype_price",
        },
        {
          key: { status: 1, "ratingSummary.average": -1 },
          name: "discovery_status_rating",
        },
        {
          key: { status: 1, salesCount: -1 },
          name: "discovery_status_sales",
        },
        {
          key: { status: 1, createdAt: -1 },
          name: "discovery_status_created",
        },
        {
          key: { sellerId: 1, status: 1, createdAt: -1 },
          name: "discovery_seller_status_created",
        },
      ])
      .then(() => undefined)
      .catch((error: unknown) => {
        discoveryIndexesPromise = null;
        throw error;
      });
  }

  return discoveryIndexesPromise;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function trimmedText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function serializeSeller(seller: SellerSnapshot) {
  return {
    id: seller._id.toHexString(),
    storeName:
      trimmedText(seller.sellerProfile?.storeName) ??
      trimmedText(seller.name) ??
      "PixelMart Seller",
    avatarUrl: trimmedText(seller.image),
  };
}

function serializeCategory(category: CategorySnapshot, fallbackId: ObjectId) {
  return {
    id: (category?._id ?? fallbackId).toHexString(),
    name: trimmedText(category?.name) ?? "Uncategorized",
    slug: trimmedText(category?.slug) ?? "",
  };
}

function toIsoDate(value: Date | null | undefined): string | null {
  return value instanceof Date ? value.toISOString() : null;
}

function serializeDiscoveryProduct(row: DiscoveryProductRow) {
  return {
    id: row._id.toHexString(),
    name: row.name,
    shortDescription: row.shortDescription,
    thumbnailUrl: row.thumbnailUrl,
    category: serializeCategory(row.category, row.categoryId),
    seller: serializeSeller(row.seller),
    regularPrice: row.regularPrice,
    discountPrice: row.discountPrice ?? null,
    effectivePrice: row.effectivePrice,
    currency: row.currency,
    fileType: row.fileType,
    assetType: row.assetType ?? null,
    tags: row.tags ?? [],
    software: row.software ?? [],
    ratingSummary: {
      average: row.ratingSummary?.average ?? 0,
      count: row.ratingSummary?.count ?? 0,
    },
    salesCount: row.salesCount ?? 0,
    createdAt: toIsoDate(row.createdAt),
    approvedAt: toIsoDate(row.approvedAt),
  };
}

function buildActiveSellerMatch() {
  return {
    "seller.role": "seller",
    "seller.accountStatus": "active",
    "seller.sellerStatus": "active",
  };
}

export async function listPublicProducts(query: DiscoveryQuery) {
  const match: Document = { status: "approved" };

  if (query.categorySlug) {
    const category = await categories.findOne(
      { slug: query.categorySlug, isActive: true },
      { projection: { _id: 1 } },
    );

    if (!category) {
      return {
        products: [],
        pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
      };
    }

    match.categoryId = category._id;
  }

  if (query.minPricePoisha !== null || query.maxPricePoisha !== null) {
    const priceRange: Record<string, number> = {};
    if (query.minPricePoisha !== null) priceRange.$gte = query.minPricePoisha;
    if (query.maxPricePoisha !== null) priceRange.$lte = query.maxPricePoisha;
    match.effectivePrice = priceRange;
  }

  if (query.minRating !== null) {
    match["ratingSummary.average"] = { $gte: query.minRating };
  }

  if (query.fileType) {
    match.fileType = query.fileType;
  }

  const pipeline: Document[] = [
    { $match: match },
    {
      $lookup: {
        from: "users",
        localField: "sellerId",
        foreignField: "_id",
        as: "seller",
      },
    },
    { $unwind: "$seller" },
    { $match: buildActiveSellerMatch() },
    {
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
  ];

  if (query.search) {
    const regex = { $regex: escapeRegExp(query.search), $options: "i" };
    pipeline.push({
      $match: {
        $or: [
          { name: regex },
          { shortDescription: regex },
          { fullDescription: regex },
          { tags: regex },
          { software: regex },
          { assetType: regex },
          { "seller.sellerProfile.storeName": regex },
          { "seller.name": regex },
          { "category.name": regex },
        ],
      },
    });
  }

  pipeline.push(
    { $sort: SORT_STAGES[query.sort] },
    {
      $facet: {
        items: [
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
          {
            $project: {
              _id: 1,
              name: 1,
              shortDescription: 1,
              thumbnailUrl: 1,
              categoryId: 1,
              category: 1,
              seller: 1,
              regularPrice: 1,
              discountPrice: 1,
              effectivePrice: 1,
              currency: 1,
              fileType: 1,
              assetType: 1,
              tags: 1,
              software: 1,
              ratingSummary: 1,
              salesCount: 1,
              createdAt: 1,
              approvedAt: 1,
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  );

  const [facet] = await products
    .aggregate<DiscoveryFacetResult>(pipeline)
    .toArray();

  const total = facet?.total[0]?.count ?? 0;
  const items = facet?.items ?? [];

  return {
    products: items.map(serializeDiscoveryProduct),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getPublicProduct(productId: ObjectId) {
  const product = await products.findOne({
    _id: productId,
    status: "approved",
  });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const [seller, category] = await Promise.all([
    users.findOne(
      {
        _id: product.sellerId,
        role: "seller",
        accountStatus: "active",
        sellerStatus: "active",
      },
      {
        projection: {
          name: 1,
          image: 1,
          "sellerProfile.storeName": 1,
          "sellerProfile.storeDescription": 1,
        },
      },
    ),
    categories.findOne(
      { _id: getProductCategoryId(product) },
      { projection: { name: 1, slug: 1 } },
    ),
  ]);

  if (!seller) {
    throw new HttpError(404, "Product not found");
  }

  const sellerSnapshot = seller as unknown as SellerSnapshot;

  return {
    id: product._id.toHexString(),
    name: product.name,
    shortDescription: product.shortDescription,
    fullDescription: product.fullDescription,
    thumbnailUrl: product.thumbnailUrl,
    previewImageUrls: product.previewImageUrls ?? [],
    category: serializeCategory(
      category as unknown as CategorySnapshot,
      product.categoryId,
    ),
    seller: {
      ...serializeSeller(sellerSnapshot),
      storeDescription:
        trimmedText(
          (sellerSnapshot.sellerProfile as { storeDescription?: unknown } | null)
            ?.storeDescription,
        ) ?? null,
    },
    regularPrice: product.regularPrice,
    discountPrice: product.discountPrice ?? null,
    effectivePrice: product.effectivePrice,
    currency: product.currency,
    fileType: product.fileType,
    fileSizeBytes: Number(product.fileSizeBytes),
    assetType: product.assetType ?? null,
    tags: product.tags ?? [],
    software: product.software ?? [],
    ratingSummary: {
      average: product.ratingSummary?.average ?? 0,
      count: product.ratingSummary?.count ?? 0,
    },
    salesCount: product.salesCount ?? 0,
    createdAt: toIsoDate(product.createdAt),
    updatedAt: toIsoDate(product.updatedAt),
    approvedAt: toIsoDate(product.approvedAt),
  };
}

import type { ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { listPublicProducts } from "../../discovery/services/discovery.service.ts";
import type { DiscoveryQuery } from "../../discovery/validators/discovery.validator.ts";

const FEATURED_PRODUCT_LIMIT = 6;
const TRENDING_PRODUCT_LIMIT = 4;
const FEATURED_CREATOR_LIMIT = 4;

const baseDiscoveryQuery: Omit<DiscoveryQuery, "sort" | "limit"> = {
  search: "",
  categorySlug: null,
  minPricePoisha: null,
  maxPricePoisha: null,
  minRating: null,
  fileType: null,
  page: 1,
};

type FeaturedCreatorRow = {
  _id: ObjectId;
  name?: unknown;
  image?: unknown;
  sellerProfile?: {
    storeName?: unknown;
    storeDescription?: unknown;
  } | null;
  productCount: number;
};

function trimmedText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function listFeaturedCreators() {
  const users = db.collection("users");

  const rows = await users
    .aggregate<FeaturedCreatorRow>([
      {
        $match: {
          role: "seller",
          accountStatus: "active",
          sellerStatus: "active",
        },
      },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "sellerId",
          as: "publishedProducts",
          pipeline: [{ $match: { status: "approved" } }, { $project: { _id: 1 } }],
        },
      },
      {
        $addFields: {
          productCount: { $size: "$publishedProducts" },
        },
      },
      { $match: { productCount: { $gt: 0 } } },
      { $sort: { productCount: -1, _id: 1 } },
      { $limit: FEATURED_CREATOR_LIMIT },
      {
        $project: {
          name: 1,
          image: 1,
          "sellerProfile.storeName": 1,
          "sellerProfile.storeDescription": 1,
          productCount: 1,
        },
      },
    ])
    .toArray();

  return rows.map((row) => {
    const ownerName = trimmedText(row.name) ?? "";
    return {
      id: row._id.toHexString(),
      storeName:
        trimmedText(row.sellerProfile?.storeName) ||
        ownerName ||
        "PixelMart Seller",
      ownerName,
      avatarUrl: trimmedText(row.image),
      storeDescription: trimmedText(row.sellerProfile?.storeDescription),
      productCount: row.productCount,
    };
  });
}

/**
 * Public homepage data derived from MongoDB:
 * - featuredProducts: the 6 newest approved products from active sellers
 * - trendingProducts: approved products ranked by verified sales (`salesCount`)
 * - featuredCreators: active sellers ranked by their approved product count
 */
export async function getHomepageData() {
  const [featured, trending, featuredCreators] = await Promise.all([
    listPublicProducts({
      ...baseDiscoveryQuery,
      sort: "newest",
      limit: FEATURED_PRODUCT_LIMIT,
    }),
    listPublicProducts({
      ...baseDiscoveryQuery,
      sort: "best_selling",
      limit: TRENDING_PRODUCT_LIMIT,
    }),
    listFeaturedCreators(),
  ]);

  return {
    featuredProducts: featured.products,
    trendingProducts: trending.products,
    featuredCreators,
  };
}

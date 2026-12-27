import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  PRODUCT_FILE_TYPES,
  type ProductFileType,
} from "../../products/models/product.model.ts";

export const DISCOVERY_SORTS = [
  "newest",
  "price_asc",
  "price_desc",
  "best_selling",
] as const;

export type DiscoverySort = (typeof DISCOVERY_SORTS)[number];

export const DEFAULT_PAGE_LIMIT = 12;
export const MAX_PAGE_LIMIT = 48;
const MAX_SEARCH_LENGTH = 100;

export type DiscoveryQuery = {
  search: string;
  categorySlug: string | null;
  /** BDT filters converted to integer poisha for MongoDB queries. */
  minPricePoisha: number | null;
  maxPricePoisha: number | null;
  minRating: number | null;
  fileType: ProductFileType | null;
  sort: DiscoverySort;
  page: number;
  limit: number;
};

function readParam(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0].trim();
  }

  return "";
}

function parseBdtToPoisha(value: string, label: string): number | null {
  if (!value) return null;

  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    throw new HttpError(
      400,
      `${label} must be a valid BDT amount with up to 2 decimal places`,
    );
  }

  const [takaPart, paisaPart = ""] = value.split(".");
  const amount = Number(takaPart) * 100 + Number(paisaPart.padEnd(2, "0"));

  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new HttpError(400, `${label} must be zero or greater`);
  }

  return amount;
}

function parseMinRating(value: string): number | null {
  if (!value) return null;

  if (!/^[1-5](\.\d{1,2})?$/.test(value)) {
    throw new HttpError(400, "Rating must be a number between 1 and 5");
  }

  const rating = Number(value);
  if (rating < 1 || rating > 5) {
    throw new HttpError(400, "Rating must be a number between 1 and 5");
  }

  return rating;
}

function parsePositiveInteger(
  value: string,
  label: string,
  fallback: number,
): number {
  if (!value) return fallback;

  if (!/^\d+$/.test(value)) {
    throw new HttpError(400, `${label} must be a positive integer`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new HttpError(400, `${label} must be a positive integer`);
  }

  return parsed;
}

export function validateDiscoveryQuery(
  rawQuery: Record<string, unknown>,
): DiscoveryQuery {
  const search = readParam(rawQuery.search);
  if (search.length > MAX_SEARCH_LENGTH) {
    throw new HttpError(
      400,
      `Search keyword must be ${MAX_SEARCH_LENGTH} characters or fewer`,
    );
  }

  const categoryValue = readParam(rawQuery.category).toLowerCase();
  if (categoryValue && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categoryValue)) {
    throw new HttpError(400, "Invalid category filter");
  }
  const categorySlug = categoryValue || null;

  const minPricePoisha = parseBdtToPoisha(
    readParam(rawQuery.minPrice),
    "Minimum price",
  );
  const maxPricePoisha = parseBdtToPoisha(
    readParam(rawQuery.maxPrice),
    "Maximum price",
  );
  if (
    minPricePoisha !== null &&
    maxPricePoisha !== null &&
    minPricePoisha > maxPricePoisha
  ) {
    throw new HttpError(
      400,
      "Minimum price cannot be greater than maximum price",
    );
  }

  const minRating = parseMinRating(readParam(rawQuery.rating));

  const fileTypeValue = readParam(rawQuery.fileType).toUpperCase();
  let fileType: ProductFileType | null = null;
  if (fileTypeValue) {
    if (!PRODUCT_FILE_TYPES.includes(fileTypeValue as ProductFileType)) {
      throw new HttpError(
        400,
        `File type must be one of ${PRODUCT_FILE_TYPES.join(", ")}`,
      );
    }
    fileType = fileTypeValue as ProductFileType;
  }

  const sortValue = readParam(rawQuery.sort).toLowerCase();
  let sort: DiscoverySort = "newest";
  if (sortValue) {
    if (!DISCOVERY_SORTS.includes(sortValue as DiscoverySort)) {
      throw new HttpError(
        400,
        `Sort must be one of ${DISCOVERY_SORTS.join(", ")}`,
      );
    }
    sort = sortValue as DiscoverySort;
  }

  const page = parsePositiveInteger(readParam(rawQuery.page), "Page", 1);
  const limit = parsePositiveInteger(
    readParam(rawQuery.limit),
    "Limit",
    DEFAULT_PAGE_LIMIT,
  );
  if (limit > MAX_PAGE_LIMIT) {
    throw new HttpError(400, `Limit cannot exceed ${MAX_PAGE_LIMIT}`);
  }

  return {
    search,
    categorySlug,
    minPricePoisha,
    maxPricePoisha,
    minRating,
    fileType,
    sort,
    page,
    limit,
  };
}

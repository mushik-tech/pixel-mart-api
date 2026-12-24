import { Long, type ObjectId } from "mongodb";

export const PRODUCT_FILE_TYPES = [
  "ZIP",
  "PDF",
  "PSD",
  "FIG",
  "MP4",
  "MP3",
  "EPUB",
] as const;

export type ProductFileType = (typeof PRODUCT_FILE_TYPES)[number];

export const PRODUCT_FILE_RULES: Record<
  ProductFileType,
  { extensions: string[]; mimeTypes: string[] }
> = {
  ZIP: {
    extensions: ["zip"],
    mimeTypes: ["application/zip", "application/x-zip-compressed"],
  },
  PDF: { extensions: ["pdf"], mimeTypes: ["application/pdf"] },
  PSD: {
    extensions: ["psd"],
    mimeTypes: ["image/vnd.adobe.photoshop"],
  },
  FIG: {
    extensions: ["fig"],
    mimeTypes: ["application/octet-stream", "application/figma"],
  },
  MP4: { extensions: ["mp4"], mimeTypes: ["video/mp4"] },
  MP3: { extensions: ["mp3"], mimeTypes: ["audio/mpeg", "audio/mp3"] },
  EPUB: { extensions: ["epub"], mimeTypes: ["application/epub+zip"] },
};

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_FILE_SIZE_BYTES = 100 * 1024 * 1024;
export const MAX_PREVIEW_IMAGES = 5;

export type ProductStatus =
  "pending" | "approved" | "rejected" | "suspended" | "removed" | "archived";

export type ProductVersionStatus =
  "pending" | "approved" | "rejected" | "superseded";

export interface ProductFileMetadata {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: Long;
}

export interface ProductVersionContent {
  name: string;
  categoryId: ObjectId;
  shortDescription: string;
  fullDescription: string;
  thumbnailUrl: string;
  previewImageUrls: string[];
  tags: string[];
  software: string[];
  assetType: string | null;
  fileType: ProductFileType;
  fileSizeBytes: Long;
  regularPrice: number;
  discountPrice: number | null;
}

export interface ProductVersion {
  versionNumber: number;
  status: ProductVersionStatus;
  content: ProductVersionContent;
  files: ProductFileMetadata[];
  changeSummary: string | null;
  submittedAt: Date;
  reviewedBy: ObjectId | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  approvedAt: Date | null;
  supersededAt: Date | null;
}

export interface ProductModerationEntry {
  action: string;
  reason?: string;
  actorId: ObjectId;
  at: Date;
}

export interface ProductDocument {
  _id: ObjectId;
  sellerId: ObjectId;
  categoryId: ObjectId;
  name: string;
  shortDescription: string;
  fullDescription: string;
  thumbnailUrl: string;
  previewImageUrls: string[];
  tags: string[];
  software: string[];
  assetType: string | null;
  fileType: ProductFileType;
  fileSizeBytes: Long;
  regularPrice: number;
  discountPrice: number | null;
  effectivePrice: number;
  currency: "BDT";
  status: ProductStatus;
  currentVersionNumber: number | null;
  versions: ProductVersion[];
  moderationHistory: ProductModerationEntry[];
  rejectionReason: string | null;
  submittedAt: Date;
  approvedAt: Date | null;
  archivedAt: Date | null;
  salesCount: number;
  ratingSummary: { average: number; count: number };
  createdAt: Date;
  updatedAt: Date;
}

export function getLatestProductVersion(
  product: ProductDocument,
): ProductVersion | null {
  return product.versions.reduce<ProductVersion | null>(
    (latest, version) =>
      !latest || version.versionNumber > latest.versionNumber
        ? version
        : latest,
    null,
  );
}

export function getProductCategoryId(product: ProductDocument): ObjectId {
  const latestVersion = getLatestProductVersion(product);
  return latestVersion?.content.categoryId ?? product.categoryId;
}

export function serializeProduct(
  product: ProductDocument,
  categoryName: string | null = null,
) {
  const latestVersion = getLatestProductVersion(product);
  const content = latestVersion?.content;
  const primaryFile = latestVersion?.files?.[0];
  const regularPrice = content?.regularPrice ?? product.regularPrice;
  const discountPrice =
    content !== undefined ? content.discountPrice : product.discountPrice;

  return {
    id: product._id.toHexString(),
    sellerId: product.sellerId.toHexString(),
    categoryId: (content?.categoryId ?? product.categoryId).toHexString(),
    categoryName,
    name: content?.name ?? product.name,
    shortDescription: content?.shortDescription ?? product.shortDescription,
    fullDescription: content?.fullDescription ?? product.fullDescription,
    thumbnailUrl: content?.thumbnailUrl ?? product.thumbnailUrl,
    previewImageUrls:
      content?.previewImageUrls ?? product.previewImageUrls ?? [],
    tags: content?.tags ?? product.tags,
    fileType: content?.fileType ?? product.fileType,
    fileSizeBytes: Number(content?.fileSizeBytes ?? product.fileSizeBytes),
    fileName: primaryFile?.originalName ?? null,
    regularPrice,
    discountPrice,
    effectivePrice: discountPrice ?? regularPrice,
    currency: product.currency,
    status: product.status,
    currentVersionNumber: product.currentVersionNumber,
    rejectionReason: product.rejectionReason,
    salesCount: product.salesCount ?? 0,
    ratingSummary: product.ratingSummary ?? { average: 0, count: 0 },
    archivedAt:
      product.archivedAt instanceof Date
        ? product.archivedAt.toISOString()
        : null,
    submittedAt:
      product.submittedAt instanceof Date
        ? product.submittedAt.toISOString()
        : null,
    approvedAt:
      product.approvedAt instanceof Date
        ? product.approvedAt.toISOString()
        : null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

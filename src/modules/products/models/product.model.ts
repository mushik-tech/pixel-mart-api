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

export function serializeProduct(product: ProductDocument) {
  return {
    id: product._id.toHexString(),
    sellerId: product.sellerId.toHexString(),
    categoryId: product.categoryId.toHexString(),
    name: product.name,
    shortDescription: product.shortDescription,
    fullDescription: product.fullDescription,
    thumbnailUrl: product.thumbnailUrl,
    previewImageUrls: product.previewImageUrls,
    tags: product.tags,
    fileType: product.fileType,
    fileSizeBytes: Number(product.fileSizeBytes),
    regularPrice: product.regularPrice,
    discountPrice: product.discountPrice,
    effectivePrice: product.effectivePrice,
    currency: product.currency,
    status: product.status,
    currentVersionNumber: product.currentVersionNumber,
    rejectionReason: product.rejectionReason,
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

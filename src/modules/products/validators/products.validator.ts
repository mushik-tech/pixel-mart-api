import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_PREVIEW_IMAGES,
  MAX_PRODUCT_FILE_SIZE_BYTES,
  PRODUCT_FILE_RULES,
  PRODUCT_FILE_TYPES,
  type ProductFileType,
} from "../models/product.model.ts";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const GENERIC_MIME_TYPES = new Set(["", "application/octet-stream"]);

export type ProductUploadFiles = {
  thumbnail?: Express.Multer.File[];
  previewImages?: Express.Multer.File[];
  productFile?: Express.Multer.File[];
};

export type ProductFieldsInput = {
  name: string;
  categoryId: ObjectId;
  shortDescription: string;
  fullDescription: string;
  regularPrice: number;
  discountPrice: number | null;
  tags: string[];
  fileType: ProductFileType;
};

export type CreateProductInput = ProductFieldsInput;

export type ValidatedProductFiles = {
  thumbnail: Express.Multer.File;
  previewImages: Express.Multer.File[];
  productFile: Express.Multer.File;
};

export type ValidatedCreateProduct = {
  input: CreateProductInput;
  files: ValidatedProductFiles;
};

export type UpdateProductFileChanges = {
  thumbnail?: Express.Multer.File;
  previewImages?: Express.Multer.File[];
  productFile?: Express.Multer.File;
};

export type ValidatedUpdateProduct = {
  input: ProductFieldsInput;
  declaredFileSize: number;
  files: UpdateProductFileChanges;
};

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateProductId(value: unknown): ObjectId {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new HttpError(400, "Invalid product ID");
  }

  return new ObjectId(value);
}

export function validateRejectionReason(value: unknown): string {
  const reason = readText(value);
  if (!reason) {
    throw new HttpError(400, "Rejection reason is required");
  }
  if (reason.length > 500) {
    throw new HttpError(
      400,
      "Rejection reason must be 500 characters or fewer",
    );
  }
  return reason;
}

function parsePriceToPoisha(value: unknown, label: string): number {
  const text =
    typeof value === "string"
      ? value.trim()
      : typeof value === "number"
        ? String(value)
        : "";

  if (!text) {
    throw new HttpError(400, `${label} is required`);
  }

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new HttpError(
      400,
      `${label} must be a valid BDT amount with up to 2 decimal places`,
    );
  }

  const [takaPart, paisaPart = ""] = text.split(".");
  const amount = Number(takaPart) * 100 + Number(paisaPart.padEnd(2, "0"));

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new HttpError(400, `${label} must be greater than zero`);
  }

  return amount;
}

function parseTags(value: unknown): string[] {
  let rawTags: string[] = [];

  if (typeof value === "string") {
    rawTags = value.split(",");
  } else if (Array.isArray(value)) {
    rawTags = value
      .filter((item): item is string => typeof item === "string")
      .flatMap((item) => item.split(","));
  }

  const seen = new Set<string>();
  const tags: string[] = [];

  for (const rawTag of rawTags) {
    const tag = rawTag.trim();
    if (!tag) continue;

    if (tag.length > 30) {
      throw new HttpError(400, "Each tag must be 30 characters or fewer");
    }

    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }

  if (tags.length === 0) {
    throw new HttpError(400, "At least one tag is required");
  }

  if (tags.length > 10) {
    throw new HttpError(400, "A product can have at most 10 tags");
  }

  return tags;
}

function parseDeclaredFileSize(value: unknown): number {
  const declaredFileSize = readText(value);
  if (!/^\d+$/.test(declaredFileSize) || Number(declaredFileSize) <= 0) {
    throw new HttpError(400, "File size is required");
  }

  return Number(declaredFileSize);
}

function extensionOf(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index >= 0 ? filename.slice(index + 1).toLowerCase() : "";
}

function isAllowedImage(file: Express.Multer.File, label: string): void {
  const extension = extensionOf(file.originalname);

  if (
    !ALLOWED_IMAGE_EXTENSIONS.includes(
      extension as (typeof ALLOWED_IMAGE_EXTENSIONS)[number],
    )
  ) {
    throw new HttpError(400, `${label} must be a JPG, PNG, or WebP image`);
  }

  const mimeType = file.mimetype.toLowerCase();
  if (
    mimeType &&
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
    )
  ) {
    throw new HttpError(400, `${label} must be a JPG, PNG, or WebP image`);
  }

  if (file.size <= 0) {
    throw new HttpError(400, `${label} cannot be empty`);
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new HttpError(400, `${label} must be 5 MB or smaller`);
  }
}

function validateProductFile(
  productFile: Express.Multer.File,
  fileType: ProductFileType,
): void {
  const productExtension = extensionOf(productFile.originalname);
  const rules = PRODUCT_FILE_RULES[fileType];

  if (!rules.extensions.includes(productExtension)) {
    throw new HttpError(
      400,
      `Digital product file must match the selected ${fileType} file type`,
    );
  }

  const productMime = productFile.mimetype.toLowerCase();
  if (
    !GENERIC_MIME_TYPES.has(productMime) &&
    !rules.mimeTypes.includes(productMime)
  ) {
    throw new HttpError(
      400,
      `File content type is not permitted for ${fileType}`,
    );
  }

  if (productFile.size <= 0) {
    throw new HttpError(400, "Digital product file cannot be empty");
  }

  if (productFile.size > MAX_PRODUCT_FILE_SIZE_BYTES) {
    throw new HttpError(400, "Digital product file must be 100 MB or smaller");
  }
}

function validateProductFields(
  body: Record<string, unknown>,
): ProductFieldsInput {
  const name = readText(body.name);
  if (!name) {
    throw new HttpError(400, "Product name is required");
  }
  if (name.length > 120) {
    throw new HttpError(400, "Product name must be 120 characters or fewer");
  }

  const categoryIdValue = readText(body.categoryId);
  if (!OBJECT_ID_PATTERN.test(categoryIdValue)) {
    throw new HttpError(400, "Select an active category");
  }
  const categoryId = new ObjectId(categoryIdValue);

  const shortDescription = readText(body.shortDescription);
  if (!shortDescription) {
    throw new HttpError(400, "Short description is required");
  }
  if (shortDescription.length > 300) {
    throw new HttpError(
      400,
      "Short description must be 300 characters or fewer",
    );
  }

  const fullDescription = readText(body.fullDescription);
  if (!fullDescription) {
    throw new HttpError(400, "Full description is required");
  }
  if (fullDescription.length > 5000) {
    throw new HttpError(
      400,
      "Full description must be 5000 characters or fewer",
    );
  }

  const regularPrice = parsePriceToPoisha(body.regularPrice, "Regular price");

  const discountText = readText(body.discountPrice);
  const discountPrice = discountText
    ? parsePriceToPoisha(discountText, "Discount price")
    : null;

  if (discountPrice !== null && discountPrice >= regularPrice) {
    throw new HttpError(
      400,
      "Discount price must be lower than the regular price",
    );
  }

  const tags = parseTags(body.tags);

  const fileTypeValue = readText(body.fileType).toUpperCase();
  if (!PRODUCT_FILE_TYPES.includes(fileTypeValue as ProductFileType)) {
    throw new HttpError(
      400,
      "File type must be one of ZIP, PDF, PSD, FIG, MP4, MP3, or EPUB",
    );
  }
  const fileType = fileTypeValue as ProductFileType;

  return {
    name,
    categoryId,
    shortDescription,
    fullDescription,
    regularPrice,
    discountPrice,
    tags,
    fileType,
  };
}

function requireSingleFile(
  files: ProductUploadFiles | undefined,
  field: keyof ProductUploadFiles,
  label: string,
): Express.Multer.File {
  const matches = files?.[field] ?? [];

  if (matches.length === 0) {
    throw new HttpError(400, `${label} is required`);
  }

  if (matches.length > 1) {
    throw new HttpError(400, `Only one ${label.toLowerCase()} may be uploaded`);
  }

  return matches[0];
}

function validatePreviewImages(files: Express.Multer.File[]): void {
  if (files.length > MAX_PREVIEW_IMAGES) {
    throw new HttpError(
      400,
      `Upload at most ${MAX_PREVIEW_IMAGES} preview images`,
    );
  }

  files.forEach((file, index) =>
    isAllowedImage(file, `Preview image ${index + 1}`),
  );
}

export function validateCreateProduct(
  body: Record<string, unknown>,
  files: ProductUploadFiles | undefined,
): ValidatedCreateProduct {
  const input = validateProductFields(body);

  const thumbnail = requireSingleFile(files, "thumbnail", "Thumbnail image");
  isAllowedImage(thumbnail, "Thumbnail image");

  const previewImages = files?.previewImages ?? [];
  if (previewImages.length === 0) {
    throw new HttpError(400, "At least one preview image is required");
  }
  validatePreviewImages(previewImages);

  const productFile = requireSingleFile(
    files,
    "productFile",
    "Digital product file",
  );
  validateProductFile(productFile, input.fileType);

  const declaredFileSize = parseDeclaredFileSize(body.fileSize);
  if (declaredFileSize !== productFile.size) {
    throw new HttpError(400, "File size does not match the uploaded file");
  }

  return {
    input,
    files: {
      thumbnail,
      previewImages,
      productFile,
    },
  };
}

export function validateUpdateProduct(
  body: Record<string, unknown>,
  files: ProductUploadFiles | undefined,
): ValidatedUpdateProduct {
  const input = validateProductFields(body);
  const declaredFileSize = parseDeclaredFileSize(body.fileSize);

  const thumbnailFiles = files?.thumbnail ?? [];
  if (thumbnailFiles.length > 1) {
    throw new HttpError(400, "Only one thumbnail image may be uploaded");
  }
  const thumbnail = thumbnailFiles[0];
  if (thumbnail) {
    isAllowedImage(thumbnail, "Thumbnail image");
  }

  const previewImages = files?.previewImages ?? [];
  if (previewImages.length > 0) {
    validatePreviewImages(previewImages);
  }

  const productFiles = files?.productFile ?? [];
  if (productFiles.length > 1) {
    throw new HttpError(400, "Only one digital product file may be uploaded");
  }
  const productFile = productFiles[0];
  if (productFile) {
    validateProductFile(productFile, input.fileType);
    if (declaredFileSize !== productFile.size) {
      throw new HttpError(400, "File size does not match the uploaded file");
    }
  }

  return {
    input,
    declaredFileSize,
    files: {
      thumbnail,
      previewImages: previewImages.length > 0 ? previewImages : undefined,
      productFile,
    },
  };
}

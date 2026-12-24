import path from "node:path";
import { Long, ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  serializeProduct,
  type ProductDocument,
  type ProductVersionContent,
} from "../models/product.model.ts";
import type {
  CreateProductInput,
  ValidatedProductFiles,
} from "../validators/products.validator.ts";
import { findActiveCategoryById } from "./categories.service.ts";
import {
  deleteStoredFiles,
  storePrivateProductFile,
  storePublicProductImage,
} from "./product-storage.service.ts";

const products = db.collection<ProductDocument>("products");
const users = db.collection("users");

function sanitizeOriginalName(filename: string) {
  return (
    path
      .basename(filename)
      .replace(/[\u0000-\u001f]/g, "")
      .trim()
      .slice(0, 200) || "product-file"
  );
}

export async function createProduct(
  sellerId: ObjectId,
  input: CreateProductInput,
  files: ValidatedProductFiles,
) {
  const seller = await users.findOne(
    { _id: sellerId },
    { projection: { role: 1, accountStatus: 1, sellerStatus: 1 } },
  );

  if (
    !seller ||
    seller.role !== "seller" ||
    seller.accountStatus !== "active"
  ) {
    throw new HttpError(
      403,
      "Only active approved sellers can publish products",
    );
  }

  if (seller.sellerStatus === "suspended") {
    throw new HttpError(403, "Suspended sellers cannot publish products");
  }

  const category = await findActiveCategoryById(input.categoryId);
  if (!category) {
    throw new HttpError(
      400,
      "Selected category is not active or does not exist",
    );
  }

  const storedPaths: string[] = [];

  try {
    const productFile = await storePrivateProductFile(files.productFile);
    storedPaths.push(productFile.absolutePath);

    const thumbnail = await storePublicProductImage(files.thumbnail);
    storedPaths.push(thumbnail.absolutePath);

    const previewImageUrls: string[] = [];
    for (const previewFile of files.previewImages) {
      const preview = await storePublicProductImage(previewFile);
      storedPaths.push(preview.absolutePath);
      previewImageUrls.push(preview.url);
    }

    const now = new Date();
    const effectivePrice = input.discountPrice ?? input.regularPrice;
    const content: ProductVersionContent = {
      name: input.name,
      categoryId: input.categoryId,
      shortDescription: input.shortDescription,
      fullDescription: input.fullDescription,
      thumbnailUrl: thumbnail.url,
      previewImageUrls,
      tags: input.tags,
      software: [],
      assetType: null,
      fileType: input.fileType,
      fileSizeBytes: Long.fromNumber(files.productFile.size),
      regularPrice: input.regularPrice,
      discountPrice: input.discountPrice,
    };

    const productId = new ObjectId();
    const document: ProductDocument = {
      _id: productId,
      sellerId,
      categoryId: input.categoryId,
      name: input.name,
      shortDescription: input.shortDescription,
      fullDescription: input.fullDescription,
      thumbnailUrl: thumbnail.url,
      previewImageUrls,
      tags: input.tags,
      software: [],
      assetType: null,
      fileType: input.fileType,
      fileSizeBytes: Long.fromNumber(files.productFile.size),
      regularPrice: input.regularPrice,
      discountPrice: input.discountPrice,
      effectivePrice,
      currency: "BDT",
      status: "pending",
      currentVersionNumber: null,
      versions: [
        {
          versionNumber: 1,
          status: "pending",
          content,
          files: [
            {
              storageKey: productFile.storageKey,
              originalName: sanitizeOriginalName(
                files.productFile.originalname,
              ),
              mimeType:
                files.productFile.mimetype || "application/octet-stream",
              sizeBytes: Long.fromNumber(files.productFile.size),
            },
          ],
          changeSummary: null,
          submittedAt: now,
          reviewedBy: null,
          reviewedAt: null,
          rejectionReason: null,
          approvedAt: null,
          supersededAt: null,
        },
      ],
      moderationHistory: [
        {
          action: "submitted",
          actorId: sellerId,
          at: now,
        },
      ],
      rejectionReason: null,
      submittedAt: now,
      approvedAt: null,
      archivedAt: null,
      salesCount: 0,
      ratingSummary: { average: 0, count: 0 },
      createdAt: now,
      updatedAt: now,
    };

    await products.insertOne(document);

    return serializeProduct(document);
  } catch (error) {
    await deleteStoredFiles(storedPaths);
    throw error;
  }
}

export async function approveProduct(productId: ObjectId, adminId: ObjectId) {
  const product = await products.findOne({ _id: productId });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const pendingVersion = product.versions.find(
    (version) => version.status === "pending",
  );

  if (product.status !== "pending" || !pendingVersion) {
    throw new HttpError(409, "Only pending products can be approved");
  }

  const now = new Date();
  const setFields: Record<string, unknown> = {
    status: "approved",
    currentVersionNumber: pendingVersion.versionNumber,
    approvedAt: now,
    rejectionReason: null,
    updatedAt: now,
    "versions.$[pending].status": "approved",
    "versions.$[pending].approvedAt": now,
    "versions.$[pending].reviewedBy": adminId,
    "versions.$[pending].reviewedAt": now,
  };
  const arrayFilters: Record<string, unknown>[] = [
    { "pending.versionNumber": pendingVersion.versionNumber },
  ];

  if (product.currentVersionNumber !== null) {
    setFields["versions.$[previous].status"] = "superseded";
    setFields["versions.$[previous].supersededAt"] = now;
    arrayFilters.push({
      "previous.versionNumber": product.currentVersionNumber,
      "previous.status": "approved",
    });
  }

  const updated = await products.findOneAndUpdate(
    {
      _id: productId,
      status: "pending",
      versions: {
        $elemMatch: {
          versionNumber: pendingVersion.versionNumber,
          status: "pending",
        },
      },
    },
    {
      $set: setFields,
      $push: {
        moderationHistory: {
          action: "approved",
          actorId: adminId,
          at: now,
        },
      },
    },
    {
      arrayFilters,
      returnDocument: "after",
    },
  );

  if (!updated) {
    throw new HttpError(409, "Product is no longer pending");
  }

  return serializeProduct(updated);
}

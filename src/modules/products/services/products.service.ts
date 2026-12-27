import path from "node:path";
import { Long, ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  PRODUCT_FILE_RULES,
  getLatestProductVersion,
  getProductCategoryId,
  serializeProduct,
  type ProductDocument,
  type ProductVersionContent,
} from "../models/product.model.ts";
import type {
  CreateProductInput,
  UpdateProductFileChanges,
  ValidatedProductFiles,
} from "../validators/products.validator.ts";
import {
  findActiveCategoryById,
  findCategoryNameById,
  findCategoryNamesByIds,
} from "./categories.service.ts";
import {
  deleteStoredFiles,
  getFileExtension,
  getPrivateProductFilePath,
  getPublicProductImagePath,
  storePrivateProductFile,
  storePublicProductImage,
} from "./product-storage.service.ts";

const products = db.collection<ProductDocument>("products");
const users = db.collection("users");
const orders = db.collection("orders");
const payments = db.collection("payments");
const purchases = db.collection("purchases");
type CartDocument = {
  items: { productId: ObjectId; quantity?: number; addedAt?: Date }[];
  updatedAt?: Date;
};

const reviews = db.collection("reviews");
const carts = db.collection<CartDocument>("carts");

function sanitizeOriginalName(filename: string) {
  return (
    path
      .basename(filename)
      .replace(/[\u0000-\u001f]/g, "")
      .trim()
      .slice(0, 200) || "product-file"
  );
}

function sellerDisplayName(name: unknown) {
  return typeof name === "string" && name.trim()
    ? name.trim()
    : "Unknown seller";
}

function sellerEmail(email: unknown) {
  return typeof email === "string" ? email : null;
}

async function serializeAdminProduct(product: ProductDocument) {
  const [categoryName, seller] = await Promise.all([
    findCategoryNameById(getProductCategoryId(product)),
    users.findOne(
      { _id: product.sellerId },
      { projection: { name: 1, email: 1 } },
    ),
  ]);

  return {
    ...serializeProduct(product, categoryName),
    sellerName: sellerDisplayName(seller?.name),
    sellerEmail: sellerEmail(seller?.email),
  };
}

function getProductStoredPaths(product: ProductDocument): string[] {
  const storedPaths = new Set<string>();

  for (const version of product.versions ?? []) {
    for (const file of version.files ?? []) {
      const filePath = getPrivateProductFilePath(file.storageKey);
      if (filePath) storedPaths.add(filePath);
    }

    for (const url of [
      version.content?.thumbnailUrl,
      ...(version.content?.previewImageUrls ?? []),
    ]) {
      if (!url) continue;
      const imagePath = getPublicProductImagePath(url);
      if (imagePath) storedPaths.add(imagePath);
    }
  }

  for (const url of [
    product.thumbnailUrl,
    ...(product.previewImageUrls ?? []),
  ]) {
    const imagePath = getPublicProductImagePath(url);
    if (imagePath) storedPaths.add(imagePath);
  }

  return [...storedPaths];
}

async function getSellerAccount(sellerId: ObjectId) {
  return users.findOne(
    { _id: sellerId },
    { projection: { role: 1, accountStatus: 1, sellerStatus: 1 } },
  );
}

async function ensureSellerCanPublish(sellerId: ObjectId) {
  const seller = await getSellerAccount(sellerId);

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
}

async function ensureSellerCanManage(sellerId: ObjectId) {
  const seller = await getSellerAccount(sellerId);

  if (
    !seller ||
    seller.role !== "seller" ||
    seller.accountStatus !== "active"
  ) {
    throw new HttpError(
      403,
      "Only active approved sellers can manage products",
    );
  }

  if (seller.sellerStatus === "suspended") {
    throw new HttpError(403, "Suspended sellers cannot manage products");
  }
}

export async function listSellerProducts(sellerId: ObjectId) {
  const documents = await products
    .find({ sellerId })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  const categoryNames = await findCategoryNamesByIds(
    documents.map((document) => getProductCategoryId(document)),
  );

  return documents.map((document) =>
    serializeProduct(
      document,
      categoryNames.get(getProductCategoryId(document).toHexString()) ?? null,
    ),
  );
}

export async function listAdminProducts() {
  const documents = await products
    .find({})
    .sort({ submittedAt: -1, createdAt: -1, _id: -1 })
    .toArray();

  if (documents.length === 0) return [];

  const categoryNames = await findCategoryNamesByIds(
    documents.map((document) => getProductCategoryId(document)),
  );
  const sellerIds = [
    ...new Map(
      documents.map((document) => [
        document.sellerId.toHexString(),
        document.sellerId,
      ]),
    ).values(),
  ];
  const sellerDocuments = await users
    .find({ _id: { $in: sellerIds } }, { projection: { name: 1, email: 1 } })
    .toArray();
  const sellersById = new Map(
    sellerDocuments.map((seller) => [seller._id.toHexString(), seller]),
  );

  return documents.map((document) => {
    const seller = sellersById.get(document.sellerId.toHexString());
    return {
      ...serializeProduct(
        document,
        categoryNames.get(getProductCategoryId(document).toHexString()) ?? null,
      ),
      sellerName: sellerDisplayName(seller?.name),
      sellerEmail: sellerEmail(seller?.email),
    };
  });
}

export async function getAdminProduct(productId: ObjectId) {
  const product = await products.findOne({ _id: productId });
  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  return serializeAdminProduct(product);
}

export async function getSellerProduct(
  sellerId: ObjectId,
  productId: ObjectId,
) {
  const product = await products.findOne({ _id: productId, sellerId });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const categoryName = await findCategoryNameById(
    getProductCategoryId(product),
  );
  return serializeProduct(product, categoryName);
}

export async function createProduct(
  sellerId: ObjectId,
  input: CreateProductInput,
  files: ValidatedProductFiles,
) {
  await ensureSellerCanPublish(sellerId);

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

    return serializeProduct(document, category.name);
  } catch (error) {
    await deleteStoredFiles(storedPaths);
    throw error;
  }
}

export async function updateSellerProduct(
  sellerId: ObjectId,
  productId: ObjectId,
  input: CreateProductInput,
  declaredFileSize: number,
  fileChanges: UpdateProductFileChanges,
) {
  await ensureSellerCanManage(sellerId);

  const product = await products.findOne({ _id: productId, sellerId });
  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  if (product.status === "suspended" || product.status === "removed") {
    throw new HttpError(
      409,
      "Suspended or removed products can only be reactivated by an Admin",
    );
  }

  const category = await findActiveCategoryById(input.categoryId);
  if (!category) {
    throw new HttpError(
      400,
      "Selected category is not active or does not exist",
    );
  }

  const latestVersion = getLatestProductVersion(product);
  const existingFile = latestVersion?.files?.[0];

  if (!fileChanges.productFile) {
    if (!existingFile) {
      throw new HttpError(400, "Digital product file is required");
    }

    if (Number(existingFile.sizeBytes) !== declaredFileSize) {
      throw new HttpError(400, "File size does not match the uploaded file");
    }

    const existingExtension = getFileExtension(existingFile.originalName);
    if (
      !PRODUCT_FILE_RULES[input.fileType].extensions.includes(existingExtension)
    ) {
      throw new HttpError(
        400,
        `Upload a new digital product file matching the selected ${input.fileType} file type`,
      );
    }
  }

  const previousThumbnailUrl =
    latestVersion?.content.thumbnailUrl ?? product.thumbnailUrl;
  const previousPreviewImageUrls =
    latestVersion?.content.previewImageUrls ?? product.previewImageUrls;
  const existingFileMetadata = existingFile ? { ...existingFile } : null;

  const storedPaths: string[] = [];

  try {
    let storedProductFile:
      Awaited<ReturnType<typeof storePrivateProductFile>> | undefined;

    if (fileChanges.productFile) {
      storedProductFile = await storePrivateProductFile(
        fileChanges.productFile,
      );
      storedPaths.push(storedProductFile.absolutePath);
    }

    let thumbnailUrl = previousThumbnailUrl;
    if (fileChanges.thumbnail) {
      const thumbnail = await storePublicProductImage(fileChanges.thumbnail);
      storedPaths.push(thumbnail.absolutePath);
      thumbnailUrl = thumbnail.url;
    }

    let previewImageUrls = previousPreviewImageUrls;
    if (fileChanges.previewImages && fileChanges.previewImages.length > 0) {
      previewImageUrls = [];
      for (const previewFile of fileChanges.previewImages) {
        const preview = await storePublicProductImage(previewFile);
        storedPaths.push(preview.absolutePath);
        previewImageUrls.push(preview.url);
      }
    }

    const now = new Date();
    const fileSizeBytes =
      fileChanges.productFile && storedProductFile
        ? Long.fromNumber(fileChanges.productFile.size)
        : existingFileMetadata!.sizeBytes;

    const files =
      fileChanges.productFile && storedProductFile
        ? [
            {
              storageKey: storedProductFile.storageKey,
              originalName: sanitizeOriginalName(
                fileChanges.productFile.originalname,
              ),
              mimeType:
                fileChanges.productFile.mimetype || "application/octet-stream",
              sizeBytes: Long.fromNumber(fileChanges.productFile.size),
            },
          ]
        : existingFileMetadata
          ? [existingFileMetadata]
          : [];

    const content: ProductVersionContent = {
      name: input.name,
      categoryId: input.categoryId,
      shortDescription: input.shortDescription,
      fullDescription: input.fullDescription,
      thumbnailUrl,
      previewImageUrls,
      tags: input.tags,
      software: [],
      assetType: null,
      fileType: input.fileType,
      fileSizeBytes,
      regularPrice: input.regularPrice,
      discountPrice: input.discountPrice,
    };

    const listingFields = {
      categoryId: input.categoryId,
      name: input.name,
      shortDescription: input.shortDescription,
      fullDescription: input.fullDescription,
      thumbnailUrl,
      previewImageUrls,
      tags: input.tags,
      software: [],
      assetType: null,
      fileType: input.fileType,
      fileSizeBytes,
      regularPrice: input.regularPrice,
      discountPrice: input.discountPrice,
      effectivePrice: input.discountPrice ?? input.regularPrice,
      currency: "BDT" as const,
    };
    const workflowFields = {
      status: "pending" as const,
      rejectionReason: null,
      archivedAt: null,
      submittedAt: now,
      updatedAt: now,
    };
    // Once a product has an approved version, the mirrored listing fields keep
    // that approved content while a new version waits for review. Before the
    // first approval, the listing mirrors the latest submission.
    const mirroredFields =
      product.currentVersionNumber === null
        ? { ...listingFields, ...workflowFields }
        : workflowFields;

    const historyEntry = {
      action: product.status === "archived" ? "relisted" : "submitted",
      actorId: sellerId,
      at: now,
    };

    const pendingVersion = product.versions.find(
      (version) => version.status === "pending",
    );

    let updated: ProductDocument | null;

    if (pendingVersion) {
      updated = await products.findOneAndUpdate(
        {
          _id: productId,
          sellerId,
          status: product.status,
          versions: {
            $elemMatch: {
              versionNumber: pendingVersion.versionNumber,
              status: "pending",
            },
          },
        },
        {
          $set: {
            ...mirroredFields,
            "versions.$[pending].content": content,
            "versions.$[pending].files": files,
            "versions.$[pending].status": "pending",
            "versions.$[pending].changeSummary": null,
            "versions.$[pending].submittedAt": now,
            "versions.$[pending].reviewedBy": null,
            "versions.$[pending].reviewedAt": null,
            "versions.$[pending].rejectionReason": null,
            "versions.$[pending].approvedAt": null,
            "versions.$[pending].supersededAt": null,
          },
          $push: { moderationHistory: historyEntry },
        },
        {
          arrayFilters: [
            { "pending.versionNumber": pendingVersion.versionNumber },
          ],
          returnDocument: "after",
        },
      );
    } else {
      const nextVersionNumber =
        Math.max(
          ...product.versions.map((version) => version.versionNumber),
          0,
        ) + 1;
      const newVersion = {
        versionNumber: nextVersionNumber,
        status: "pending" as const,
        content,
        files,
        changeSummary: null,
        submittedAt: now,
        reviewedBy: null,
        reviewedAt: null,
        rejectionReason: null,
        approvedAt: null,
        supersededAt: null,
      };

      updated = await products.findOneAndUpdate(
        { _id: productId, sellerId, status: product.status },
        {
          $set: mirroredFields,
          $push: { versions: newVersion, moderationHistory: historyEntry },
        },
        { returnDocument: "after" },
      );
    }

    if (!updated) {
      throw new HttpError(
        409,
        "Product changed while saving. Please try again.",
      );
    }

    return serializeProduct(updated, category.name);
  } catch (error) {
    await deleteStoredFiles(storedPaths);
    throw error;
  }
}

export async function archiveSellerProduct(
  sellerId: ObjectId,
  productId: ObjectId,
) {
  await ensureSellerCanManage(sellerId);

  const product = await products.findOne({ _id: productId, sellerId });
  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  if (product.status === "archived") {
    throw new HttpError(409, "Product is already archived");
  }

  const now = new Date();
  const updated = await products.findOneAndUpdate(
    { _id: productId, sellerId, status: { $ne: "archived" } },
    {
      $set: {
        status: "archived",
        archivedAt: now,
        updatedAt: now,
      },
      $push: {
        moderationHistory: {
          action: "archived",
          actorId: sellerId,
          at: now,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new HttpError(409, "Product is already archived");
  }

  return serializeProduct(
    updated,
    await findCategoryNameById(getProductCategoryId(updated)),
  );
}

export async function rejectAdminProduct(
  productId: ObjectId,
  adminId: ObjectId,
  reason: string,
) {
  const product = await products.findOne({ _id: productId });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const pendingVersion = product.versions.find(
    (version) => version.status === "pending",
  );

  if (product.status !== "pending" || !pendingVersion) {
    throw new HttpError(409, "Only pending products can be rejected");
  }

  const now = new Date();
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
      $set: {
        status: "rejected",
        rejectionReason: reason,
        updatedAt: now,
        "versions.$[pending].status": "rejected",
        "versions.$[pending].rejectionReason": reason,
        "versions.$[pending].reviewedBy": adminId,
        "versions.$[pending].reviewedAt": now,
      },
      $push: {
        moderationHistory: {
          action: "rejected",
          reason,
          actorId: adminId,
          at: now,
        },
      },
    },
    {
      arrayFilters: [{ "pending.versionNumber": pendingVersion.versionNumber }],
      returnDocument: "after",
    },
  );

  if (!updated) {
    throw new HttpError(409, "Product is no longer pending");
  }

  return serializeAdminProduct(updated);
}

export async function archiveAdminProduct(
  productId: ObjectId,
  adminId: ObjectId,
) {
  const product = await products.findOne({ _id: productId });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  if (product.status === "archived") {
    throw new HttpError(409, "Product is already archived");
  }

  const now = new Date();
  const updated = await products.findOneAndUpdate(
    { _id: productId, status: { $ne: "archived" } },
    {
      $set: {
        status: "archived",
        archivedAt: now,
        updatedAt: now,
      },
      $push: {
        moderationHistory: {
          action: "archived",
          actorId: adminId,
          at: now,
        },
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new HttpError(409, "Product is already archived");
  }

  return serializeAdminProduct(updated);
}

export async function deleteAdminProduct(productId: ObjectId) {
  const product = await products.findOne({ _id: productId });

  if (!product) {
    throw new HttpError(404, "Product not found");
  }

  const [order, payment, purchase, review] = await Promise.all([
    orders.findOne(
      { "items.productId": productId },
      { projection: { _id: 1 } },
    ),
    payments.findOne(
      { $or: [{ productId }, { "items.productId": productId }] },
      { projection: { _id: 1 } },
    ),
    purchases.findOne({ productId }, { projection: { _id: 1 } }),
    reviews.findOne({ productId }, { projection: { _id: 1 } }),
  ]);

  if (product.salesCount > 0 || order || payment || purchase || review) {
    throw new HttpError(
      409,
      "Product has purchase or financial records and cannot be permanently deleted. Archive it instead.",
    );
  }

  const storedPaths = getProductStoredPaths(product);
  const deleted = await products.findOneAndDelete({ _id: productId });

  if (!deleted) {
    throw new HttpError(404, "Product not found");
  }

  await carts.updateMany(
    { "items.productId": productId },
    {
      $pull: { items: { productId } },
      $set: { updatedAt: new Date() },
    },
  );
  await deleteStoredFiles(storedPaths);

  return { id: productId.toHexString(), deleted: true };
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
  const content = pendingVersion.content;
  const setFields: Record<string, unknown> = {
    status: "approved",
    currentVersionNumber: pendingVersion.versionNumber,
    categoryId: content.categoryId,
    name: content.name,
    shortDescription: content.shortDescription,
    fullDescription: content.fullDescription,
    thumbnailUrl: content.thumbnailUrl,
    previewImageUrls: content.previewImageUrls,
    tags: content.tags,
    software: content.software ?? [],
    assetType: content.assetType ?? null,
    fileType: content.fileType,
    fileSizeBytes: content.fileSizeBytes,
    regularPrice: content.regularPrice,
    discountPrice: content.discountPrice,
    effectivePrice: content.discountPrice ?? content.regularPrice,
    currency: "BDT",
    approvedAt: now,
    rejectionReason: null,
    archivedAt: null,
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

  return serializeAdminProduct(updated);
}

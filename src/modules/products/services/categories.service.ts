import type { ObjectId } from "mongodb";

import { db } from "../../../config/db.ts";
import {
  serializeCategory,
  type CategoryDocument,
} from "../models/category.model.ts";

const categories = db.collection<CategoryDocument>("categories");

export async function listActiveCategories() {
  const documents = await categories
    .find(
      { isActive: true },
      {
        projection: {
          name: 1,
          slug: 1,
          parentId: 1,
          description: 1,
          isActive: 1,
          sortOrder: 1,
        },
      },
    )
    .sort({ sortOrder: 1, name: 1 })
    .toArray();

  return documents.map(serializeCategory);
}

export async function findActiveCategoryById(categoryId: ObjectId) {
  return categories.findOne(
    { _id: categoryId, isActive: true },
    { projection: { _id: 1, name: 1 } },
  );
}

export async function findCategoryNameById(categoryId: ObjectId) {
  const category = await categories.findOne(
    { _id: categoryId },
    { projection: { name: 1 } },
  );

  return category?.name ?? null;
}

export async function findCategoryNamesByIds(categoryIds: ObjectId[]) {
  const uniqueIds = [
    ...new Map(categoryIds.map((id) => [id.toHexString(), id])).values(),
  ];
  if (uniqueIds.length === 0) return new Map<string, string>();

  const documents = await categories
    .find({ _id: { $in: uniqueIds } }, { projection: { _id: 1, name: 1 } })
    .toArray();

  return new Map(
    documents.map((document) => [document._id.toHexString(), document.name]),
  );
}

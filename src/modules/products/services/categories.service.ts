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

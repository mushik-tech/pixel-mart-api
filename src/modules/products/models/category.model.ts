import type { ObjectId } from "mongodb";

export type CategoryDocument = {
  _id: ObjectId;
  name: string;
  slug: string;
  parentId?: ObjectId | null;
  description?: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
};

export function serializeCategory(category: CategoryDocument) {
  return {
    id: category._id.toHexString(),
    name: category.name,
    slug: category.slug,
    parentId: category.parentId ? category.parentId.toHexString() : null,
    description:
      typeof category.description === "string" ? category.description : null,
  };
}

import { ObjectId, type ClientSession, type Filter } from "mongodb";

import { db, mongoClient } from "../../../config/db.ts";
import { HttpError } from "../../../shared/errors/http-error.ts";
import type { UserDocument } from "../../auth/user.repository.ts";
import {
  serializeSellerApplication,
  type SellerApplicationDocument,
} from "../models/seller-application.model.ts";
import type {
  AdminSellerApplicationListQuery,
  CreateSellerApplicationInput,
} from "../validators/seller-applications.validator.ts";

const sellerApplications = db.collection<SellerApplicationDocument>(
  "seller_applications",
);
const users = db.collection<UserDocument>("users");
const PAGE_SIZE = 25;

type UserSummaryDocument = {
  _id: ObjectId;
  name?: unknown;
  email?: unknown;
  image?: unknown;
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function serializeUserSummary(user: UserSummaryDocument) {
  return {
    id: user._id.toHexString(),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    image: typeof user.image === "string" ? user.image : null,
  };
}

async function findUserSummaries(
  ids: ObjectId[],
  session?: ClientSession,
) {
  const uniqueIds = [
    ...new Map(ids.map((id) => [id.toHexString(), id])).values(),
  ];

  if (uniqueIds.length === 0) {
    return new Map<string, UserSummaryDocument>();
  }

  const documents = await users
    .find<UserSummaryDocument>(
      { _id: { $in: uniqueIds } },
      {
        projection: { name: 1, email: 1, image: 1 },
        ...(session ? { session } : {}),
      },
    )
    .toArray();

  return new Map(documents.map((document) => [document._id.toHexString(), document]));
}

function serializeAdminSellerApplication(
  document: SellerApplicationDocument,
  userSummaries: Map<string, UserSummaryDocument>,
) {
  const applicant = userSummaries.get(document.applicantId.toHexString());
  const reviewer = document.reviewedBy
    ? userSummaries.get(document.reviewedBy.toHexString())
    : undefined;

  return {
    ...serializeSellerApplication(document),
    applicant: applicant ? serializeUserSummary(applicant) : null,
    reviewedBy: reviewer ? serializeUserSummary(reviewer) : null,
  };
}

export async function ensureSellerApplicationIndexes() {
  await sellerApplications.createIndexes([
    { key: { status: 1, submittedAt: -1 }, name: "status_submittedAt" },
    {
      key: { applicantId: 1, submittedAt: -1 },
      name: "applicantId_submittedAt",
    },
  ]);
  await sellerApplications.createIndex(
    { applicantId: 1 },
    {
      name: "one_pending_application_per_applicant",
      unique: true,
      partialFilterExpression: { status: "pending" },
    },
  );
}

export async function createSellerApplication(
  applicantId: ObjectId,
  input: CreateSellerApplicationInput,
) {
  const applicant = await users.findOne(
    { _id: applicantId },
    { projection: { role: 1, accountStatus: 1 } },
  );

  if (!applicant) {
    throw new HttpError(404, "Applicant account not found");
  }

  if (applicant.role !== "buyer") {
    throw new HttpError(403, "Only Buyers can submit a seller application");
  }

  if (applicant.accountStatus !== "active") {
    throw new HttpError(403, "Your account must be active to apply");
  }

  const pendingApplication = await sellerApplications.findOne(
    { applicantId, status: "pending" },
    { projection: { _id: 1 } },
  );

  if (pendingApplication) {
    throw new HttpError(409, "You already have a pending seller application");
  }

  const now = new Date();
  const document: SellerApplicationDocument = {
    _id: new ObjectId(),
    applicantId,
    storeName: input.storeName,
    storeDescription: input.storeDescription,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    status: "pending",
    submittedAt: now,
    reviewedBy: null,
    reviewedAt: null,
    decisionReason: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await sellerApplications.insertOne(document);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, "You already have a pending seller application");
    }
    throw error;
  }

  return serializeSellerApplication(document);
}

export async function listApplicantApplications(applicantId: ObjectId) {
  const documents = await sellerApplications
    .find({ applicantId })
    .sort({ submittedAt: -1, _id: -1 })
    .limit(20)
    .toArray();

  return documents.map(serializeSellerApplication);
}

export async function listAdminSellerApplications({
  page,
  search,
  status,
}: AdminSellerApplicationListQuery) {
  const query: Filter<SellerApplicationDocument> = {};

  if (status) {
    query.status = status;
  }

  if (search) {
    const escaped = escapeRegex(search);
    const matchingUsers = await users
      .find(
        {
          $or: [
            { name: { $regex: escaped, $options: "i" } },
            { email: { $regex: escaped, $options: "i" } },
          ],
        },
        { projection: { _id: 1 } },
      )
      .toArray();

    query.$or = [
      { storeName: { $regex: escaped, $options: "i" } },
      { contactEmail: { $regex: escaped, $options: "i" } },
      ...(matchingUsers.length > 0
        ? [{ applicantId: { $in: matchingUsers.map((user) => user._id) } }]
        : []),
    ];
  }

  const [total, documents] = await Promise.all([
    sellerApplications.countDocuments(query),
    sellerApplications
      .find(query)
      .sort({ submittedAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
  ]);

  const userIds = documents.flatMap((document) =>
    document.reviewedBy
      ? [document.applicantId, document.reviewedBy]
      : [document.applicantId],
  );
  const userSummaries = await findUserSummaries(userIds);

  return {
    applications: documents.map((document) =>
      serializeAdminSellerApplication(document, userSummaries),
    ),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getAdminSellerApplication(
  applicationId: ObjectId,
  session?: ClientSession,
) {
  const document = await sellerApplications.findOne(
    { _id: applicationId },
    session ? { session } : undefined,
  );

  if (!document) {
    throw new HttpError(404, "Seller application not found");
  }

  const userSummaries = await findUserSummaries(
    document.reviewedBy
      ? [document.applicantId, document.reviewedBy]
      : [document.applicantId],
    session,
  );

  return serializeAdminSellerApplication(document, userSummaries);
}

export async function approveSellerApplication(
  applicationId: ObjectId,
  adminId: ObjectId,
  decisionNote: string | null,
) {
  const session = mongoClient.startSession();

  try {
    await session.withTransaction(async () => {
      const application = await sellerApplications.findOne(
        { _id: applicationId },
        { session },
      );

      if (!application) {
        throw new HttpError(404, "Seller application not found");
      }

      if (application.status !== "pending") {
        throw new HttpError(
          409,
          "This seller application has already been reviewed",
        );
      }

      const applicant = await users.findOne(
        { _id: application.applicantId },
        { session, projection: { role: 1, accountStatus: 1 } },
      );

      if (!applicant) {
        throw new HttpError(404, "Applicant account not found");
      }

      if (applicant.role !== "buyer" || applicant.accountStatus !== "active") {
        throw new HttpError(
          409,
          "Applicant is no longer an active Buyer and cannot be approved",
        );
      }

      const now = new Date();
      const applicationUpdate = await sellerApplications.updateOne(
        { _id: applicationId, status: "pending" },
        {
          $set: {
            status: "approved",
            reviewedBy: adminId,
            reviewedAt: now,
            decisionReason: decisionNote,
            updatedAt: now,
          },
        },
        { session },
      );

      if (applicationUpdate.modifiedCount !== 1) {
        throw new HttpError(
          409,
          "This seller application has already been reviewed",
        );
      }

      const userUpdate = await users.updateOne(
        { _id: application.applicantId, role: "buyer", accountStatus: "active" },
        {
          $set: {
            role: "seller",
            sellerStatus: "active",
            sellerProfile: {
              storeName: application.storeName,
              storeDescription: application.storeDescription,
              contactEmail: application.contactEmail,
              contactPhone: application.contactPhone,
            },
            updatedAt: now,
          },
        },
        { session },
      );

      if (userUpdate.modifiedCount !== 1) {
        throw new HttpError(
          409,
          "Applicant is no longer an active Buyer and cannot be approved",
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return getAdminSellerApplication(applicationId);
}

export async function rejectSellerApplication(
  applicationId: ObjectId,
  adminId: ObjectId,
  reason: string,
) {
  const existing = await sellerApplications.findOne(
    { _id: applicationId },
    { projection: { status: 1 } },
  );

  if (!existing) {
    throw new HttpError(404, "Seller application not found");
  }

  if (existing.status !== "pending") {
    throw new HttpError(409, "This seller application has already been reviewed");
  }

  const now = new Date();
  const updated = await sellerApplications.findOneAndUpdate(
    { _id: applicationId, status: "pending" },
    {
      $set: {
        status: "rejected",
        reviewedBy: adminId,
        reviewedAt: now,
        decisionReason: reason,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    throw new HttpError(409, "This seller application has already been reviewed");
  }

  return getAdminSellerApplication(applicationId);
}

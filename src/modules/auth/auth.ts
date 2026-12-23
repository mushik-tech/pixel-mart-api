import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";

import { db, mongoClient } from "../../config/db.ts";
import config from "../../config/env.ts";
import {
  findUserDocumentById,
  toAuthUser,
} from "./user.repository.ts";
import { validateSignUpPayload } from "./validators/auth.validator.ts";

const socialProviders = config.GOOGLE_AUTH_ENABLED
  ? {
      google: {
        clientId: config.GOOGLE_CLIENT_ID,
        clientSecret: config.GOOGLE_CLIENT_SECRET,
      },
    }
  : {};

export const auth = betterAuth({
  appName: "PixelMart",
  secret: config.BETTER_AUTH_SECRET,
  baseURL: config.BETTER_AUTH_URL,
  basePath: "/api/auth",
  trustedOrigins: [config.CLIENT_URL],
  database: mongodbAdapter(db, { client: mongoClient }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    requireEmailVerification: false,
    // Registration must only create the account. A session is created later
    // when the user logs in.
    autoSignIn: false,
  },
  socialProviders,
  user: {
    modelName: "users",
    additionalFields: {
      // `input: false` keeps both fields out of client input; the database
      // hook below always enforces the public defaults.
      role: {
        type: "string",
        required: false,
        defaultValue: "buyer",
        input: false,
      },
      accountStatus: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
    },
  },
  session: {
    modelName: "sessions",
  },
  account: {
    modelName: "accounts",
  },
  verification: {
    modelName: "verifications",
  },
  advanced: {
    database: {
      // Let the MongoDB adapter generate ObjectId values for `_id`.
      generateId: false,
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const image =
            typeof user.image === "string" && user.image.trim() !== ""
              ? user.image.trim()
              : null;

          return {
            data: {
              ...user,
              name: user.name.trim(),
              email: user.email.trim().toLowerCase(),
              image,
              // Public registration can never choose a role or bypass checks.
              role: "buyer",
              accountStatus: "active",
            },
          };
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await findUserDocumentById(session.userId);

          if (!user) {
            throw new APIError("UNAUTHORIZED", {
              message: "Account not found.",
            });
          }

          const accountStatus = toAuthUser(user).accountStatus;

          if (accountStatus !== "active") {
            throw new APIError("FORBIDDEN", {
              message:
                "Your account has been blocked. Please contact PixelMart support.",
            });
          }
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (context.path !== "/sign-up/email") {
        return;
      }

      const result = validateSignUpPayload(context.body);

      if (!result.success) {
        throw new APIError("BAD_REQUEST", { message: result.message });
      }

      // `autoSignIn: false` makes Better Auth answer duplicate sign-ups with a
      // synthetic success response. Reject them explicitly instead so the UI
      // can show a clear "email already exists" error.
      const existingUser = await db
        .collection("users")
        .findOne(
          { email: result.data.email.toLowerCase() },
          { collation: { locale: "en", strength: 2 }, projection: { _id: 1 } },
        );

      if (existingUser) {
        throw new APIError("UNPROCESSABLE_ENTITY", {
          message:
            "An account with this email already exists. Try logging in instead.",
          code: "USER_ALREADY_EXISTS",
        });
      }
    }),
  },
  plugins: [
    jwt({
      jwt: {
        issuer: config.BETTER_AUTH_URL,
        audience: config.CLIENT_URL,
        expirationTime: "7d",
        definePayload: ({ user }) => ({
          name: user.name,
          email: user.email,
          role: user.role,
          accountStatus: user.accountStatus,
        }),
      },
    }),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;

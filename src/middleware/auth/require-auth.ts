import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";

import config from "../../config/env.ts";
import { auth } from "../../modules/auth/auth.ts";
import type { UserRole } from "../../modules/auth/types.ts";
import { findAuthUserById } from "../../modules/auth/user.repository.ts";
import { HttpError } from "../../shared/errors/http-error.ts";

const remoteJwks = createRemoteJWKSet(
  new URL("/api/auth/jwks", config.BETTER_AUTH_URL),
);

async function resolveUserId(request: Request): Promise<string | null> {
  const authorization = request.headers.authorization;

  // Bearer JWTs issued by Better Auth are verified against its JWKS endpoint.
  if (authorization) {
    const [scheme, token] = authorization.split(" ");

    if (scheme?.toLowerCase() !== "bearer" || !token) {
      throw new HttpError(401, "Invalid authorization header");
    }

    try {
      const { payload } = await jwtVerify(token, remoteJwks, {
        issuer: config.BETTER_AUTH_URL,
        audience: config.CLIENT_URL,
      });

      if (typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new Error("Token subject is missing");
      }

      return payload.sub;
    } catch {
      throw new HttpError(401, "Invalid or expired token");
    }
  }

  // Otherwise authenticate with the Better Auth session cookie.
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });

  return session?.user.id ?? null;
}

/**
 * Resolves the caller from either a Better Auth JWT or session cookie, then
 * reloads the user from MongoDB so role and account status are authoritative.
 */
export async function verifyToken(
  request: Request,
  _response: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = await resolveUserId(request);

    if (!userId) {
      next(new HttpError(401, "Authentication required"));
      return;
    }

    const user = await findAuthUserById(userId);

    if (!user) {
      next(new HttpError(401, "Account no longer exists"));
      return;
    }

    if (user.accountStatus !== "active") {
      next(new HttpError(403, "Your account has been blocked"));
      return;
    }

    request.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function authorizeRoles(...roles: UserRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) {
      next(new HttpError(401, "Authentication required"));
      return;
    }

    if (!roles.includes(request.user.role)) {
      next(
        new HttpError(403, "You do not have permission to access this resource"),
      );
      return;
    }

    next();
  };
}

export const verifyBuyer: RequestHandler[] = [
  verifyToken,
  authorizeRoles("buyer"),
];

export const verifySeller: RequestHandler[] = [
  verifyToken,
  authorizeRoles("seller"),
];

export const verifyAdmin: RequestHandler[] = [
  verifyToken,
  authorizeRoles("admin"),
];

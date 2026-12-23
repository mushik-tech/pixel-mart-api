import type { AuthUser } from "../../modules/auth/types.ts";

declare global {
  namespace Express {
    interface Request {
      /** Set by the auth middleware after verifying the JWT or session cookie. */
      user?: AuthUser;
    }
  }
}

export {};

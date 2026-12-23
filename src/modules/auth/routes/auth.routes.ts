import { Router } from "express";

import config from "../../../config/env.ts";
import { verifyToken } from "../../../middleware/auth/require-auth.ts";

export const authRouter: Router = Router();

authRouter.get("/providers", (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      google: config.GOOGLE_AUTH_ENABLED,
    },
  });
});

authRouter.get("/me", verifyToken, (request, response) => {
  response.status(200).json({
    success: true,
    data: {
      user: request.user,
    },
  });
});

import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import { getCheckoutSummary } from "../controllers/checkout.controller.ts";

export const checkoutRouter: Router = Router();

checkoutRouter.use(verifyToken, authorizeRoles("buyer", "seller"));
checkoutRouter.get("/summary", getCheckoutSummary);

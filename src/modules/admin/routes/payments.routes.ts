import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  getAdminPayment,
  listAdminPayments,
} from "../controllers/admin-payments.controller.ts";

export const adminPaymentsRouter: Router = Router();

adminPaymentsRouter.use(verifyToken, authorizeRoles("admin"));
adminPaymentsRouter.get("/", listAdminPayments);
adminPaymentsRouter.get("/:id", getAdminPayment);

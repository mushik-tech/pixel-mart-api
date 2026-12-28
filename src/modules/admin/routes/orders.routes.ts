import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  getAdminOrder,
  listAdminOrders,
} from "../controllers/admin-orders.controller.ts";

export const adminOrdersRouter: Router = Router();

adminOrdersRouter.use(verifyToken, authorizeRoles("admin"));
adminOrdersRouter.get("/", listAdminOrders);
adminOrdersRouter.get("/:orderNumber", getAdminOrder);

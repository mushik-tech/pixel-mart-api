import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  getAdminUser,
  listAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "../controllers/admin-users.controller.ts";

export const adminUsersRouter: Router = Router();

adminUsersRouter.use(verifyToken, authorizeRoles("admin"));

adminUsersRouter.get("/", listAdminUsers);
adminUsersRouter.get("/:id", getAdminUser);
adminUsersRouter.patch("/:id/role", updateAdminUserRole);
adminUsersRouter.patch("/:id/status", updateAdminUserStatus);

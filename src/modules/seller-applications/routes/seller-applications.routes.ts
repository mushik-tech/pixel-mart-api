import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  approveSellerApplication,
  getAdminSellerApplication,
  getMySellerApplication,
  listAdminSellerApplications,
  rejectSellerApplication,
  submitSellerApplication,
} from "../controllers/seller-applications.controller.ts";

export const sellerApplicationsRouter: Router = Router();

sellerApplicationsRouter.use(verifyToken);
sellerApplicationsRouter.get(
  "/me",
  authorizeRoles("buyer", "seller"),
  getMySellerApplication,
);
sellerApplicationsRouter.post(
  "/",
  authorizeRoles("buyer"),
  submitSellerApplication,
);

export const adminSellerApplicationsRouter: Router = Router();

adminSellerApplicationsRouter.use(verifyToken, authorizeRoles("admin"));
adminSellerApplicationsRouter.get("/", listAdminSellerApplications);
adminSellerApplicationsRouter.get("/:id", getAdminSellerApplication);
adminSellerApplicationsRouter.patch("/:id/approve", approveSellerApplication);
adminSellerApplicationsRouter.patch("/:id/reject", rejectSellerApplication);

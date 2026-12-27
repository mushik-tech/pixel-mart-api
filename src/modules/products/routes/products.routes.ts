import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  approveProduct,
  archiveAdminProduct,
  archiveProduct,
  createProduct,
  deleteAdminProduct,
  getAdminProduct,
  getMyProduct,
  listAdminProducts,
  listMyProducts,
  rejectProduct,
  updateProduct,
} from "../controllers/products.controller.ts";
import { handleProductUpload } from "../services/product-upload.service.ts";

export const productsRouter: Router = Router();

productsRouter.get(
  "/mine",
  verifyToken,
  authorizeRoles("seller"),
  listMyProducts,
);

productsRouter.get(
  "/mine/:id",
  verifyToken,
  authorizeRoles("seller"),
  getMyProduct,
);

productsRouter.post(
  "/",
  verifyToken,
  authorizeRoles("seller"),
  handleProductUpload,
  createProduct,
);

productsRouter.patch(
  "/:id",
  verifyToken,
  authorizeRoles("seller"),
  handleProductUpload,
  updateProduct,
);

productsRouter.put(
  "/:id",
  verifyToken,
  authorizeRoles("seller"),
  handleProductUpload,
  updateProduct,
);

productsRouter.delete(
  "/:id",
  verifyToken,
  authorizeRoles("seller"),
  archiveProduct,
);

export const adminProductsRouter: Router = Router();

adminProductsRouter.use(verifyToken, authorizeRoles("admin"));

adminProductsRouter.get("/", listAdminProducts);
adminProductsRouter.get("/:id", getAdminProduct);
adminProductsRouter.patch("/:id/approve", approveProduct);
adminProductsRouter.patch("/:id/reject", rejectProduct);
adminProductsRouter.patch("/:id/archive", archiveAdminProduct);
adminProductsRouter.delete("/:id", deleteAdminProduct);

import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  approveProduct,
  createProduct,
} from "../controllers/products.controller.ts";
import { handleProductUpload } from "../services/product-upload.service.ts";

export const productsRouter: Router = Router();

productsRouter.post(
  "/",
  verifyToken,
  authorizeRoles("seller"),
  handleProductUpload,
  createProduct,
);

export const adminProductsRouter: Router = Router();

adminProductsRouter.use(verifyToken, authorizeRoles("admin"));

adminProductsRouter.patch("/:id/approve", approveProduct);

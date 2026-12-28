import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  getEarnings,
  listSales,
} from "../controllers/seller-finance.controller.ts";

export const sellerRouter: Router = Router();

sellerRouter.use(verifyToken, authorizeRoles("seller"));
sellerRouter.get("/sales", listSales);
sellerRouter.get("/earnings", getEarnings);

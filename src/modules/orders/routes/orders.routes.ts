import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import { listMyOrders } from "../controllers/orders.controller.ts";

export const ordersRouter: Router = Router();

ordersRouter.use(verifyToken, authorizeRoles("buyer", "seller"));
ordersRouter.get("/", listMyOrders);

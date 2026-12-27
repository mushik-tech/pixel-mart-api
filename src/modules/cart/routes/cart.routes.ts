import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  addMyCartItem,
  getMyCart,
  removeMyCartItem,
} from "../controllers/cart.controller.ts";

export const cartRouter: Router = Router();

// Approved sellers retain buyer capabilities, so both roles can use the cart.
cartRouter.use(verifyToken, authorizeRoles("buyer", "seller"));
cartRouter.get("/", getMyCart);
cartRouter.post("/items", addMyCartItem);
cartRouter.delete("/items/:productId", removeMyCartItem);

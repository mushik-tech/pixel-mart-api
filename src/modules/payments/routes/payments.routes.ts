import { Router } from "express";

import {
  authorizeRoles,
  verifyToken,
} from "../../../middleware/auth/require-auth.ts";
import {
  getOrderReceipt,
  handleCancelCallback,
  handleFailCallback,
  handleIpn,
  handleSuccessCallback,
  initiatePayment,
} from "../controllers/payments.controller.ts";

export const paymentsRouter: Router = Router();

// SSLCOMMERZ callbacks (unauthenticated; verified server-side by tran_id/val_id).
paymentsRouter.post("/success", handleSuccessCallback);
paymentsRouter.get("/success", handleSuccessCallback);
paymentsRouter.post("/fail", handleFailCallback);
paymentsRouter.get("/fail", handleFailCallback);
paymentsRouter.post("/cancel", handleCancelCallback);
paymentsRouter.get("/cancel", handleCancelCallback);
paymentsRouter.post("/ipn", handleIpn);
paymentsRouter.get("/ipn", handleIpn);

paymentsRouter.post(
  "/initiate",
  verifyToken,
  authorizeRoles("buyer", "seller"),
  initiatePayment,
);
paymentsRouter.get(
  "/orders/:orderNumber",
  verifyToken,
  authorizeRoles("buyer", "seller"),
  getOrderReceipt,
);

import type { NextFunction, Request, Response } from "express";

import * as adminPaymentsService from "../services/admin-payments.service.ts";
import {
  validateAdminPaymentListQuery,
  validatePaymentId,
} from "../validators/admin-payments.validator.ts";

export async function listAdminPayments(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const data = await adminPaymentsService.listAdminPayments(
      validateAdminPaymentListQuery(request.query),
    );

    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getAdminPayment(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const payment = await adminPaymentsService.getAdminPayment(
      validatePaymentId(request.params.id),
    );

    response.status(200).json({ success: true, data: { payment } });
  } catch (error) {
    next(error);
  }
}

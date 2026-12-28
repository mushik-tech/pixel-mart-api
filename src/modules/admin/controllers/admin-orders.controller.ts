import type { NextFunction, Request, Response } from "express";

import * as adminOrdersService from "../services/admin-orders.service.ts";
import {
  validateAdminOrderListQuery,
  validateOrderNumber,
} from "../validators/admin-orders.validator.ts";

export async function listAdminOrders(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const data = await adminOrdersService.listAdminOrders(
      validateAdminOrderListQuery(request.query),
    );

    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getAdminOrder(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const order = await adminOrdersService.getAdminOrder(
      validateOrderNumber(request.params.orderNumber),
    );

    response.status(200).json({ success: true, data: { order } });
  } catch (error) {
    next(error);
  }
}

import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as buyerOrdersService from "../services/buyer-orders.service.ts";

function getAuthenticatedUserId(request: Request): ObjectId {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return new ObjectId(request.user.id);
}

export async function listMyOrders(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const orders = await buyerOrdersService.listOrdersForBuyer(
      getAuthenticatedUserId(request),
    );

    response.status(200).json({ success: true, data: { orders } });
  } catch (error) {
    next(error);
  }
}

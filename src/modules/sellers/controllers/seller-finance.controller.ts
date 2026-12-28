import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as sellerFinanceService from "../services/seller-finance.service.ts";

function getAuthenticatedUserId(request: Request): ObjectId {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return new ObjectId(request.user.id);
}

export async function listSales(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const sales = await sellerFinanceService.listSellerSales(
      getAuthenticatedUserId(request),
    );

    response.status(200).json({ success: true, data: { sales } });
  } catch (error) {
    next(error);
  }
}

export async function getEarnings(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const earnings = await sellerFinanceService.getSellerEarnings(
      getAuthenticatedUserId(request),
    );

    response.status(200).json({ success: true, data: earnings });
  } catch (error) {
    next(error);
  }
}

import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as checkoutSummaryService from "../services/checkout-summary.service.ts";
import { validateCheckoutProductId } from "../validators/checkout.validator.ts";

function getAuthenticatedUserId(request: Request): ObjectId {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return new ObjectId(request.user.id);
}

export async function getCheckoutSummary(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const summary = await checkoutSummaryService.getCheckoutSummary(
      getAuthenticatedUserId(request),
      validateCheckoutProductId(request.query.productId),
    );

    response.status(200).json({ success: true, data: { summary } });
  } catch (error) {
    next(error);
  }
}

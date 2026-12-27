import type { NextFunction, Request, Response } from "express";

import { validateProductId } from "../../products/validators/products.validator.ts";
import * as discoveryService from "../services/discovery.service.ts";
import { validateDiscoveryQuery } from "../validators/discovery.validator.ts";

export async function listPublicProducts(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const query = validateDiscoveryQuery(
      (request.query ?? {}) as Record<string, unknown>,
    );
    const result = await discoveryService.listPublicProducts(query);

    response.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getPublicProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const product = await discoveryService.getPublicProduct(
      validateProductId(request.params.id),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

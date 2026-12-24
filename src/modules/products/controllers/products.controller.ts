import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as productsService from "../services/products.service.ts";
import { cleanupUploadedFiles } from "../services/product-storage.service.ts";
import {
  validateCreateProduct,
  validateProductId,
  type ProductUploadFiles,
} from "../validators/products.validator.ts";

export async function createProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const validated = validateCreateProduct(
      (request.body ?? {}) as Record<string, unknown>,
      request.files as ProductUploadFiles | undefined,
    );
    const product = await productsService.createProduct(
      new ObjectId(request.user.id),
      validated.input,
      validated.files,
    );

    response.status(201).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  } finally {
    await cleanupUploadedFiles(request.files);
  }
}

export async function approveProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const product = await productsService.approveProduct(
      validateProductId(request.params.id),
      new ObjectId(request.user.id),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as productsService from "../services/products.service.ts";
import { cleanupUploadedFiles } from "../services/product-storage.service.ts";
import {
  validateCreateProduct,
  validateProductId,
  validateRejectionReason,
  validateUpdateProduct,
  type ProductUploadFiles,
} from "../validators/products.validator.ts";

export async function listMyProducts(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const products = await productsService.listSellerProducts(
      new ObjectId(request.user.id),
    );

    response.status(200).json({
      success: true,
      data: { products, total: products.length },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const product = await productsService.getSellerProduct(
      new ObjectId(request.user.id),
      validateProductId(request.params.id),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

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

export async function updateProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const productId = validateProductId(request.params.id);
    const validated = validateUpdateProduct(
      (request.body ?? {}) as Record<string, unknown>,
      request.files as ProductUploadFiles | undefined,
    );
    const product = await productsService.updateSellerProduct(
      new ObjectId(request.user.id),
      productId,
      validated.input,
      validated.declaredFileSize,
      validated.files,
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  } finally {
    await cleanupUploadedFiles(request.files);
  }
}

export async function archiveProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const product = await productsService.archiveSellerProduct(
      new ObjectId(request.user.id),
      validateProductId(request.params.id),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

export async function listAdminProducts(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const products = await productsService.listAdminProducts();
    response.status(200).json({
      success: true,
      data: { products, total: products.length },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const product = await productsService.getAdminProduct(
      validateProductId(request.params.id),
    );
    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

export async function rejectProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const product = await productsService.rejectAdminProduct(
      validateProductId(request.params.id),
      new ObjectId(request.user.id),
      validateRejectionReason(request.body?.reason),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

export async function archiveAdminProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required");
    }

    const product = await productsService.archiveAdminProduct(
      validateProductId(request.params.id),
      new ObjectId(request.user.id),
    );

    response.status(200).json({ success: true, data: { product } });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminProduct(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const result = await productsService.deleteAdminProduct(
      validateProductId(request.params.id),
    );

    response.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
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

import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as cartService from "../services/cart.service.ts";
import {
  validateAddToCartInput,
  validateCartProductId,
} from "../validators/cart.validator.ts";

function getAuthenticatedUserId(request: Request): ObjectId {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return new ObjectId(request.user.id);
}

export async function getMyCart(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const cart = await cartService.getCartForUser(
      getAuthenticatedUserId(request),
    );
    response.status(200).json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
}

export async function addMyCartItem(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const { productId } = validateAddToCartInput(request.body);
    const cart = await cartService.addCartItem(
      getAuthenticatedUserId(request),
      productId,
    );
    response.status(200).json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
}

export async function removeMyCartItem(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const cart = await cartService.removeCartItem(
      getAuthenticatedUserId(request),
      validateCartProductId(request.params.productId),
    );
    response.status(200).json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
}

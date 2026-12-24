import type { NextFunction, Request, Response } from "express";

import * as categoriesService from "../services/categories.service.ts";

export async function listActiveCategories(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const categories = await categoriesService.listActiveCategories();
    response.status(200).json({ success: true, data: { categories } });
  } catch (error) {
    next(error);
  }
}

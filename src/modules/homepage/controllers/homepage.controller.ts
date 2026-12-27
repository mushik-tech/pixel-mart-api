import type { NextFunction, Request, Response } from "express";

import * as homepageService from "../services/homepage.service.ts";

export async function getHomepage(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const data = await homepageService.getHomepageData();
    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

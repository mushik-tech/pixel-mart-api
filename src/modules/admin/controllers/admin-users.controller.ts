import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import * as adminUsersService from "../services/admin-users.service.ts";
import {
  validateAccountStatusUpdate,
  validateListQuery,
  validateRole,
  validateUserId,
} from "../validators/admin-users.validator.ts";

export async function listAdminUsers(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const query = validateListQuery(request.query);
    const data = await adminUsersService.listAdminUsers(query);
    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getAdminUser(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const user = await adminUsersService.getAdminUser(
      validateUserId(request.params.id),
    );
    response.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminUserRole(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const user = await adminUsersService.updateAdminUserRole(
      validateUserId(request.params.id),
      validateRole(request.body?.role),
    );
    response.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminUserStatus(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const user = await adminUsersService.updateAdminUserStatus(
      validateUserId(request.params.id),
      validateAccountStatusUpdate(request.body?.accountStatus),
      new ObjectId(request.user!.id),
    );
    response.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

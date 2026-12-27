import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";

import { HttpError } from "../../../shared/errors/http-error.ts";
import * as sellerApplicationsService from "../services/seller-applications.service.ts";
import {
  validateCreateSellerApplicationInput,
  validateDecisionNote,
  validateRejectionReason,
  validateSellerApplicationId,
  validateSellerApplicationListQuery,
} from "../validators/seller-applications.validator.ts";

function getAuthenticatedUserId(request: Request): ObjectId {
  if (!request.user) {
    throw new HttpError(401, "Authentication required");
  }

  return new ObjectId(request.user.id);
}

export async function submitSellerApplication(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const input = validateCreateSellerApplicationInput(request.body ?? {});
    const application =
      await sellerApplicationsService.createSellerApplication(
        getAuthenticatedUserId(request),
        input,
      );

    response.status(201).json({ success: true, data: { application } });
  } catch (error) {
    next(error);
  }
}

export async function getMySellerApplication(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const applications =
      await sellerApplicationsService.listApplicantApplications(
        getAuthenticatedUserId(request),
      );

    response.status(200).json({
      success: true,
      data: {
        application: applications[0] ?? null,
        applications,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminSellerApplications(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const query = validateSellerApplicationListQuery(request.query);
    const data =
      await sellerApplicationsService.listAdminSellerApplications(query);

    response.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getAdminSellerApplication(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const application =
      await sellerApplicationsService.getAdminSellerApplication(
        validateSellerApplicationId(request.params.id),
      );

    response.status(200).json({ success: true, data: { application } });
  } catch (error) {
    next(error);
  }
}

export async function approveSellerApplication(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const application =
      await sellerApplicationsService.approveSellerApplication(
        validateSellerApplicationId(request.params.id),
        getAuthenticatedUserId(request),
        validateDecisionNote(request.body?.note),
      );

    response.status(200).json({ success: true, data: { application } });
  } catch (error) {
    next(error);
  }
}

export async function rejectSellerApplication(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const application =
      await sellerApplicationsService.rejectSellerApplication(
        validateSellerApplicationId(request.params.id),
        getAuthenticatedUserId(request),
        validateRejectionReason(request.body?.reason),
      );

    response.status(200).json({ success: true, data: { application } });
  } catch (error) {
    next(error);
  }
}

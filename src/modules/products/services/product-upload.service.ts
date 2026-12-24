import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer from "multer";

import { HttpError } from "../../../shared/errors/http-error.ts";
import {
  MAX_PREVIEW_IMAGES,
  MAX_PRODUCT_FILE_SIZE_BYTES,
} from "../models/product.model.ts";
import {
  PRODUCT_TEMP_DIR,
  cleanupUploadedFiles,
} from "./product-storage.service.ts";

const ALLOWED_FILE_FIELDS = new Set([
  "thumbnail",
  "previewImages",
  "productFile",
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => {
      mkdirSync(PRODUCT_TEMP_DIR, { recursive: true });
      callback(null, PRODUCT_TEMP_DIR);
    },
    filename: (_request, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      callback(null, `${randomUUID()}${extension || ".bin"}`);
    },
  }),
  limits: {
    fileSize: MAX_PRODUCT_FILE_SIZE_BYTES,
    files: 1 + MAX_PREVIEW_IMAGES + 1,
    fields: 20,
    fieldSize: 64 * 1024,
  },
  fileFilter: (_request, file, callback) => {
    if (!ALLOWED_FILE_FIELDS.has(file.fieldname)) {
      callback(new HttpError(400, "Unexpected file field"));
      return;
    }
    callback(null, true);
  },
});

const fieldsUpload = upload.fields([
  { name: "thumbnail", maxCount: 1 },
  { name: "previewImages", maxCount: MAX_PREVIEW_IMAGES },
  { name: "productFile", maxCount: 1 },
]);

/**
 * Parses multipart product submissions into temporary storage. Any temporary
 * files are removed on error; the controller cleans up after validation.
 */
export const handleProductUpload: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  fieldsUpload(request, response, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    void cleanupUploadedFiles(request.files).finally(() => {
      if (error instanceof HttpError) {
        next(error);
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(
            new HttpError(
              400,
              "Digital product file must be 100 MB or smaller",
            ),
          );
        } else if (error.code === "LIMIT_FILE_COUNT") {
          next(new HttpError(400, "Too many files were uploaded"));
        } else if (error.code === "LIMIT_UNEXPECTED_FILE") {
          next(new HttpError(400, "Unexpected or too many files for a field"));
        } else {
          next(new HttpError(400, "Invalid file upload"));
        }
        return;
      }

      next(error);
    });
  });
};

import { Router } from "express";

import {
  getPublicProduct,
  listPublicProducts,
} from "../controllers/discovery.controller.ts";

export const discoveryRouter: Router = Router();

discoveryRouter.get("/", listPublicProducts);
discoveryRouter.get("/:id", getPublicProduct);

import { Router } from "express";

import { listActiveCategories } from "../controllers/categories.controller.ts";

export const categoriesRouter: Router = Router();

categoriesRouter.get("/", listActiveCategories);

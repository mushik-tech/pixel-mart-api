import { Router } from "express";

import { getHomepage } from "../controllers/homepage.controller.ts";

export const homepageRouter: Router = Router();

homepageRouter.get("/", getHomepage);

import { Router } from "express";

import { adminUsersRouter } from "../../modules/admin/routes/users.routes.ts";
import { categoriesRouter } from "../../modules/products/routes/categories.routes.ts";
import {
  adminProductsRouter,
  productsRouter,
} from "../../modules/products/routes/products.routes.ts";

export const apiRouter: Router = Router();

apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin/products", adminProductsRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);

apiRouter.get("/health", (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
    },
  });
});

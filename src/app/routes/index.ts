import { Router } from "express";

import { adminUsersRouter } from "../../modules/admin/routes/users.routes.ts";
import { discoveryRouter } from "../../modules/discovery/routes/discovery.routes.ts";
import { categoriesRouter } from "../../modules/products/routes/categories.routes.ts";
import {
  adminProductsRouter,
  productsRouter,
} from "../../modules/products/routes/products.routes.ts";
import {
  adminSellerApplicationsRouter,
  sellerApplicationsRouter,
} from "../../modules/seller-applications/routes/seller-applications.routes.ts";

export const apiRouter: Router = Router();

apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin/products", adminProductsRouter);
apiRouter.use("/admin/seller-applications", adminSellerApplicationsRouter);
apiRouter.use("/seller-applications", sellerApplicationsRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/products", productsRouter);
// Public catalog routes (GET / and GET /:id). Registered after the seller
// products router so `/api/products/mine` keeps taking precedence.
apiRouter.use("/products", discoveryRouter);

apiRouter.get("/health", (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
    },
  });
});

import { Router } from "express";

import { adminOrdersRouter } from "../../modules/admin/routes/orders.routes.ts";
import { adminPaymentsRouter } from "../../modules/admin/routes/payments.routes.ts";
import { adminUsersRouter } from "../../modules/admin/routes/users.routes.ts";
import { cartRouter } from "../../modules/cart/routes/cart.routes.ts";
import { discoveryRouter } from "../../modules/discovery/routes/discovery.routes.ts";
import { checkoutRouter } from "../../modules/orders/routes/checkout.routes.ts";
import { ordersRouter } from "../../modules/orders/routes/orders.routes.ts";
import { categoriesRouter } from "../../modules/products/routes/categories.routes.ts";
import {
  adminProductsRouter,
  productsRouter,
} from "../../modules/products/routes/products.routes.ts";
import { homepageRouter } from "../../modules/homepage/routes/homepage.routes.ts";
import {
  adminSellerApplicationsRouter,
  sellerApplicationsRouter,
} from "../../modules/seller-applications/routes/seller-applications.routes.ts";
import { sellerRouter } from "../../modules/sellers/routes/seller.routes.ts";
import { paymentsRouter } from "../../modules/payments/routes/payments.routes.ts";

export const apiRouter: Router = Router();

apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin/orders", adminOrdersRouter);
apiRouter.use("/admin/payments", adminPaymentsRouter);
apiRouter.use("/admin/products", adminProductsRouter);
apiRouter.use("/admin/seller-applications", adminSellerApplicationsRouter);
apiRouter.use("/seller-applications", sellerApplicationsRouter);
apiRouter.use("/seller", sellerRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/checkout", checkoutRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/home", homepageRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/products", discoveryRouter);
apiRouter.use("/payments", paymentsRouter)

apiRouter.get("/health", (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
    },
  });
});

import app from "./app.ts";
import { connectToMongoDB, disconnectFromMongoDB } from "./config/db.ts";
import config from "./config/env.ts";
import { ensureCartIndexes } from "./modules/cart/services/cart.service.ts";
import { ensureDiscoveryIndexes } from "./modules/discovery/services/discovery.service.ts";
import { ensureOrderIndexes } from "./modules/orders/services/order.service.ts";
import { ensurePaymentIndexes } from "./modules/payments/services/payments.service.ts";
import { ensureStorageDirectories } from "./modules/products/services/product-storage.service.ts";
import { ensureSellerApplicationIndexes } from "./modules/seller-applications/services/seller-applications.service.ts";

const startServer = async () => {
  try {
    await connectToMongoDB();
    await ensureCartIndexes();
    await ensureDiscoveryIndexes();
    await ensureOrderIndexes();
    await ensurePaymentIndexes();
    await ensureSellerApplicationIndexes();
    await ensureStorageDirectories();

    const server = app.listen(config.PORT, () => {
      console.log(`PixelMart API is running on ${config.BETTER_AUTH_URL}`);
    });

    const shutdown = (signal: NodeJS.Signals) => {
      console.log(`${signal} received. Closing server...`);
      server.close(() => {
        void disconnectFromMongoDB()
          .catch(() => undefined)
          .finally(() => process.exit(0));
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error(
      `Failed to start PixelMart API: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
    process.exit(1);
  }
};

void startServer();

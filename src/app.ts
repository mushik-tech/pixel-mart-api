import cors from "cors";
import express, { type Express } from "express";
import { toNodeHandler } from "better-auth/node";

import { apiRouter } from "./app/routes/index.ts";
import config from "./config/env.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { notFoundHandler } from "./middleware/not-found.ts";
import { auth } from "./modules/auth/auth.ts";
import { authRouter } from "./modules/auth/routes/auth.routes.ts";
import { PUBLIC_UPLOADS_DIR } from "./modules/products/services/product-storage.service.ts";

const app: Express = express();

app.disable("x-powered-by");

app.use(
  cors({
    // Only the configured client origin receives CORS headers. Credentials are
    // enabled so the Better Auth session cookie works across ports/domains.
    origin: [config.CLIENT_URL],
    credentials: true,
  }),
);

// Public product images only. Private product files live outside this folder.
app.use(
  "/uploads",
  express.static(PUBLIC_UPLOADS_DIR, { dotfiles: "deny", index: false }),
);

// Custom auth helpers (providers, current session) are registered before the
// Better Auth catch-all so they take precedence.
app.use("/api/auth", authRouter);

// Better Auth owns the remaining /api/auth/* endpoints. Register the handler
// before express.json() so Better Auth can read the raw request body.
app.all("/api/auth/{*path}", toNodeHandler(auth));

app.use(express.json({ limit: "1mb" }));

app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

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
    origin: [config.CLIENT_URL],
    credentials: true,
  }),
);

app.use(
  "/uploads",
  express.static(PUBLIC_UPLOADS_DIR, { dotfiles: "deny", index: false }),
);


app.use("/api/auth", authRouter);
app.all("/api/auth/{*path}", toNodeHandler(auth));


app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;

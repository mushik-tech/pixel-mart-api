import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const required = (name: string): string => {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
};

const optional = (name: string): string => process.env[name]?.trim() ?? "";

const parseOrigin = (name: string, value: string): string => {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    return parsed.origin;
  } catch {
    throw new Error(`${name} must be a valid http(s) URL`);
  }
};

const port = Number(process.env.PORT) || 5000;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be between 1 and 65535");
}

const googleClientId = optional("GOOGLE_CLIENT_ID");
const googleClientSecret = optional("GOOGLE_CLIENT_SECRET");

const config = Object.freeze({
  NODE_ENV: process.env.NODE_ENV?.trim() || "development",
  PORT: port,
  MONGODB_URI: required("MONGODB_URI"),
  DB_NAME: required("DB_NAME"),
  CLIENT_URL: parseOrigin("CLIENT_URL", required("CLIENT_URL")),
  BETTER_AUTH_URL: parseOrigin(
    "BETTER_AUTH_URL",
    process.env.BETTER_AUTH_URL?.trim() || `http://localhost:${port}`,
  ),
  BETTER_AUTH_SECRET: required("BETTER_AUTH_SECRET"),
  GOOGLE_CLIENT_ID: googleClientId,
  GOOGLE_CLIENT_SECRET: googleClientSecret,
  GOOGLE_AUTH_ENABLED: Boolean(googleClientId && googleClientSecret),
  SSLCOMMERZ_STORE_ID: required("SSLCOMMERZ_STORE_ID"),
  SSLCOMMERZ_STORE_PASS: required("SSLCOMMERZ_STORE_PASS"),
  SSLCOMMERZ_STORE_IS_LIVE:
    process.env.SSLCOMMERZ_STORE_IS_LIVE?.trim().toLowerCase() === "true",
});

export default config;

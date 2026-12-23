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

const port = Number(process.env.PORT) || 5000;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be between 1 and 65535");
}

const config = {
  PORT: port,
  MONGODB_URI: required("MONGODB_URI"),
  CLIENT_URL: required("CLIENT_URL"),
  DB_NAME: required("DB_NAME")
};

export default config;

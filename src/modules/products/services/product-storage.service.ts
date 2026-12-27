import { randomUUID } from "node:crypto";
import { mkdir, rename, unlink } from "node:fs/promises";
import path from "node:path";

export const STORAGE_ROOT = path.join(process.cwd(), "storage");
export const PRODUCT_TEMP_DIR = path.join(STORAGE_ROOT, "tmp");
export const PUBLIC_UPLOADS_DIR = path.join(STORAGE_ROOT, "public");
const PRIVATE_PRODUCT_DIR = path.join(STORAGE_ROOT, "private", "products");
const PUBLIC_PRODUCT_DIR = path.join(PUBLIC_UPLOADS_DIR, "products");

export function getFileExtension(filename: string): string {
  const index = filename.lastIndexOf(".");
  return index >= 0 ? filename.slice(index + 1).toLowerCase() : "";
}

export function getPrivateProductFilePath(storageKey: string): string | null {
  if (!storageKey.startsWith("products/")) return null;
  const filename = path.basename(storageKey);
  if (!filename || filename === "." || filename === "..") return null;
  return path.join(PRIVATE_PRODUCT_DIR, filename);
}

export function getPublicProductImagePath(url: string): string | null {
  if (!url.startsWith("/uploads/products/")) return null;
  const filename = path.basename(url);
  if (!filename || filename === "." || filename === "..") return null;
  return path.join(PUBLIC_PRODUCT_DIR, filename);
}

export async function ensureStorageDirectories() {
  await Promise.all([
    mkdir(PRODUCT_TEMP_DIR, { recursive: true }),
    mkdir(PRIVATE_PRODUCT_DIR, { recursive: true }),
    mkdir(PUBLIC_PRODUCT_DIR, { recursive: true }),
  ]);
}

async function moveFile(source: string, destination: string) {
  await mkdir(path.dirname(destination), { recursive: true });
  await rename(source, destination);
}

/**
 * Moves an uploaded product file into private storage. The returned key is
 * stored in MongoDB and is never exposed as a public URL.
 */
export async function storePrivateProductFile(file: Express.Multer.File) {
  const extension = getFileExtension(file.originalname) || "bin";
  const filename = `${randomUUID()}.${extension}`;
  const absolutePath = path.join(PRIVATE_PRODUCT_DIR, filename);

  await moveFile(file.path, absolutePath);

  return {
    storageKey: `products/${filename}`,
    absolutePath,
  };
}

export async function storePublicProductImage(file: Express.Multer.File) {
  const extension = getFileExtension(file.originalname) || "bin";
  const filename = `${randomUUID()}.${extension}`;
  const absolutePath = path.join(PUBLIC_PRODUCT_DIR, filename);

  await moveFile(file.path, absolutePath);

  return {
    url: `/uploads/products/${filename}`,
    absolutePath,
  };
}

export async function deleteStoredFiles(paths: string[]) {
  await Promise.all(
    paths.map((filePath) => unlink(filePath).catch(() => undefined)),
  );
}

export async function cleanupUploadedFiles(
  files: Express.Request["files"] | undefined,
) {
  if (!files) return;

  const fileEntries = Array.isArray(files)
    ? files
    : Object.values(files).flat();
  const paths = fileEntries
    .map((file) => file?.path)
    .filter((filePath): filePath is string => typeof filePath === "string");

  await deleteStoredFiles(paths);
}

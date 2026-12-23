/**
 * Plain TypeScript validation for auth payloads.
 *
 * The project deliberately avoids Zod (and every other validation library):
 * these dependency-free helpers check the raw request body before Better Auth
 * processes it.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Pragmatic email check: one "@" with non-empty local/domain parts, a dotted
// domain and no whitespace. Better Auth performs its own check afterwards.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SignUpPayload {
  name: string;
  email: string;
  password: string;
  image: string | null;
}

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; message: string };

/** Returns the first password-policy error, or null when the password is valid. */
export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length === 0) {
    return "Password is required.";
  }

  if (password.length < 6) {
    return "Password must be at least 6 characters.";
  }

  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter.";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter.";
  }

  return null;
}

/** Validates the email/password registration body sent to `/api/auth/sign-up/email`. */
export function validateSignUpPayload(
  body: unknown,
): ValidationResult<SignUpPayload> {
  if (!isRecord(body)) {
    return { success: false, message: "Invalid registration details." };
  }

  if (typeof body.name !== "string") {
    return { success: false, message: "Name is required." };
  }

  const name = body.name.trim();

  if (name.length < 2) {
    return { success: false, message: "Name must be at least 2 characters." };
  }

  if (name.length > 80) {
    return { success: false, message: "Name must be 80 characters or fewer." };
  }

  if (typeof body.email !== "string") {
    return { success: false, message: "Email is required." };
  }

  const email = body.email.trim();

  if (email.length === 0) {
    return { success: false, message: "Email is required." };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, message: "Enter a valid email address." };
  }

  const passwordError = validatePassword(body.password);

  if (passwordError) {
    return { success: false, message: passwordError };
  }

  let image: string | null = null;

  if (body.image !== undefined) {
    if (typeof body.image !== "string") {
      return {
        success: false,
        message: "Profile photo must be a valid http(s) image URL.",
      };
    }

    const trimmedImage = body.image.trim();

    if (trimmedImage !== "" && !isHttpUrl(trimmedImage)) {
      return {
        success: false,
        message: "Profile photo must be a valid http(s) image URL.",
      };
    }

    image = trimmedImage === "" ? null : trimmedImage;
  }

  return {
    success: true,
    data: {
      name,
      email,
      password: body.password as string,
      image,
    },
  };
}

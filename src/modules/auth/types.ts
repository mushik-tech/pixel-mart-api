export type UserRole = "buyer" | "seller" | "admin";
export type AccountStatus = "active" | "blocked" | "deleted";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerified: boolean;
}

export function normalizeRole(value: unknown): UserRole {
  return value === "seller" || value === "admin" ? value : "buyer";
}

export function normalizeAccountStatus(value: unknown): AccountStatus {
  return value === "blocked" || value === "deleted" ? value : "active";
}

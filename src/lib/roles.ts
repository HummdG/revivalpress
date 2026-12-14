import type { UserRole } from "./db/schema";

/**
 * Role privilege ordering. Higher rank includes everything below it.
 *
 * Deliberately a plain module with no server-only import, so both server
 * components and client components can label roles consistently.
 */
export const ROLE_RANK: Record<UserRole, number> = {
  user: 0,
  editor: 1,
  admin: 2,
};

export const ROLE_ORDER: UserRole[] = ["user", "editor", "admin"];

export const ROLE_LABEL: Record<UserRole, string> = {
  user: "Reader",
  editor: "Editor",
  admin: "Admin",
};

export const ROLE_DESCRIPTION: Record<UserRole, string> = {
  user: "Pays to read, by subscription or single purchase.",
  editor: "Reads every article and PDF without paying. Cannot edit content.",
  admin: "Full editorial access plus the admin dashboard.",
};

export function hasAtLeast(role: UserRole, required: UserRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

/**
 * Staff read everything without paying — the equivalent of the old site's
 * separate "Editor Login" and its parallel `ed-journal-access-*` pages.
 */
export function isStaffRole(role: UserRole | undefined | null): boolean {
  return role === "editor" || role === "admin";
}

export function isRole(value: unknown): value is UserRole {
  return value === "user" || value === "editor" || value === "admin";
}

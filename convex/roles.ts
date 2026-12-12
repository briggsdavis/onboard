import { getAuthUserId } from "@convex-dev/auth/server"
import type { QueryCtx } from "./_generated/server"

export const MASTER_EMAIL = "info@socialsatisfaction.agency"

export type Role = "master" | "super_admin" | "admin"

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

/** The role an email is approved for, or null if it isn't approved. */
export async function roleForEmail(ctx: QueryCtx, email: string): Promise<Role | null> {
  const normalized = normalizeEmail(email)
  if (normalized === MASTER_EMAIL) return "master"
  const row = await ctx.db
    .query("adminAccess")
    .withIndex("by_email", (q) => q.eq("email", normalized))
    .unique()
  return row?.role ?? null
}

/** The signed-in caller, with their current role (null if access was removed). */
export async function getViewer(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx)
  if (userId === null) return null
  const user = await ctx.db.get(userId)
  if (!user) return null
  return { email: user.email, role: await roleForEmail(ctx, user.email) }
}

export async function requireRole(ctx: QueryCtx, allowed: Role[]) {
  const viewer = await getViewer(ctx)
  if (!viewer || !viewer.role || !allowed.includes(viewer.role)) {
    throw new Error("Not authorized")
  }
  return viewer as { email: string; role: Role }
}

export const ANY_ADMIN: Role[] = ["master", "super_admin", "admin"]
export const ACCESS_MANAGERS: Role[] = ["master", "super_admin"]

import { v } from "convex/values"
import { internalMutation, mutation, query } from "./_generated/server"
import { ACCESS_MANAGERS, MASTER_EMAIL, getViewer, normalizeEmail, requireRole } from "./roles"
import { accessRole } from "./schema"

export const viewer = query({
  args: {},
  handler: async (ctx) => await getViewer(ctx),
})

/** Master sees every approved email; a super admin sees only the ones they added. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireRole(ctx, ACCESS_MANAGERS)
    const rows =
      me.role === "master"
        ? await ctx.db.query("adminAccess").order("desc").collect()
        : await ctx.db
            .query("adminAccess")
            .withIndex("by_addedBy", (q) => q.eq("addedBy", me.email))
            .order("desc")
            .collect()
    return await Promise.all(
      rows.map(async (row) => {
        const account = await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", row.email))
          .unique()
        return {
          ...row,
          hasAccount: account !== null,
          canRemove: me.role === "master" || (row.addedBy === me.email && row.role === "admin"),
        }
      }),
    )
  },
})

export const grant = mutation({
  args: { email: v.string(), role: accessRole },
  handler: async (ctx, args) => {
    const me = await requireRole(ctx, ACCESS_MANAGERS)
    const email = normalizeEmail(args.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email")
    if (email === MASTER_EMAIL) throw new Error("That is the master admin")
    const existing = await ctx.db
      .query("adminAccess")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique()
    if (existing) throw new Error("That email already has access")
    await ctx.db.insert("adminAccess", { email, role: args.role, addedBy: me.email })
  },
})

export const revoke = mutation({
  args: { id: v.id("adminAccess") },
  handler: async (ctx, args) => {
    const me = await requireRole(ctx, ACCESS_MANAGERS)
    const row = await ctx.db.get(args.id)
    if (!row) return
    const allowed = me.role === "master" || (row.addedBy === me.email && row.role === "admin")
    if (!allowed) throw new Error("You can't remove this person")
    await ctx.db.delete(args.id)
  },
})

/**
 * Approve an email from the Convex CLI or dashboard, recorded as added by the
 * master admin. Not callable from the browser.
 *   npx convex run access:grantAsMaster '{"email":"a@b.com","role":"admin"}'
 */
export const grantAsMaster = internalMutation({
  args: { email: v.string(), role: accessRole },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email)
    if (email === MASTER_EMAIL) return "master"
    const existing = await ctx.db
      .query("adminAccess")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique()
    if (existing) return "already approved"
    await ctx.db.insert("adminAccess", { email, role: args.role, addedBy: MASTER_EMAIL })
    return "added"
  },
})

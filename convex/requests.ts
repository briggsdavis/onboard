import { v } from "convex/values"
import { internal } from "./_generated/api"
import type { Doc } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { ANY_ADMIN, requireRole, type Role } from "./roles"

const MASTER: Role[] = ["master"]
const DEVELOPERS: Role[] = ["super_admin", "admin"]
const image = v.object({ storageId: v.id("_storage"), name: v.string() })
const fields = {
  sites: v.array(v.string()),
  description: v.string(),
  location: v.string(),
  images: v.array(image),
}

async function withUrls(ctx: QueryCtx, request: Doc<"changeRequests">) {
  return {
    ...request,
    images: await Promise.all(
      request.images.map(async (img) => ({ ...img, url: await ctx.storage.getUrl(img.storageId) })),
    ),
  }
}

function validate(args: { sites: string[]; description: string; location: string }) {
  if (args.sites.length === 0) throw new Error("Pick at least one website")
  if (!args.description.trim()) throw new Error("Describe the change")
  if (!args.location.trim()) throw new Error("Say where the change goes")
}

export const list = query({
  args: { done: v.boolean() },
  handler: async (ctx, args) => {
    await requireRole(ctx, ANY_ADMIN)
    const rows = await ctx.db
      .query("changeRequests")
      .withIndex("by_done", (q) => q.eq("done", args.done))
      .order("desc")
      .collect()
    return await Promise.all(rows.map((row) => withUrls(ctx, row)))
  },
})

export const create = mutation({
  args: fields,
  handler: async (ctx, args) => {
    const me = await requireRole(ctx, MASTER)
    validate(args)
    await ctx.db.insert("changeRequests", {
      ...args,
      description: args.description.trim(),
      location: args.location.trim(),
      progress: 0,
      done: false,
      flagged: false,
      createdBy: me.email,
    })
    // Email the developers. A no-op until Resend is configured; it runs
    // after this mutation commits, so it can never block saving.
    await ctx.scheduler.runAfter(0, internal.emails.sendNewRequestEmail, {
      sites: args.sites,
      description: args.description.trim(),
      location: args.location.trim(),
      imageCount: args.images.length,
    })
  },
})

export const update = mutation({
  args: { id: v.id("changeRequests"), ...fields },
  handler: async (ctx, { id, ...args }) => {
    await requireRole(ctx, MASTER)
    validate(args)
    const existing = await ctx.db.get(id)
    if (!existing) throw new Error("Request not found")
    const kept = new Set(args.images.map((img) => img.storageId))
    await Promise.all(
      existing.images
        .filter((img) => !kept.has(img.storageId))
        .map((img) => ctx.storage.delete(img.storageId)),
    )
    await ctx.db.patch(id, {
      ...args,
      description: args.description.trim(),
      location: args.location.trim(),
    })
  },
})

export const remove = mutation({
  args: { id: v.id("changeRequests") },
  handler: async (ctx, args) => {
    await requireRole(ctx, MASTER)
    const existing = await ctx.db.get(args.id)
    if (!existing) return
    await Promise.all(existing.images.map((img) => ctx.storage.delete(img.storageId)))
    await ctx.db.delete(args.id)
  },
})

export const setProgress = mutation({
  args: { id: v.id("changeRequests"), progress: v.number() },
  handler: async (ctx, args) => {
    await requireRole(ctx, DEVELOPERS)
    const progress = Math.round(Math.min(100, Math.max(0, args.progress)))
    const done = progress === 100
    const existing = await ctx.db.get(args.id)
    if (!existing) throw new Error("Request not found")
    await ctx.db.patch(args.id, {
      progress,
      done,
      completedAt: done ? (existing.completedAt ?? Date.now()) : undefined,
    })
  },
})

export const setFlag = mutation({
  args: { id: v.id("changeRequests"), flagged: v.boolean(), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, DEVELOPERS)
    await ctx.db.patch(args.id, {
      flagged: args.flagged,
      flagNote: args.flagged ? args.note?.trim() || undefined : undefined,
    })
  },
})

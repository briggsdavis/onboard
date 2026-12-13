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
  listLink: v.optional(v.string()),
  listFile: v.optional(image),
}

async function withUrls(ctx: QueryCtx, request: Doc<"changeRequests">) {
  return {
    ...request,
    listFile: request.listFile
      ? { ...request.listFile, url: await ctx.storage.getUrl(request.listFile.storageId) }
      : undefined,
    images: await Promise.all(
      request.images.map(async (img) => ({ ...img, url: await ctx.storage.getUrl(img.storageId) })),
    ),
  }
}

type Fields = {
  sites: string[]
  description: string
  location: string
  listLink?: string
  listFile?: { storageId: string; name: string }
}

/** Trim inputs and check them. With a link or document, the text fields are optional. */
function clean<T extends Fields>(args: T): T {
  const listLink = args.listLink?.trim() || undefined
  if (args.sites.length === 0) throw new Error("Pick at least one website")
  if (listLink && !/^https?:\/\/\S+$/i.test(listLink))
    throw new Error("Enter a full link starting with https://")
  const hasList = Boolean(listLink || args.listFile)
  if (!hasList && !args.description.trim()) throw new Error("Describe the change")
  if (!hasList && !args.location.trim()) throw new Error("Say where the change goes")
  return { ...args, listLink, description: args.description.trim(), location: args.location.trim() }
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
    args = clean(args)
    await ctx.db.insert("changeRequests", {
      ...args,
      progress: 0,
      done: false,
      flagged: false,
      createdBy: me.email,
    })
    // Email the developers. A no-op until Resend is configured; it runs
    // after this mutation commits, so it can never block saving.
    await ctx.scheduler.runAfter(0, internal.emails.sendNewRequestEmail, {
      sites: args.sites,
      description: args.description,
      location: args.location,
      imageCount: args.images.length,
      listLink: args.listLink,
      hasListFile: Boolean(args.listFile),
    })
  },
})

export const update = mutation({
  args: { id: v.id("changeRequests"), ...fields },
  handler: async (ctx, { id, ...input }) => {
    await requireRole(ctx, MASTER)
    const args = clean(input)
    const existing = await ctx.db.get(id)
    if (!existing) throw new Error("Request not found")
    const kept = new Set(args.images.map((img) => img.storageId))
    await Promise.all(
      existing.images
        .filter((img) => !kept.has(img.storageId))
        .map((img) => ctx.storage.delete(img.storageId)),
    )
    if (existing.listFile && existing.listFile.storageId !== args.listFile?.storageId) {
      await ctx.storage.delete(existing.listFile.storageId)
    }
    // Set the list fields explicitly so removing them clears them.
    await ctx.db.patch(id, { ...args, listLink: args.listLink, listFile: args.listFile })
  },
})

export const remove = mutation({
  args: { id: v.id("changeRequests") },
  handler: async (ctx, args) => {
    await requireRole(ctx, MASTER)
    const existing = await ctx.db.get(args.id)
    if (!existing) return
    await Promise.all(existing.images.map((img) => ctx.storage.delete(img.storageId)))
    if (existing.listFile) await ctx.storage.delete(existing.listFile.storageId)
    await ctx.db.delete(args.id)
  },
})

export const setProgress = mutation({
  args: { id: v.id("changeRequests"), progress: v.number() },
  handler: async (ctx, args) => {
    const me = await requireRole(ctx, DEVELOPERS)
    const progress = Math.round(Math.min(100, Math.max(0, args.progress)))
    const done = progress === 100
    const existing = await ctx.db.get(args.id)
    if (!existing) throw new Error("Request not found")
    const justCompleted = done && !existing.done
    await ctx.db.patch(args.id, {
      progress,
      done,
      completedAt: done ? (justCompleted ? Date.now() : existing.completedAt) : undefined,
      completedBy: done ? (justCompleted ? me.email : existing.completedBy) : undefined,
    })
  },
})

/** Completed tasks for the developers' records. Not visible to the master. */
export const records = query({
  args: {},
  handler: async (ctx) => {
    await requireRole(ctx, DEVELOPERS)
    const rows = await ctx.db
      .query("changeRequests")
      .withIndex("by_done", (q) => q.eq("done", true))
      .order("desc")
      .collect()
    return await Promise.all(rows.map((row) => withUrls(ctx, row)))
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

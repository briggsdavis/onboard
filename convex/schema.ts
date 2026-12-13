import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import { submissionFields } from "./validators"

export const accessRole = v.union(v.literal("admin"), v.literal("super_admin"))

export default defineSchema({
  submissions: defineTable({
    ...submissionFields,
    archived: v.optional(v.boolean()),
  }),
  // App user accounts, created by convex/auth.ts on sign-up.
  users: defineTable({ email: v.string() }).index("by_email", ["email"]),
  // Emails approved to create an admin account. The master admin has no row:
  // it is fixed in code (MASTER_EMAIL) so it can never be removed.
  adminAccess: defineTable({
    email: v.string(),
    role: accessRole,
    addedBy: v.string(),
  })
    .index("by_email", ["email"])
    .index("by_addedBy", ["addedBy"]),
  // Website change requests: created by the master, worked on by developers.
  changeRequests: defineTable({
    sites: v.array(v.string()),
    description: v.string(),
    location: v.string(),
    images: v.array(v.object({ storageId: v.id("_storage"), name: v.string() })),
    // Optional list of changes, given as a link or an uploaded document.
    listLink: v.optional(v.string()),
    listFile: v.optional(v.object({ storageId: v.id("_storage"), name: v.string() })),
    progress: v.number(), // 0–100; 100 means completed
    done: v.boolean(),
    flagged: v.boolean(),
    flagNote: v.optional(v.string()),
    createdBy: v.string(),
    completedAt: v.optional(v.number()),
    // Email of the developer who moved it to 100%.
    completedBy: v.optional(v.string()),
  }).index("by_done", ["done"]),
})

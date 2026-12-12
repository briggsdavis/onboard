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
})

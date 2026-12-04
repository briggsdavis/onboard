import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import { submissionFields } from "./validators"

export default defineSchema({
  submissions: defineTable({
    ...submissionFields,
    archived: v.optional(v.boolean()),
  }),
})

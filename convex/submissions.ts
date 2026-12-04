import { mutation } from "./_generated/server"
import { submissionFields } from "./validators"

export const submit = mutation({
  args: submissionFields,
  handler: async (ctx, args) => {
    return await ctx.db.insert("submissions", args)
  },
})

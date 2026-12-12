import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password"
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server"
import { setupConvexAuth } from "@convex-dev/auth/server"
import type { RegisteredMutation } from "convex/server"
import { ConvexError, v } from "convex/values"
import { components, internal } from "./_generated/api"
import { type MutationCtx, internalMutation } from "./_generated/server"
import { normalizeEmail, roleForEmail } from "./roles"

const auth = setupConvexAuth({ component: components.auth })
export const { signOut, refreshSession, isAuthenticated } = auth

// Accounts are keyed by email, stored as the username of the username component.
// Sign-in uses the stock method; its sign-up is not exported (see signUp below).
export const { signInWithUsernamePassword, changePassword } = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({
  createUser: internal.auth.createUser,
  onSignIn: internal.auth.checkStillApproved,
})

// Our own sign-up, so the email reaches createUser and can be checked against
// the approved list. Mirrors the stock username+password sign-up.
// bindMethod is marked internal by @convex-dev/auth; the version is pinned.
type Tokens = {
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: number
  userId: string
}
type SignUpCtx = MutationCtx & {
  convexAuth: {
    completeSignUp(args: { profile: { email: string }; authenticatedBy: object }): Promise<Tokens>
  }
}
export type SignUpResult =
  | { status: "complete"; tokens: Tokens }
  | {
      status: "error"
      userError:
        | { error: "INVALID_EMAIL" | "NOT_APPROVED" | "ACCOUNT_EXISTS" }
        | { error: "PASSWORD_TOO_SHORT"; minimumLength: number }
    }
type SignUpArgs = { email: string; password: string }
type Binder = {
  bindMethod(options: { name: string; createUser: unknown; onSignIn?: unknown }): {
    authMutation(def: {
      args: Record<string, unknown>
      handler: (ctx: SignUpCtx, args: SignUpArgs) => Promise<SignUpResult>
    }): RegisteredMutation<"public", SignUpArgs, Promise<SignUpResult>>
  }
}
const { authMutation } = (auth as unknown as Binder).bindMethod({
  name: "approvedEmailPassword",
  createUser: internal.auth.createUser,
  onSignIn: internal.auth.checkStillApproved,
})

export const signUp = authMutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { status: "error" as const, userError: { error: "INVALID_EMAIL" as const } }
    }
    if ((await roleForEmail(ctx, email)) === null) {
      return { status: "error" as const, userError: { error: "NOT_APPROVED" as const } }
    }
    const password = args.password
    if (password.length < DEFAULT_MIN_PASSWORD_LENGTH) {
      return {
        status: "error" as const,
        userError: {
          error: "PASSWORD_TOO_SHORT" as const,
          minimumLength: DEFAULT_MIN_PASSWORD_LENGTH,
        },
      }
    }
    const existing = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, {
      username: email,
    })
    if (existing !== null) {
      return { status: "error" as const, userError: { error: "ACCOUNT_EXISTS" as const } }
    }
    const tokens = await ctx.convexAuth.completeSignUp({
      profile: { email },
      authenticatedBy: components.authPassword,
    })
    const setName = await ctx.runMutation(components.authUsername.public.setUsername, {
      userId: tokens.userId,
      username: email,
    })
    if (!setName.success) throw new Error("Could not save email: " + setName.userError.error)
    const setPw = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      {
        userId: tokens.userId,
        password,
        minimumLength: DEFAULT_MIN_PASSWORD_LENGTH,
      },
    )
    if (!setPw.success) {
      // Throwing rolls back the whole sign-up, including the user.
      throw new ConvexError(setPw.userError.error)
    }
    return { status: "complete" as const, tokens }
  },
})

const method = v.object({ name: v.string(), profile: v.any() })

export const createUser = internalMutation({
  args: { method },
  handler: async (ctx, { method }) => {
    const email =
      typeof method.profile?.email === "string" ? normalizeEmail(method.profile.email) : null
    if (!email || (await roleForEmail(ctx, email)) === null) {
      throw new ConvexError("This email is not approved for an account")
    }
    return await ctx.db.insert("users", { email })
  },
})

export const checkStillApproved = internalMutation({
  args: { method, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId)
    if (!user || (await roleForEmail(ctx, user.email)) === null) {
      throw new ConvexError("NOT_APPROVED")
    }
    return null
  },
})

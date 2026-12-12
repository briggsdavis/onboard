import { useAuthActions } from "@convex-dev/auth/react"
import { useMutation } from "convex/react"
import { useState, type FormEvent } from "react"
import { api } from "../convex/_generated/api"
import { BUTTON, INPUT, MONO } from "./admin-ui"

const MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: "No account for that email yet. Choose “Create account”.",
  INVALID_CREDENTIALS: "Wrong email or password.",
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
  NOT_APPROVED: "This email isn't approved for admin access.",
  ACCOUNT_EXISTS: "That email already has an account. Sign in instead.",
  INVALID_EMAIL: "Enter a valid email.",
  PASSWORD_TOO_SHORT: "Password must be at least 10 characters.",
  PASSWORD_TOO_COMMON: "That password is too common.",
  PASSWORD_HAS_SURROUNDING_WHITESPACE: "Password can't start or end with a space.",
}

export function SignIn() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const signIn = useMutation(api.auth.signInWithUsernamePassword)
  const signUp = useMutation(api.auth.signUp)
  const { setSession } = useAuthActions()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      const normalized = email.trim().toLowerCase()
      const result =
        mode === "signIn"
          ? await signIn({ username: normalized, password })
          : await signUp({ email: normalized, password })
      if (result.status === "complete") {
        await setSession(result.tokens)
      } else {
        setError(MESSAGES[result.userError.error] ?? "Something went wrong.")
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : ""
      setError(text.includes("NOT_APPROVED") ? MESSAGES.NOT_APPROVED : "Something went wrong.")
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center px-8 py-24 sm:px-12 lg:px-20">
      <form onSubmit={submit} className="mx-auto flex w-full max-w-sm flex-col gap-8">
        <h1 className="text-3xl font-light tracking-tight">
          {mode === "signIn" ? "Admin sign in" : "Create admin account"}
        </h1>
        {mode === "signUp" ? (
          <p className="text-sm font-light text-muted">
            Your email must already be approved. Choose a password of at least 10 characters.
          </p>
        ) : null}
        <input
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={INPUT}
          required
        />
        <input
          type="password"
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          placeholder="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={INPUT}
          required
        />
        {error ? <p className="text-sm font-light text-fg">{error}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className={`${BUTTON} justify-center disabled:opacity-50`}
        >
          {pending ? "…" : mode === "signIn" ? "Sign in" : "Create account"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn")
            setError(null)
          }}
          className={`${MONO} text-muted underline-offset-4 hover:text-fg hover:underline`}
        >
          {mode === "signIn" ? "First time? Create account" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  )
}

export function NotApproved({ email }: { email: string }) {
  const { signOut } = useAuthActions()
  return (
    <main className="flex min-h-screen items-center px-8 py-24">
      <div className="mx-auto flex max-w-sm flex-col gap-6">
        <h1 className="text-3xl font-light tracking-tight">No access</h1>
        <p className="text-sm font-light text-muted">
          {email} no longer has admin access. Ask an admin to add it again.
        </p>
        <button onClick={() => void signOut()} className={`${BUTTON} justify-center`}>
          Sign out
        </button>
      </div>
    </main>
  )
}

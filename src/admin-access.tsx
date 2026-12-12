import { Trash } from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useState, type FormEvent } from "react"
import { api } from "../convex/_generated/api"
import type { Id } from "../convex/_generated/dataModel"
import { BUTTON, INPUT, MONO } from "./admin-ui"

type Role = "admin" | "super_admin"
const ROLE_LABEL: Record<Role, string> = { admin: "Admin", super_admin: "Super admin" }

export function AccessTab({ isMaster }: { isMaster: boolean }) {
  const rows = useQuery(api.access.list)
  const grant = useMutation(api.access.grant)
  const revoke = useMutation(api.access.revoke)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<Role>("admin")
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<Id<"adminAccess"> | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    try {
      await grant({ email, role })
      setEmail("")
    } catch (err) {
      const text = err instanceof Error ? err.message : ""
      setError(text.match(/Uncaught Error: (.*?)(\n|$)/)?.[1] ?? "Couldn't add that email.")
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <p className="text-sm font-light text-muted">
          Approve an email to create an admin account. Super admins can also add other admins.
        </p>
        <input
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={INPUT}
          required
        />
        <div className="flex flex-wrap items-center gap-2">
          {(["admin", "super_admin"] as Role[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={role === value}
              onClick={() => setRole(value)}
              className={`${MONO} flex items-center gap-2 border border-fg px-3 py-2 transition-colors ${role === value ? "bg-fg text-bg" : "text-fg hover:bg-fg/10"}`}
            >
              {ROLE_LABEL[value]}
            </button>
          ))}
          <button type="submit" className={`${BUTTON} ml-auto`}>
            Add access
          </button>
        </div>
        {error ? <p className="text-sm font-light text-fg">{error}</p> : null}
      </form>

      <div className="flex flex-col divide-y divide-rule border-t border-rule">
        {rows === undefined ? (
          <div className={`${MONO} py-8 text-muted`}>Loading…</div>
        ) : rows.length === 0 ? (
          <div className={`${MONO} py-8 text-muted`}>You haven't added anyone yet.</div>
        ) : (
          rows.map((row) => (
            <div key={row._id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-base font-light tracking-tight text-fg">
                  {row.email}
                </span>
                <span className={`${MONO} text-muted`}>
                  {ROLE_LABEL[row.role]} ·{" "}
                  {row.hasAccount ? "Account created" : "Not signed up yet"}
                  {isMaster ? ` · Added by ${row.addedBy}` : ""}
                </span>
              </div>
              {row.canRemove ? (
                confirming === row._id ? (
                  <div className="flex gap-2">
                    <button onClick={() => setConfirming(null)} className={BUTTON}>
                      Cancel
                    </button>
                    <button
                      onClick={async () => {
                        await revoke({ id: row._id })
                        setConfirming(null)
                      }}
                      className={`${MONO} flex items-center gap-2 border border-fg bg-fg px-3 py-2 text-bg`}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setConfirming(row._id)} className={BUTTON}>
                    <Trash size={14} />
                    Remove access
                  </button>
                )
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

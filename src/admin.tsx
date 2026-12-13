import { useAuthActions } from "@convex-dev/auth/react"
import { Archive, ArrowLeft, Moon, Sun, Trash } from "@phosphor-icons/react"
import { useConvexAuth, useMutation, useQuery } from "convex/react"
import {
  Component,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { api } from "../convex/_generated/api"
import type { Doc, Id } from "../convex/_generated/dataModel"
import { AccessTab } from "./admin-access"
import { NotApproved, SignIn } from "./admin-auth"
import { RecordsPage, RequestsPage } from "./admin-requests"
import { BUTTON, MONO } from "./admin-ui"
import { FileGallery } from "./file-preview"
import { NavIcon, playNavIcon } from "./nav-icons"
import {
  questions,
  sections,
  type AssetGroup,
  type BrandColor,
  type FeatureChoice,
  type LinksValue,
  type Question,
  type SectionId,
  type UploadedFile,
} from "./questions"

// ── Theme ──

type Theme = "dark" | "light"
const THEME_KEY = "sidebrary.admin.theme"
const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: "dark",
  toggle: () => {},
})

function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark",
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])
  return (
    <ThemeContext.Provider
      value={{ theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useContext(ThemeContext)
  return (
    <button
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className={BUTTON}
    >
      {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  )
}

// ── Resizable split ──

const SPLIT_KEY = "sidebrary.admin.split"
const MIN_SPLIT = 25
const MAX_SPLIT = 75

function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const [split, setSplit] = useState(() => {
    const saved = Number(localStorage.getItem(SPLIT_KEY))
    return saved >= MIN_SPLIT && saved <= MAX_SPLIT ? saved : 50
  })
  const [dragging, setDragging] = useState(false)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    localStorage.setItem(SPLIT_KEY, String(split))
  }, [split])

  const clamp = (n: number) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, n))

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !container.current) return
    const rect = container.current.getBoundingClientRect()
    setSplit(clamp(((e.clientX - rect.left) / rect.width) * 100))
  }

  return (
    <div
      ref={container}
      onPointerMove={onPointerMove}
      onPointerUp={() => setDragging(false)}
      className={`flex min-h-0 flex-1 flex-col lg:flex-row ${dragging ? "cursor-col-resize select-none" : ""}`}
      style={{ "--split": `${split}%` } as React.CSSProperties}
    >
      <div className="min-w-0 lg:h-full lg:w-[var(--split)] lg:overflow-y-auto">{left}</div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(split)}
        aria-valuemin={MIN_SPLIT}
        aria-valuemax={MAX_SPLIT}
        aria-label="Resize panels. Double-click to reset."
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setDragging(true)
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDragging(false)}
        onDoubleClick={() => setSplit(50)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setSplit((s) => clamp(s - 5))
          if (e.key === "ArrowRight") setSplit((s) => clamp(s + 5))
        }}
        className="group relative hidden w-px shrink-0 cursor-col-resize bg-rule outline-none lg:block"
      >
        <div className="absolute inset-y-0 -right-2 -left-2 z-10" />
        <div
          className={`absolute top-1/2 left-1/2 z-20 flex h-10 w-2.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-bg transition-colors ${
            dragging
              ? "border-fg"
              : "border-rule group-hover:border-fg group-focus-visible:border-fg"
          }`}
        >
          <span className="h-4 w-px bg-muted" />
        </div>
      </div>
      <div className="min-w-0 flex-1 border-t border-rule lg:h-full lg:overflow-y-auto lg:border-t-0">
        {right}
      </div>
    </div>
  )
}
const COLOR_ROLES = ["Primary", "Secondary", "Tertiary", "Accent"]

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <main className="min-h-screen px-8 py-24 sm:px-12 lg:px-20">
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            <div className={`${MONO} text-muted`}>Admin error</div>
            <p className="text-sm font-light text-muted">{(this.state.error as Error).message}</p>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

function formatDate(submittedAt: string) {
  return new Date(submittedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function formatField(value: unknown): string {
  if (value === null || value === undefined) return "—"
  if (typeof value === "string") {
    if (value.startsWith("other:")) return value.slice("other:".length).trim() || "—"
    return value.trim() || "—"
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "—"
    const first = value[0]
    if (typeof first === "number") {
      const [lo, hi] = value as number[]
      return `$${lo.toLocaleString()} – $${hi.toLocaleString()}`
    }
    if (typeof first === "string") return (value as string[]).join(", ")
    if (first && typeof first === "object") {
      if ("storageId" in first) return (value as UploadedFile[]).map((file) => file.name).join(", ")
      if ("kind" in first && "name" in first) {
        return (value as Array<{ name: string; kind: string }>)
          .filter((item) => item.name.trim())
          .map((item) => `${item.name} (${item.kind})`)
          .join(", ")
      }
      if ("name" in first) {
        return (value as Array<{ name: string }>)
          .map((item) => item.name)
          .filter(Boolean)
          .join(", ")
      }
    }
  }
  return "—"
}

function AdminList({ onSelect }: { onSelect: (id: string) => void }) {
  const submissions = useQuery(api.admin.listSubmissions)
  const [search, setSearch] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [showArchived, setShowArchived] = useState(false)

  const filtered = (submissions ?? []).filter((submission) => {
    if (Boolean(submission.archived) !== showArchived) return false
    if (
      search.trim() &&
      !(submission.business_name ?? "").toLowerCase().includes(search.trim().toLowerCase())
    ) {
      return false
    }
    const submittedDate = submission.submittedAt.slice(0, 10)
    if (from && submittedDate < from) return false
    if (to && submittedDate > to) return false
    return true
  })

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-light tracking-tight">
            {showArchived ? "Archived submissions" : "Submissions"}
          </h1>
          <div className="flex gap-2">
            <button onClick={() => setShowArchived((value) => !value)} className={BUTTON}>
              <Archive size={14} />
              {showArchived ? "View active" : "View archived"}
            </button>
          </div>
        </div>
        <input
          type="search"
          placeholder="Search by client name…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full border-b border-fg/50 bg-transparent pb-3 text-base font-light text-fg placeholder:text-fg/45 focus:border-fg focus:outline-none"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={`${MONO} text-muted`}>From</span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="border border-fg bg-transparent px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase focus:border-fg focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className={`${MONO} text-muted`}>To</span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="border border-fg bg-transparent px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase focus:border-fg focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-col divide-y divide-rule border-t border-rule">
        {submissions === undefined ? (
          <div className={`${MONO} py-8 text-muted`}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div className={`${MONO} py-8 text-muted`}>No matching submissions.</div>
        ) : (
          filtered.map((submission) => (
            <button
              key={submission._id}
              onClick={() => onSelect(submission._id)}
              className="group -mx-2 flex items-center justify-between gap-4 px-2 py-5 text-left transition-colors hover:bg-fg/5"
            >
              <span className="text-base font-light tracking-tight text-fg">
                {submission.business_name || "Unnamed"}
              </span>
              <span className={`${MONO} shrink-0 text-muted`}>
                {formatDate(submission.submittedAt)}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function AdminField({
  question,
  value,
  companion,
}: {
  question: Question
  value: unknown
  companion?: string
}) {
  const questionId = question.id
  const prompt = question.prompt

  if (
    question.kind === "brand_colors" &&
    Array.isArray(value) &&
    value.length > 0 &&
    typeof value[0] === "object"
  ) {
    return (
      <AdminFieldShell prompt={prompt}>
        <div className="flex flex-col gap-4">
          {(value as BrandColor[]).map((c) => (
            <div key={c.id} className="flex items-start gap-3">
              <span
                className="h-12 w-12 shrink-0 border border-rule"
                style={{ backgroundColor: c.hex }}
              />
              <div className="flex flex-col gap-1">
                <span className="text-base font-light text-fg">
                  {c.name} <span className="font-mono text-sm text-muted uppercase">{c.hex}</span>
                </span>
                <span className="text-sm font-light text-muted">{c.usage}</span>
              </div>
            </div>
          ))}
        </div>
      </AdminFieldShell>
    )
  }

  if (
    question.kind === "asset_groups" &&
    Array.isArray(value) &&
    value.length > 0 &&
    "title" in value[0]
  ) {
    return (
      <AdminFieldShell prompt={prompt}>
        <div className="flex flex-col gap-8">
          {(value as AssetGroup[]).map((g) => (
            <div key={g.id} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-base font-light text-fg">{g.title}</span>
                <span className="text-sm font-light text-muted">{g.description}</span>
              </div>
              <FileGallery files={g.files} downloadable />
            </div>
          ))}
        </div>
      </AdminFieldShell>
    )
  }

  if (question.kind === "feature_select" && Array.isArray(value)) {
    const choices = (value as FeatureChoice[]).filter(
      (c) => typeof c === "object" && c && "value" in c,
    )
    const shown = choices.filter((c) =>
      c.value === "custom" ? Boolean(c.label?.trim() || c.note?.trim()) : true,
    )
    return (
      <AdminFieldShell prompt={prompt}>
        {shown.length === 0 ? (
          <span className="text-base font-light text-muted italic">—</span>
        ) : (
          <div className="flex flex-col gap-4">
            {shown.map((c, i) => {
              const label =
                c.value === "custom"
                  ? c.label?.trim() || "Custom"
                  : (question.options.find((o) => o.value === c.value)?.label ?? c.value)
              return (
                <div key={c.id ?? `${c.value}-${i}`} className="flex flex-col gap-1">
                  <span className="text-base font-light text-fg">{label}</span>
                  {c.note?.trim() ? (
                    <span className="text-sm font-light whitespace-pre-wrap text-muted">
                      {c.note.trim()}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </AdminFieldShell>
    )
  }

  if (question.kind === "details" && value && typeof value === "object") {
    const d = value as Record<string, string>
    const filled = question.fields.filter((f) => d[f.key]?.trim())
    return (
      <AdminFieldShell prompt={prompt}>
        {filled.length === 0 ? (
          <span className="text-base font-light text-muted italic">—</span>
        ) : (
          <div className="flex flex-col gap-3">
            {filled.map((f) => (
              <div key={f.key} className="flex flex-col gap-1">
                <span className={`${MONO} text-muted`}>{f.label}</span>
                <span className="text-base font-light whitespace-pre-wrap text-fg">{d[f.key]}</span>
              </div>
            ))}
          </div>
        )}
      </AdminFieldShell>
    )
  }

  if (companion) {
    return (
      <AdminFieldShell prompt={prompt}>
        <div className="flex flex-col gap-4">
          <p className="text-base font-light whitespace-pre-wrap text-fg">{companion}</p>
          {Array.isArray(value) && value.length > 0 ? (
            <FileGallery files={value as UploadedFile[]} downloadable />
          ) : null}
        </div>
      </AdminFieldShell>
    )
  }

  if (questionId === "colors" && Array.isArray(value) && value.length > 0) {
    return (
      <AdminFieldShell prompt={prompt}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(value as string[]).map((color, index) => (
            <div key={color} className="flex items-center gap-3">
              <span
                className="h-12 w-12 shrink-0 border border-rule"
                style={{ backgroundColor: color }}
              />
              <div className="flex flex-col gap-1">
                <span className={`${MONO} text-muted`}>{COLOR_ROLES[index]}</span>
                <span className="font-mono text-sm text-fg uppercase">{color}</span>
              </div>
            </div>
          ))}
        </div>
      </AdminFieldShell>
    )
  }

  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object" && value[0]) {
    if ("storageId" in value[0]) {
      return (
        <AdminFieldShell prompt={prompt}>
          <FileGallery files={value as UploadedFile[]} downloadable />
        </AdminFieldShell>
      )
    }
  }

  if (value && typeof value === "object" && !Array.isArray(value) && "links" in value) {
    const linksValue = value as LinksValue
    const links = linksValue.links.filter((link) => link.trim())
    return (
      <AdminFieldShell prompt={prompt}>
        <div className="flex flex-col gap-5">
          {links.length > 0 ? (
            <div className="flex flex-col gap-4">
              {linksValue.links.map((link, i) =>
                link.trim() ? (
                  <div key={i} className="flex flex-col gap-1">
                    <a
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-light break-all text-fg underline decoration-rule underline-offset-4 hover:decoration-fg"
                    >
                      {link}
                    </a>
                    {linksValue.notes?.[i]?.trim() ? (
                      <span className="text-sm font-light text-muted">{linksValue.notes[i]}</span>
                    ) : null}
                  </div>
                ) : null,
              )}
            </div>
          ) : null}
          <FileGallery files={linksValue.files} downloadable />
          {links.length === 0 && linksValue.files.length === 0 ? (
            <span className="text-base font-light text-muted italic">—</span>
          ) : null}
        </div>
      </AdminFieldShell>
    )
  }

  const formatted = formatField(value)
  return (
    <AdminFieldShell prompt={prompt}>
      <div
        className={`text-base leading-relaxed font-light tracking-tight ${
          formatted === "—" ? "text-muted italic" : "whitespace-pre-wrap text-fg"
        }`}
      >
        {formatted}
      </div>
    </AdminFieldShell>
  )
}

function AdminFieldShell({ prompt, children }: { prompt: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-rule py-6">
      <div className={`${MONO} text-muted`}>{prompt}</div>
      {children}
    </section>
  )
}

function DetailColumn({
  submission,
  sectionIds,
}: {
  submission: Doc<"submissions">
  sectionIds: SectionId[]
}) {
  const record = submission as Record<string, unknown>
  return (
    <div className="flex flex-col gap-12">
      {sections
        .filter((section) => sectionIds.includes(section.id))
        .map((section) => (
          <div key={section.id}>
            <h2 className="sticky top-0 z-10 -mx-2 mb-2 bg-bg/90 px-2 py-3 text-2xl font-light tracking-tight backdrop-blur">
              {section.title}
            </h2>
            {questions
              .filter((question) => question.section === section.id)
              .map((question) => (
                <AdminField
                  key={question.id}
                  question={question}
                  value={record[question.id]}
                  companion={
                    question.kind === "file_upload" && question.companion
                      ? ((record[question.companion.id] as string | undefined) ?? "").trim()
                      : undefined
                  }
                />
              ))}
          </div>
        ))}
    </div>
  )
}

function DeleteConfirmation({
  name,
  onCancel,
  onConfirm,
}: {
  name: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/90 px-6">
      <div className="flex w-full max-w-md flex-col gap-6 border border-rule bg-bg p-8">
        <div className={`${MONO} text-muted`}>Confirm deletion</div>
        <h2 className="text-2xl font-light tracking-tight">Delete {name}?</h2>
        <p className="text-sm leading-relaxed font-light text-muted">
          This permanently removes the questionnaire entry. This action cannot be undone.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={onCancel}
            className={`${MONO} border border-fg px-4 py-3 text-fg transition-colors hover:bg-fg hover:text-bg`}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`${MONO} border border-fg bg-fg px-4 py-3 text-bg transition-opacity hover:opacity-80`}
          >
            Delete permanently
          </button>
        </div>
      </div>
    </div>
  )
}

function AdminDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const submission = useQuery(api.admin.getSubmission, { id: id as Id<"submissions"> })
  const setArchived = useMutation(api.admin.setArchived)
  const deleteSubmission = useMutation(api.admin.deleteSubmission)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  if (submission === undefined) {
    return <main className={`${MONO} min-h-screen px-8 py-24 text-muted`}>Loading…</main>
  }
  if (submission === null) {
    return (
      <main className="min-h-screen px-8 py-24">
        <button onClick={onBack} className={`${MONO} border border-fg px-4 py-3 text-fg`}>
          Back
        </button>
      </main>
    )
  }

  const name = submission.business_name || "Unnamed"
  const handleDelete = async () => {
    await deleteSubmission({ id: submission._id })
    onBack()
  }

  return (
    <main className="flex min-h-screen flex-col lg:h-screen">
      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-4 border-b border-rule bg-bg/90 py-4 pr-6 pl-24 backdrop-blur sm:pr-8">
        <button onClick={onBack} className={`${BUTTON} group`}>
          <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
          All
        </button>
        <div className="flex min-w-0 flex-1 items-baseline gap-3">
          <h1 className="truncate text-2xl font-light tracking-tight">{name}</h1>
          <span className={`${MONO} shrink-0 text-muted`}>
            {formatDate(submission.submittedAt)}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={async () => {
              await setArchived({ id: submission._id, archived: !submission.archived })
              onBack()
            }}
            className={BUTTON}
          >
            <Archive size={14} />
            {submission.archived ? "Restore" : "Archive"}
          </button>
          <button onClick={() => setConfirmingDelete(true)} className={BUTTON}>
            <Trash size={14} />
            Delete
          </button>
          <ThemeToggle />
        </div>
      </header>
      <SplitPane
        left={
          <div className="px-8 py-10 lg:px-12">
            <DetailColumn submission={submission} sectionIds={["company", "extras"]} />
          </div>
        }
        right={
          <div className="px-8 py-10 lg:px-12">
            <DetailColumn submission={submission} sectionIds={["branding", "visual"]} />
          </div>
        }
      />
      {confirmingDelete ? (
        <DeleteConfirmation
          name={name}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={handleDelete}
        />
      ) : null}
    </main>
  )
}

type Viewer = { email: string; role: "master" | "super_admin" | "admin" }
type Tab = "submissions" | "access" | "requests" | "completed" | "records"

function tabsFor(role: Viewer["role"]): { id: Tab; label: string }[] {
  const requests = {
    id: "requests" as const,
    label: role === "master" ? "Change requests" : "Incoming requests",
  }
  const completed = { id: "completed" as const, label: "Completed" }
  const submissions = { id: "submissions" as const, label: "Submissions" }
  const access = { id: "access" as const, label: "Access" }
  const records = { id: "records" as const, label: "Records" }
  if (role === "master") return [submissions, access, requests, completed]
  if (role === "super_admin") return [submissions, access, requests, completed, records]
  return [submissions, requests, completed, records]
}

function AdminShell({
  viewer,
  tab,
  onTab,
  children,
}: {
  viewer: Viewer
  tab: Tab
  onTab: (tab: Tab) => void
  children: ReactNode
}) {
  const { signOut } = useAuthActions()
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="shrink-0 border-b border-rule px-8 pt-24 pb-4 md:sticky md:top-0 md:h-screen md:w-56 md:border-r md:border-b-0 md:pb-8">
        <nav className="flex gap-6 overflow-x-auto md:flex-col md:gap-1">
          {tabsFor(viewer.role).map((item) => (
            <button
              key={item.id}
              onClick={() => onTab(item.id)}
              onMouseEnter={(event) => playNavIcon(event.currentTarget)}
              onFocus={(event) => playNavIcon(event.currentTarget)}
              className={`nav-item flex shrink-0 items-center gap-3 py-2 text-left text-sm transition-colors ${tab === item.id ? "text-fg" : "text-muted hover:text-fg"}`}
            >
              <NavIcon name={item.id} />
              <span className={tab === item.id ? "border-b border-fg pb-0.5" : ""}>
                {item.label}
              </span>
            </button>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-6 px-8 py-6 sm:px-12">
          <ThemeToggle />
          <span className="truncate text-sm font-light text-muted">{viewer.email}</span>
          <button
            onClick={() => void signOut()}
            className="shrink-0 text-sm text-muted hover:text-fg"
          >
            Sign out
          </button>
        </header>
        <main className="w-full px-8 pt-6 pb-24 sm:px-12">{children}</main>
      </div>
    </div>
  )
}

function AdminInner({ viewer }: { viewer: Viewer }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const allowed = tabsFor(viewer.role).map((item) => item.id)
  const [tab, setTabState] = useState<Tab>(() => {
    const fromUrl = window.location.hash.slice(1) as Tab
    return allowed.includes(fromUrl) ? fromUrl : "submissions"
  })
  const setTab = (next: Tab) => {
    setTabState(next)
    history.replaceState(null, "", `#${next}`)
  }
  if (selectedId) return <AdminDetail id={selectedId} onBack={() => setSelectedId(null)} />
  const requestMode = viewer.role === "master" ? "master" : "developer"
  return (
    <AdminShell viewer={viewer} tab={tab} onTab={setTab}>
      {tab === "access" && viewer.role !== "admin" ? (
        <div className="flex flex-col gap-10">
          <h1 className="text-3xl font-light tracking-tight">Access</h1>
          <AccessTab isMaster={viewer.role === "master"} />
        </div>
      ) : tab === "requests" ? (
        <RequestsPage key="active" mode={requestMode} done={false} />
      ) : tab === "records" && viewer.role !== "master" ? (
        <RecordsPage />
      ) : tab === "completed" ? (
        <RequestsPage key="done" mode={requestMode} done />
      ) : (
        <AdminList onSelect={setSelectedId} />
      )}
    </AdminShell>
  )
}

function AdminGate() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const viewer = useQuery(api.access.viewer, isAuthenticated ? {} : "skip")
  if (isLoading || (isAuthenticated && viewer === undefined)) {
    return <main className={`${MONO} min-h-screen px-8 py-24 text-muted`}>Loading…</main>
  }
  if (!isAuthenticated || !viewer) return <SignIn />
  if (!viewer.role) return <NotApproved email={viewer.email} />
  return <AdminInner viewer={viewer as Viewer} />
}

export default function Admin() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <AdminGate />
      </ErrorBoundary>
    </ThemeProvider>
  )
}

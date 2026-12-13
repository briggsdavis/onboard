import {
  File as FileIcon,
  Flag,
  ImageSquare,
  Link as LinkIcon,
  Plus,
  X,
} from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { api } from "../convex/_generated/api"
import type { Doc, Id } from "../convex/_generated/dataModel"
import { BUTTON, INPUT, MONO } from "./admin-ui"

export const SITES = [
  "SocialSatisfaction",
  "Onboarding",
  "Sienna Mercato",
  "Harkcon",
  "Stryk",
  "Scenes and Supper",
]
export const VDVG_SITES = [
  "Aberdeen",
  "Golden Gai",
  "Violet Door",
  "Meat Potatoes",
  "Tako",
  "Coop de Ville",
  "Gi-Jin",
  "Rib Room",
  "Sea Monkey",
  "Vieux Carre",
  "Sally Anns",
  "Butcher and the Rye",
  "PreAmp",
]

type Image = { storageId: Id<"_storage">; name: string; url: string | null }
type Request = Omit<Doc<"changeRequests">, "images" | "listFile"> & {
  images: Image[]
  listFile?: Image
}
type Mode = "master" | "developer"

/** Site names for display, collapsing a full VDVG selection into one label. */
function siteLabels(sites: string[]) {
  if (!VDVG_SITES.every((site) => sites.includes(site))) return sites
  return [...sites.filter((site) => !VDVG_SITES.includes(site)), "All VDVG sites"]
}

export function progressStatus(progress: number) {
  return progress === 0 ? "Not started" : progress === 100 ? "Completed" : "In progress"
}

function ProgressLabel({ progress }: { progress: number }) {
  return (
    <span className={`${MONO} flex w-40 shrink-0 justify-end gap-3 text-muted`}>
      <span className="text-fg">{progressStatus(progress)}</span>
      <span className="w-9 text-right">{progress}%</span>
    </span>
  )
}

/** Red at 0, orange at 50, green at 100. */
export function progressColor(progress: number) {
  const hue = progress <= 50 ? (progress / 50) * 35 : 35 + ((progress - 50) / 50) * 85
  return `hsl(${hue} 80% 48%)`
}

function formatDate(time: number) {
  return new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

// ── Page ──

export function RequestsPage({ mode, done }: { mode: Mode; done: boolean }) {
  const requests = useQuery(api.requests.list, { done }) as Request[] | undefined
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<Id<"changeRequests"> | null>(null)
  const open = requests?.find((r) => r._id === openId) ?? null
  const title = done ? "Completed" : mode === "master" ? "Change requests" : "Incoming requests"

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-light tracking-tight">{title}</h1>
        {mode === "master" && !done ? (
          <button onClick={() => setCreating(true)} className={BUTTON}>
            <Plus size={14} />
            New request
          </button>
        ) : null}
      </div>

      <div className="flex flex-col divide-y divide-rule border-t border-rule">
        {requests === undefined ? (
          <div className={`${MONO} py-8 text-muted`}>Loading…</div>
        ) : requests.length === 0 ? (
          <div className={`${MONO} py-8 text-muted`}>
            {done
              ? "Nothing completed yet."
              : mode === "master"
                ? "No active requests."
                : "No incoming requests."}
          </div>
        ) : (
          requests.map((request) => (
            <RequestRow
              key={request._id}
              request={request}
              mode={mode}
              onOpen={() => setOpenId(request._id)}
            />
          ))
        )}
      </div>

      {creating ? <RequestForm onClose={() => setCreating(false)} /> : null}
      {open ? <RequestDetail request={open} mode={mode} onClose={() => setOpenId(null)} /> : null}
    </div>
  )
}

function RequestRow({
  request,
  mode,
  onOpen,
}: {
  request: Request
  mode: Mode
  onOpen: () => void
}) {
  return (
    <div className="flex flex-col gap-4 py-6">
      <button
        onClick={onOpen}
        className="group -mx-2 flex flex-col gap-2 px-2 py-1 text-left hover:bg-fg/5"
      >
        <div className="flex flex-wrap items-center gap-3">
          {request.flagged ? <FlagBadge /> : null}
          <span className={`${MONO} text-muted`}>{siteLabels(request.sites).join(" · ")}</span>
        </div>
        <span className="line-clamp-2 text-base font-light text-fg">
          {request.description || "List of changes"}
        </span>
        {request.listLink || request.listFile ? (
          <span className={`${MONO} flex items-center gap-1.5 text-muted`}>
            {request.listLink ? <LinkIcon size={12} /> : <FileIcon size={12} />}
            {request.listLink && request.listFile
              ? "Link and document"
              : request.listLink
                ? "Link"
                : "Document"}
          </span>
        ) : null}
        {request.location ? (
          <span className="line-clamp-1 text-sm font-light text-muted">{request.location}</span>
        ) : null}
        {request.flagged && request.flagNote ? (
          <span className="text-sm font-light text-red-500">“{request.flagNote}”</span>
        ) : null}
      </button>
      {mode === "developer" ? (
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <ProgressSlider request={request} />
          </div>
          <button
            onClick={onOpen}
            aria-label={request.flagged ? "Flagged, open details" : "Flag this request"}
            title={request.flagged ? "Flagged" : "Flag"}
            className={request.flagged ? "text-red-500" : "text-muted hover:text-red-500"}
          >
            <Flag size={16} weight={request.flagged ? "fill" : "regular"} />
          </button>
        </div>
      ) : (
        <ProgressBar progress={request.progress} />
      )}
    </div>
  )
}

function FlagBadge() {
  return (
    <span className={`${MONO} flex items-center gap-1.5 text-red-500`}>
      <Flag size={12} weight="fill" />
      Flagged
    </span>
  )
}

function ProgressBar({ progress }: { progress: number }) {
  return (
    <div className="flex items-center gap-4">
      <div className="h-1.5 flex-1 bg-fg/10">
        <div
          className="h-full transition-all"
          style={{ width: `${progress}%`, background: progressColor(progress) }}
        />
      </div>
      <ProgressLabel progress={progress} />
    </div>
  )
}

function ProgressSlider({ request }: { request: Request }) {
  const setProgress = useMutation(api.requests.setProgress)
  const [value, setValue] = useState(request.progress)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setValue(request.progress), [request.progress])

  const change = (next: number) => {
    setValue(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void setProgress({ id: request._id, progress: next }), 500)
  }

  return (
    <div className="flex items-center gap-4">
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        aria-label="Completion"
        onChange={(event) => change(Number(event.target.value))}
        className="flex-1 cursor-pointer"
        style={{ accentColor: progressColor(value) }}
      />
      <ProgressLabel progress={value} />
    </div>
  )
}

// ── Modal ──

function Modal({
  onClose,
  children,
  wide,
}: {
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
        className={`relative flex max-h-[90vh] w-full flex-col overflow-hidden border border-rule bg-bg ${wide ? "max-w-6xl" : "max-w-2xl"}`}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 rounded-full bg-bg p-1.5 text-muted hover:text-fg"
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  )
}

// ── Detail ──

function RequestDetail({
  request,
  mode,
  onClose,
}: {
  request: Request
  mode: Mode
  onClose: () => void
}) {
  const remove = useMutation(api.requests.remove)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  if (editing) return <RequestForm existing={request} onClose={() => setEditing(false)} />
  const hasImages = request.images.length > 0

  return (
    <Modal onClose={onClose} wide={hasImages}>
      <div
        className={`grid min-h-0 flex-1 ${hasImages ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""}`}
      >
        <div className="flex min-h-0 flex-col gap-8 overflow-y-auto p-8">
          <div className="flex flex-wrap gap-2 pr-8">
            {siteLabels(request.sites).map((site) => (
              <span key={site} className={`${MONO} border border-rule px-2 py-1 text-fg`}>
                {site}
              </span>
            ))}
          </div>
          {request.listLink || request.listFile ? (
            <Section label="List of changes">
              {request.listLink ? (
                <a
                  href={request.listLink}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-base font-light break-all text-fg underline underline-offset-4"
                >
                  <LinkIcon size={16} className="shrink-0" />
                  {request.listLink}
                </a>
              ) : null}
              {request.listFile?.url ? (
                <a
                  href={request.listFile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-base font-light break-all text-fg underline underline-offset-4"
                >
                  <FileIcon size={16} className="shrink-0" />
                  {request.listFile.name}
                </a>
              ) : null}
            </Section>
          ) : null}
          {request.description ? (
            <Section label={request.listLink || request.listFile ? "Notes" : "Change"}>
              <p className="text-base font-light whitespace-pre-wrap text-fg">
                {request.description}
              </p>
            </Section>
          ) : null}
          {request.location ? (
            <Section label="Where">
              <p className="text-base font-light whitespace-pre-wrap text-fg">{request.location}</p>
            </Section>
          ) : null}
          <Section label="Progress">
            {mode === "developer" ? (
              <ProgressSlider request={request} />
            ) : (
              <ProgressBar progress={request.progress} />
            )}
          </Section>
          {mode === "developer" ? (
            <FlagControl request={request} />
          ) : request.flagged ? (
            <div className="flex flex-col gap-2">
              <FlagBadge />
              {request.flagNote ? (
                <p className="text-sm font-light text-red-500">{request.flagNote}</p>
              ) : null}
            </div>
          ) : null}
          <span className={`${MONO} text-muted`}>
            Added {formatDate(request._creationTime)}
            {request.completedAt ? ` · Completed ${formatDate(request.completedAt)}` : ""}
            {request.completedBy ? ` by ${request.completedBy}` : ""}
          </span>
          {mode === "master" ? (
            <div className="mt-auto flex flex-wrap gap-2">
              <button onClick={() => setEditing(true)} className={BUTTON}>
                Edit
              </button>
              {confirmDelete ? (
                <>
                  <button onClick={() => setConfirmDelete(false)} className={BUTTON}>
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      await remove({ id: request._id })
                      onClose()
                    }}
                    className={`${MONO} border border-red-500 bg-red-500 px-3 py-2 text-white`}
                  >
                    Delete for good
                  </button>
                </>
              ) : (
                <button onClick={() => setConfirmDelete(true)} className={BUTTON}>
                  Delete
                </button>
              )}
            </div>
          ) : null}
        </div>
        {hasImages ? (
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto border-t border-rule bg-fg/5 p-4 lg:border-t-0 lg:border-l">
            {request.images.map((img) =>
              img.url ? (
                <a key={img.storageId} href={img.url} target="_blank" rel="noreferrer">
                  <img src={img.url} alt={img.name} className="w-full object-contain" />
                </a>
              ) : null,
            )}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={`${MONO} text-muted`}>{label}</span>
      {children}
    </div>
  )
}

function FlagControl({ request }: { request: Request }) {
  const setFlag = useMutation(api.requests.setFlag)
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState("")

  if (request.flagged) {
    return (
      <div className="flex flex-col gap-3">
        <FlagBadge />
        {request.flagNote ? (
          <p className="text-sm font-light text-red-500">{request.flagNote}</p>
        ) : null}
        <button
          onClick={() => void setFlag({ id: request._id, flagged: false })}
          className={`${BUTTON} self-start`}
        >
          Remove flag
        </button>
      </div>
    )
  }
  if (!writing) {
    return (
      <button onClick={() => setWriting(true)} className={`${BUTTON} self-start`}>
        <Flag size={14} />
        Flag
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <input
        autoFocus
        placeholder="What's the problem? (optional)"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        className={INPUT}
      />
      <div className="flex gap-2">
        <button onClick={() => setWriting(false)} className={BUTTON}>
          Cancel
        </button>
        <button
          onClick={async () => {
            await setFlag({ id: request._id, flagged: true, note })
            setWriting(false)
            setNote("")
          }}
          className={`${MONO} flex items-center gap-2 border border-red-500 bg-red-500 px-3 py-2 text-white`}
        >
          <Flag size={14} weight="fill" />
          Flag
        </button>
      </div>
    </div>
  )
}

// ── Create / edit form ──

type Draft = { storageId: Id<"_storage"> | null; name: string; url: string | null; key: string }

function RequestForm({ existing, onClose }: { existing?: Request; onClose: () => void }) {
  const create = useMutation(api.requests.create)
  const update = useMutation(api.requests.update)
  const generateUploadUrl = useMutation(api.files.generateUploadUrl)
  const [sites, setSites] = useState<string[]>(existing?.sites ?? [])
  const [description, setDescription] = useState(existing?.description ?? "")
  const [location, setLocation] = useState(existing?.location ?? "")
  const [images, setImages] = useState<Draft[]>(
    existing?.images.map((img) => ({ ...img, key: img.storageId })) ?? [],
  )
  const [kind, setKind] = useState<"write" | "list">(
    existing?.listLink || existing?.listFile ? "list" : "write",
  )
  const [listLink, setListLink] = useState(existing?.listLink ?? "")
  const [listFile, setListFile] = useState<Draft | null>(
    existing?.listFile ? { ...existing.listFile, key: existing.listFile.storageId } : null,
  )
  const docInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const uploading =
    images.some((img) => img.storageId === null) ||
    (kind === "list" && listFile?.storageId === null)
  const hasList = listLink.trim() !== "" || listFile !== null
  const valid =
    sites.length > 0 &&
    (kind === "list" ? hasList : description.trim() !== "" && location.trim() !== "")

  const uploadToStorage = async (file: File) => {
    const res = await fetch(await generateUploadUrl(), {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    })
    if (!res.ok) throw new Error()
    return ((await res.json()) as { storageId: Id<"_storage"> }).storageId
  }

  const addDocument = (file: File | undefined) => {
    if (!file) return
    const key = `${file.name}-${file.size}-${Math.random()}`
    setListFile({ key, name: file.name, url: null, storageId: null })
    void (async () => {
      try {
        const storageId = await uploadToStorage(file)
        setListFile((prev) => (prev?.key === key ? { ...prev, storageId } : prev))
      } catch {
        setListFile((prev) => (prev?.key === key ? null : prev))
        setError(`Couldn't upload ${file.name}`)
      }
    })()
  }

  const addFiles = (files: File[]) => {
    for (const file of files.filter((f) => f.type.startsWith("image/"))) {
      const key = `${file.name}-${file.size}-${Math.random()}`
      setImages((prev) => [
        ...prev,
        { key, name: file.name, url: URL.createObjectURL(file), storageId: null },
      ])
      void (async () => {
        try {
          const storageId = await uploadToStorage(file)
          setImages((prev) => prev.map((img) => (img.key === key ? { ...img, storageId } : img)))
        } catch {
          setImages((prev) => prev.filter((img) => img.key !== key))
          setError(`Couldn't upload ${file.name}`)
        }
      })()
    }
  }

  // Paste an image anywhere while the form is open.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? [])
      if (files.length) addFiles(files)
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  })

  const toggle = (site: string) =>
    setSites((prev) => (prev.includes(site) ? prev.filter((s) => s !== site) : [...prev, site]))
  const allVdvg = VDVG_SITES.every((site) => sites.includes(site))
  const toggleAllVdvg = () =>
    setSites((prev) =>
      allVdvg
        ? prev.filter((s) => !VDVG_SITES.includes(s))
        : [...new Set([...prev, ...VDVG_SITES])],
    )

  const save = async () => {
    setError(null)
    setSaving(true)
    try {
      const payload = {
        sites: [...SITES, ...VDVG_SITES].filter((site) => sites.includes(site)),
        description,
        location,
        images: images.map((img) => ({ storageId: img.storageId!, name: img.name })),
        listLink: kind === "list" && listLink.trim() ? listLink.trim() : undefined,
        listFile:
          kind === "list" && listFile?.storageId
            ? { storageId: listFile.storageId, name: listFile.name }
            : undefined,
      }
      if (existing) await update({ id: existing._id, ...payload })
      else await create(payload)
      onClose()
    } catch (err) {
      const text = err instanceof Error ? err.message : ""
      setError(text.match(/Uncaught Error: (.*?)(\n|$)/)?.[1] ?? "Couldn't save. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose}>
      <div className="flex min-h-0 flex-col gap-8 overflow-y-auto p-8">
        <h2 className="text-2xl font-light tracking-tight">
          {existing ? "Edit request" : "New request"}
        </h2>

        <Section label="Which website?">
          <div className="flex flex-wrap gap-2">
            {SITES.map((site) => (
              <Chip
                key={site}
                label={site}
                on={sites.includes(site)}
                onClick={() => toggle(site)}
              />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-rule pt-4">
            <span className={`${MONO} text-muted`}>VDVG sites</span>
            <button
              onClick={toggleAllVdvg}
              className={`${MONO} flex items-center gap-2 text-muted hover:text-fg`}
            >
              <span
                className={`relative h-4 w-7 rounded-full transition-colors ${allVdvg ? "bg-fg" : "bg-fg/25"}`}
                aria-hidden
              >
                <span
                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-bg transition-all ${allVdvg ? "left-3.5" : "left-0.5"}`}
                />
              </span>
              Select all
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {VDVG_SITES.map((site) => (
              <Chip
                key={site}
                label={site}
                on={sites.includes(site)}
                onClick={() => toggle(site)}
              />
            ))}
          </div>
        </Section>

        <div className="flex gap-2" role="radiogroup" aria-label="How to describe the changes">
          {(
            [
              ["write", "Write it out"],
              ["list", "Link or document"],
            ] as const
          ).map(([value, label]) => (
            <Chip key={value} label={label} on={kind === value} onClick={() => setKind(value)} />
          ))}
        </div>

        {kind === "list" ? (
          <Section label="List of changes">
            <input
              type="url"
              value={listLink}
              onChange={(event) => setListLink(event.target.value)}
              placeholder="Paste a link, e.g. a Google Doc or Notion page"
              className={INPUT}
            />
            <span className={`${MONO} py-1 text-muted`}>or</span>
            {listFile ? (
              <div className="flex items-center gap-3 border border-rule px-4 py-3">
                <FileIcon size={18} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate text-sm font-light text-fg">
                  {listFile.name}
                </span>
                {listFile.storageId === null ? (
                  <span className={`${MONO} text-muted`}>Uploading…</span>
                ) : null}
                <button
                  onClick={() => setListFile(null)}
                  aria-label={`Remove ${listFile.name}`}
                  className="text-muted hover:text-fg"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div
                onClick={() => docInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  addDocument(event.dataTransfer.files[0])
                }}
                className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-rule px-4 py-6 text-sm font-light text-muted transition-colors hover:border-fg"
              >
                <FileIcon size={18} />
                Drop a document here or click to choose
              </div>
            )}
            <input
              ref={docInput}
              type="file"
              hidden
              onChange={(event) => {
                addDocument(event.target.files?.[0])
                event.target.value = ""
              }}
            />
            <span className="text-xs font-light text-muted">
              Add a link, a document, or both. Make sure it says where each change goes.
            </span>
          </Section>
        ) : null}

        <Section label={kind === "list" ? "Notes (optional)" : "What should change?"}>
          <textarea
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={
              kind === "list"
                ? "Anything else the developers should know."
                : "Be as detailed as you can: exact wording, colors, sizes, links, what it should look like after."
            }
            className={`${INPUT} resize-y`}
          />
        </Section>

        <Section label={kind === "list" ? "Where on the site? (optional)" : "Where on the site?"}>
          <input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Page and spot, e.g. Menu page → under the drinks heading"
            className={INPUT}
          />
          <span className="text-xs font-light text-muted">
            We need to know exactly where this goes. Name the page and the section, or paste the
            page link.
          </span>
        </Section>

        <Section label="Images (optional)">
          <div
            onClick={() => fileInput.current?.click()}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              addFiles(Array.from(event.dataTransfer.files))
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-8 text-center transition-colors ${dragging ? "border-fg bg-fg/5" : "border-rule hover:border-fg"}`}
          >
            <ImageSquare size={22} className="text-muted" />
            <span className="text-sm font-light text-muted">
              Drop images here, paste, or click to choose
            </span>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []))
              event.target.value = ""
            }}
          />
          {images.length ? (
            <div className="flex flex-wrap gap-3">
              {images.map((img) => (
                <div key={img.key} className="relative h-20 w-20 border border-rule">
                  {img.url ? (
                    <img src={img.url} alt={img.name} className="h-full w-full object-cover" />
                  ) : null}
                  {img.storageId === null ? (
                    <div
                      className={`${MONO} absolute inset-0 flex items-center justify-center bg-bg/70 text-fg`}
                    >
                      …
                    </div>
                  ) : null}
                  <button
                    onClick={() => setImages((prev) => prev.filter((i) => i.key !== img.key))}
                    aria-label={`Remove ${img.name}`}
                    className="absolute -top-2 -right-2 rounded-full border border-rule bg-bg p-0.5 text-fg"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </Section>

        {error ? <p className="text-sm font-light text-red-500">{error}</p> : null}
        <div className="flex items-center justify-end gap-3">
          {!valid ? (
            <span className="text-xs font-light text-muted">
              {kind === "list"
                ? "Pick a website and add a link or document."
                : "Pick a website and fill in what and where."}
            </span>
          ) : null}
          <button
            onClick={save}
            disabled={!valid || uploading || saving}
            className={`${BUTTON} disabled:pointer-events-none disabled:opacity-40`}
          >
            {uploading ? "Uploading…" : saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`border px-3 py-1.5 text-sm font-light transition-colors ${on ? "border-fg bg-fg text-bg" : "border-rule text-fg hover:border-fg"}`}
    >
      {label}
    </button>
  )
}

// ── Records: who completed what, per month (developers only) ──

const SELECT = `${MONO} border border-fg bg-transparent px-3 py-2 text-fg focus:outline-none`

function monthKey(time: number) {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })
}

function personLabel(email: string | undefined) {
  return email ?? "Unassigned"
}

export function RecordsPage() {
  const records = useQuery(api.requests.records) as Request[] | undefined
  const [month, setMonth] = useState("")
  const [person, setPerson] = useState("")
  const [site, setSite] = useState("")
  const [search, setSearch] = useState("")
  const [openId, setOpenId] = useState<Id<"changeRequests"> | null>(null)

  const all = records ?? []
  const months = [...new Set(all.map((r) => monthKey(r.completedAt ?? r._creationTime)))]
    .sort()
    .reverse()
  const people = [...new Set(all.map((r) => personLabel(r.completedBy)))].sort()
  const sitesUsed = [...SITES, ...VDVG_SITES].filter((s) => all.some((r) => r.sites.includes(s)))

  const filtered = all.filter((r) => {
    if (month && monthKey(r.completedAt ?? r._creationTime) !== month) return false
    if (person && personLabel(r.completedBy) !== person) return false
    if (site && !r.sites.includes(site)) return false
    const q = search.trim().toLowerCase()
    if (q && !`${r.description} ${r.location} ${r.listLink ?? ""}`.toLowerCase().includes(q))
      return false
    return true
  })

  // Tally rows: month → person → count, for the filtered set.
  const tallyMonths = [...new Set(filtered.map((r) => monthKey(r.completedAt ?? r._creationTime)))]
    .sort()
    .reverse()
  const tallyPeople = [...new Set(filtered.map((r) => personLabel(r.completedBy)))].sort()
  const count = (m: string, p: string) =>
    filtered.filter(
      (r) => monthKey(r.completedAt ?? r._creationTime) === m && personLabel(r.completedBy) === p,
    ).length
  const open = all.find((r) => r._id === openId) ?? null

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-3xl font-light tracking-tight">Records</h1>

      <div className="flex flex-col gap-4">
        <input
          type="search"
          placeholder="Search tasks…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={INPUT}
        />
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className={SELECT}
          >
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <select
            aria-label="Person"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
            className={SELECT}
          >
            <option value="">Everyone</option>
            {people.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            aria-label="Website"
            value={site}
            onChange={(e) => setSite(e.target.value)}
            className={SELECT}
          >
            <option value="">All websites</option>
            {sitesUsed.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {month || person || site || search ? (
            <button
              onClick={() => {
                setMonth("")
                setPerson("")
                setSite("")
                setSearch("")
              }}
              className={`${MONO} px-2 text-muted hover:text-fg`}
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {records === undefined ? (
        <div className={`${MONO} text-muted`}>Loading…</div>
      ) : filtered.length === 0 ? (
        <div className={`${MONO} border-t border-rule py-8 text-muted`}>
          No completed tasks match.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-rule">
                  <th className={`${MONO} py-3 pr-6 font-normal text-muted`}>Month</th>
                  {tallyPeople.map((p) => (
                    <th key={p} className={`${MONO} py-3 pr-6 text-right font-normal text-muted`}>
                      {p}
                    </th>
                  ))}
                  <th className={`${MONO} py-3 text-right font-normal text-muted`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {tallyMonths.map((m) => (
                  <tr key={m} className="border-b border-rule">
                    <td className="py-3 pr-6 text-sm font-light text-fg">{monthLabel(m)}</td>
                    {tallyPeople.map((p) => (
                      <td
                        key={p}
                        className="py-3 pr-6 text-right text-sm font-light text-fg tabular-nums"
                      >
                        {count(m, p)}
                      </td>
                    ))}
                    <td className="py-3 text-right text-sm text-fg tabular-nums">
                      {tallyPeople.reduce((sum, p) => sum + count(m, p), 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col divide-y divide-rule border-t border-rule">
            {filtered.map((r) => (
              <button
                key={r._id}
                onClick={() => setOpenId(r._id)}
                className="-mx-2 grid grid-cols-1 gap-1 px-2 py-4 text-left hover:bg-fg/5 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:gap-6"
              >
                <span className={`${MONO} text-muted`}>
                  {formatDate(r.completedAt ?? r._creationTime)}
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-base font-light text-fg">
                    {r.description || "List of changes"}
                  </span>
                  <span className={`${MONO} truncate text-muted`}>
                    {siteLabels(r.sites).join(" · ")}
                  </span>
                </span>
                <span className="text-sm font-light text-muted">{personLabel(r.completedBy)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {open ? (
        <RequestDetail request={open} mode="developer" onClose={() => setOpenId(null)} />
      ) : null}
    </div>
  )
}

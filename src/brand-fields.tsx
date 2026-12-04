import { Plus, UploadSimple, X } from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useEffect, useRef, useState } from "react"
import { HexColorPicker } from "react-colorful"
import { api } from "../convex/_generated/api"
import {
  HEX_RE,
  isColorComplete,
  isGroupComplete,
  type AssetGroup,
  type BrandColor,
  type DetailsValue,
  type Question,
  type UploadedFile,
} from "./questions"

const MONO = "font-mono text-xs tracking-widest uppercase"
const INPUT =
  "w-full border-b border-fg/50 bg-transparent pb-1 text-base font-light text-fg placeholder:text-fg/45 focus:border-fg focus:outline-none"
const ADD_BUTTON = `${MONO} flex items-center gap-2 self-start border border-fg px-4 py-2 text-fg transition-colors hover:bg-fg hover:text-bg disabled:pointer-events-none disabled:border-fg/40 disabled:text-fg/45`

export function useUploader() {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl)
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const uploadOne = async (file: File): Promise<UploadedFile> => {
    const uploadUrl = await generateUploadUrl()
    const res = await fetch(uploadUrl, {
      method: "POST",
      // Files the browser can't classify report an empty type, which the
      // storage endpoint rejects, so fall back to a generic binary type.
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    })
    if (!res.ok) throw new Error(`Upload failed: ${res.status}`)
    const { storageId } = (await res.json()) as { storageId: string }
    return {
      key: `${file.name}-${file.size}-${file.lastModified}`,
      name: file.name,
      type: file.type,
      size: file.size,
      storageId,
    }
  }

  const upload = async (files: FileList | null): Promise<UploadedFile[]> => {
    if (!files || files.length === 0) return []
    const list = Array.from(files)
    setError(null)
    setPending((p) => p + list.length)
    try {
      return await Promise.all(list.map(uploadOne))
    } catch (e: any) {
      setError(e?.message ?? "Upload failed")
      return []
    } finally {
      setPending((p) => p - list.length)
    }
  }

  return { upload, pending, error }
}

function MissingNote({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null
  return <div className={`${MONO} text-muted`}>Still needed: {missing.join(", ")}</div>
}

// ── Details: a handful of labeled, optional text fields ──

export function DetailsField({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "details" }>
  value: DetailsValue
  onChange: (v: DetailsValue) => void
}) {
  return (
    <div className="flex flex-col gap-6">
      {q.fields.map((f, i) => (
        <label key={f.key} className="flex flex-col gap-2">
          <span className={`${MONO} text-muted`}>{f.label}</span>
          {f.multiline ? (
            <textarea
              rows={2}
              value={value[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
              className={`${INPUT} resize-none`}
            />
          ) : (
            <input
              autoFocus={i === 0}
              type="text"
              value={value[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
              className={INPUT}
            />
          )}
        </label>
      ))}
    </div>
  )
}

// ── Asset groups: logos and fonts. Title + files + description, all required ──

function FontPreview({ file, family }: { file: UploadedFile; family: string }) {
  const url = useQuery(api.files.getUrl, { storageId: file.storageId })
  const [ready, setReady] = useState(false)
  const familyId = `preview-${file.storageId}`
  useEffect(() => {
    if (!url) return
    const face = new FontFace(familyId, `url(${url})`)
    face
      .load()
      .then((f) => {
        document.fonts.add(f)
        setReady(true)
      })
      .catch(() => setReady(false))
  }, [url, familyId])
  return (
    <div
      className="truncate text-2xl text-fg"
      style={{ fontFamily: ready ? `"${familyId}", sans-serif` : undefined }}
      title={file.name}
    >
      {ready ? family || "Aa Bb Cc 123" : file.name}
    </div>
  )
}

function FileTile({ file, onRemove }: { file: UploadedFile; onRemove: () => void }) {
  const url = useQuery(
    api.files.getUrl,
    file.type.startsWith("image/") ? { storageId: file.storageId } : "skip",
  )
  return (
    <div className="group relative flex min-w-0 flex-col gap-1">
      <div className="flex aspect-square items-center justify-center overflow-hidden border border-rule bg-rule/20">
        {url ? (
          <img src={url} alt={file.name} className="h-full w-full object-contain p-2" />
        ) : (
          <span className={`${MONO} px-2 text-center break-all text-muted`}>
            {file.name.split(".").pop()}
          </span>
        )}
      </div>
      <span className="truncate text-xs font-light text-muted" title={file.name}>
        {file.name}
      </span>
      <button
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className="absolute top-1 right-1 bg-fg p-1 text-bg opacity-0 transition-opacity group-hover:opacity-100"
      >
        <X size={12} />
      </button>
    </div>
  )
}

function groupMissing(q: Extract<Question, { kind: "asset_groups" }>, g: AssetGroup) {
  const missing: string[] = []
  if (!g.title.trim()) missing.push(q.titleLabel.toLowerCase())
  if (g.files.length === 0) missing.push("at least one file")
  if (!g.description.trim()) missing.push(q.descriptionLabel.toLowerCase())
  return missing
}

function AssetGroupCard({
  q,
  group,
  index,
  onChange,
  onRemove,
}: {
  q: Extract<Question, { kind: "asset_groups" }>
  group: AssetGroup
  index: number
  onChange: (g: AssetGroup) => void
  onRemove: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const { upload, pending, error } = useUploader()
  const latest = useRef(group)
  latest.current = group

  const addFiles = async (files: FileList | null) => {
    const uploaded = await upload(files)
    if (uploaded.length) {
      onChange({ ...latest.current, files: [...latest.current.files, ...uploaded] })
    }
  }

  return (
    <div className="flex flex-col gap-4 border border-rule px-4 py-4">
      <div className="flex items-start gap-3">
        <span className={`${MONO} w-6 pt-2 text-muted`}>{String(index + 1).padStart(2, "0")}</span>
        <label className="flex flex-1 flex-col gap-1">
          <span className={`${MONO} text-muted`}>{q.titleLabel}</span>
          <input
            autoFocus={group.title === ""}
            type="text"
            value={group.title}
            placeholder={q.titlePlaceholder}
            onChange={(e) => onChange({ ...group, title: e.target.value })}
            className={`${INPUT} text-lg tracking-tight`}
          />
        </label>
        <button
          onClick={onRemove}
          aria-label={`Remove ${q.noun}`}
          className="text-muted hover:text-fg"
        >
          <X size={16} />
        </button>
      </div>

      <div className="ml-9 flex flex-col gap-3">
        <span className={`${MONO} text-muted`}>{q.filesLabel}</span>
        <div
          onClick={() => ref.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            addFiles(e.dataTransfer.files)
          }}
          className="flex cursor-pointer items-center justify-center gap-3 border border-dashed border-fg/60 px-4 py-5 text-fg transition-colors hover:border-fg hover:bg-fg/5"
        >
          <UploadSimple size={16} />
          <span className={MONO}>
            {pending > 0 ? `Uploading ${pending}…` : "Drop files or click to browse"}
          </span>
          <input
            ref={ref}
            type="file"
            multiple
            accept={q.accept}
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ""
            }}
          />
        </div>
        {error && <div className={`${MONO} text-fg`}>{error}</div>}
        {group.files.length > 0 &&
          (q.previewFont ? (
            <div className="flex flex-col divide-y divide-rule border-y border-rule">
              {group.files.map((f) => (
                <div key={f.key} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <FontPreview file={f} family={group.title} />
                    <span className="text-xs font-light text-muted">{f.name}</span>
                  </div>
                  <button
                    onClick={() =>
                      onChange({ ...group, files: group.files.filter((x) => x.key !== f.key) })
                    }
                    aria-label={`Remove ${f.name}`}
                    className="text-muted hover:text-fg"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {group.files.map((f) => (
                <FileTile
                  key={f.key}
                  file={f}
                  onRemove={() =>
                    onChange({ ...group, files: group.files.filter((x) => x.key !== f.key) })
                  }
                />
              ))}
            </div>
          ))}
      </div>

      <label className="ml-9 flex flex-col gap-1">
        <span className={`${MONO} text-muted`}>{q.descriptionLabel}</span>
        <textarea
          rows={2}
          value={group.description}
          placeholder={q.descriptionPlaceholder}
          onChange={(e) => onChange({ ...group, description: e.target.value })}
          className={`${INPUT} resize-none text-sm`}
        />
      </label>
      <div className="ml-9">
        <MissingNote missing={groupMissing(q, group)} />
      </div>
    </div>
  )
}

export function AssetGroupsField({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "asset_groups" }>
  value: AssetGroup[]
  onChange: (v: AssetGroup[]) => void
}) {
  // Keep the newest value around: uploads resolve after renders that may
  // have changed other groups.
  const latest = useRef(value)
  latest.current = value
  const canAdd = value.every(isGroupComplete)

  return (
    <div className="flex flex-col gap-4">
      {value.map((g, i) => (
        <AssetGroupCard
          key={g.id}
          q={q}
          group={g}
          index={i}
          onChange={(next) => onChange(latest.current.map((x) => (x.id === g.id ? next : x)))}
          onRemove={() => onChange(latest.current.filter((x) => x.id !== g.id))}
        />
      ))}
      <button
        disabled={!canAdd}
        onClick={() =>
          onChange([...value, { id: crypto.randomUUID(), title: "", description: "", files: [] }])
        }
        className={ADD_BUTTON}
      >
        <Plus size={14} />
        Add {value.length === 0 ? `a ${q.noun}` : `another ${q.noun}`}
      </button>
    </div>
  )
}

// ── Brand colors: hex + name + usage, all required ──

function colorMissing(c: BrandColor) {
  const missing: string[] = []
  if (!HEX_RE.test(c.hex)) missing.push("a valid hex code")
  if (!c.name.trim()) missing.push("color name")
  if (!c.usage.trim()) missing.push("where it's used")
  return missing
}

function normalizeHex(raw: string) {
  const s = raw.trim().replace(/^#*/, "")
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s
      .split("")
      .map((ch) => ch + ch)
      .join("")}`.toUpperCase()
  }
  return `#${s}`.toUpperCase()
}

function BrandColorCard({
  color,
  index,
  onChange,
  onRemove,
}: {
  color: BrandColor
  index: number
  onChange: (c: BrandColor) => void
  onRemove: () => void
}) {
  const [picking, setPicking] = useState(false)
  const [hexDraft, setHexDraft] = useState(color.hex)
  const valid = HEX_RE.test(color.hex)

  return (
    <div className="flex flex-col gap-4 border border-rule px-4 py-4">
      <div className="flex items-start gap-3">
        <span className={`${MONO} w-6 pt-2 text-muted`}>{String(index + 1).padStart(2, "0")}</span>
        <button
          onClick={() => setPicking((p) => !p)}
          aria-label="Open color picker"
          className="h-12 w-12 shrink-0 border border-rule"
          style={{
            backgroundColor: valid ? color.hex : "transparent",
            backgroundImage: valid
              ? undefined
              : "repeating-linear-gradient(45deg, transparent 0 4px, var(--color-rule) 4px 5px)",
          }}
        />
        <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-[8rem_1fr]">
          <label className="flex flex-col gap-1">
            <span className={`${MONO} text-muted`}>Hex</span>
            <input
              autoFocus={color.hex === ""}
              type="text"
              value={hexDraft}
              placeholder="#1A2B3C"
              maxLength={7}
              onChange={(e) => {
                setHexDraft(e.target.value)
                onChange({ ...color, hex: normalizeHex(e.target.value) })
              }}
              onBlur={() => {
                if (hexDraft.trim()) setHexDraft(normalizeHex(hexDraft))
              }}
              className={`${INPUT} font-mono uppercase`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={`${MONO} text-muted`}>Color name</span>
            <input
              type="text"
              value={color.name}
              placeholder="e.g. Forest Green"
              onChange={(e) => onChange({ ...color, name: e.target.value })}
              className={INPUT}
            />
          </label>
        </div>
        <button onClick={onRemove} aria-label="Remove color" className="text-muted hover:text-fg">
          <X size={16} />
        </button>
      </div>
      {picking && (
        <div className="ml-9">
          <HexColorPicker
            color={valid ? color.hex : "#888888"}
            onChange={(hex) => {
              const upper = hex.toUpperCase()
              setHexDraft(upper)
              onChange({ ...color, hex: upper })
            }}
          />
        </div>
      )}
      <label className="ml-9 flex flex-col gap-1">
        <span className={`${MONO} text-muted`}>Where it's used</span>
        <textarea
          rows={2}
          value={color.usage}
          placeholder="e.g. Buttons and links only, never for large backgrounds"
          onChange={(e) => onChange({ ...color, usage: e.target.value })}
          className={`${INPUT} resize-none text-sm`}
        />
      </label>
      <div className="ml-9">
        <MissingNote missing={colorMissing(color)} />
      </div>
    </div>
  )
}

export function BrandColorsField({
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "brand_colors" }>
  value: BrandColor[]
  onChange: (v: BrandColor[]) => void
}) {
  const canAdd = value.every(isColorComplete)
  return (
    <div className="flex flex-col gap-4">
      {value.map((c, i) => (
        <BrandColorCard
          key={c.id}
          color={c}
          index={i}
          onChange={(next) => onChange(value.map((x) => (x.id === c.id ? next : x)))}
          onRemove={() => onChange(value.filter((x) => x.id !== c.id))}
        />
      ))}
      <button
        disabled={!canAdd}
        onClick={() =>
          onChange([...value, { id: crypto.randomUUID(), hex: "", name: "", usage: "" }])
        }
        className={ADD_BUTTON}
      >
        <Plus size={14} />
        Add {value.length === 0 ? "a color" : "another color"}
      </button>
    </div>
  )
}

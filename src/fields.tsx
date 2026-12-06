import { CaretDown, DotsSixVertical, Plus, X, UploadSimple } from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useEffect, useRef, useState } from "react"
import { HexColorPicker, HexColorInput } from "react-colorful"
import { api } from "../convex/_generated/api"
import type {
  FeatureChoice,
  LinksValue,
  ListItem,
  Offering,
  Question,
  RangeValue,
  UploadedFile,
} from "./questions"

function StoredImage({
  storageId,
  alt,
  className,
}: {
  storageId: string
  alt: string
  className?: string
}) {
  const url = useQuery(api.files.getUrl, storageId ? { storageId } : "skip")
  if (!url) return <div className={`${className ?? ""} bg-rule/30`} />
  return <img src={url} alt={alt} className={className} />
}

export function ShortText({
  q,
  value,
  onChange,
  onSubmit,
}: {
  q: Extract<Question, { kind: "short_text" }>
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
}) {
  return (
    <input
      autoFocus
      type="text"
      value={value}
      placeholder={q.placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          onSubmit()
        }
      }}
      className="w-full border-b border-fg/50 bg-transparent pb-2 text-2xl font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
    />
  )
}

export function LongText({
  q,
  value,
  onChange,
  onSubmit,
}: {
  q: Extract<Question, { kind: "long_text" }>
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
}) {
  return (
    <textarea
      autoFocus
      value={value}
      placeholder={q.placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault()
          onSubmit()
        }
      }}
      rows={4}
      className="w-full resize-none border-b border-fg/50 bg-transparent pb-2 text-xl font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
    />
  )
}

const DEFAULT_PALETTE = [
  "#ffffff",
  "#000000",
  "#e5e5e5",
  "#b8341d",
  "#1f3a5f",
  "#3d6b3a",
  "#e8b04b",
  "#7a4a8c",
]

const COLOR_ROLES = ["Primary", "Secondary", "Tertiary", "Accent"]
const LOGO_LABELS = ["Main Logo", "Secondary Logo", "Tertiary Logo", "Fourth Logo", "Fifth Logo"]

function Swatch({
  color,
  onClick,
  disabled,
  children,
  size,
}: {
  color: string
  onClick: () => void
  disabled?: boolean
  children?: React.ReactNode
  size: "sm" | "lg"
}) {
  const dim = size === "lg" ? "h-16 w-16" : "h-6 w-6"
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group relative border border-rule transition-opacity hover:opacity-80 disabled:opacity-30 ${dim}`}
      style={{ backgroundColor: color }}
      aria-label={color}
    >
      {children}
    </button>
  )
}

function ColorPickerPopover({
  onAdd,
  onClose,
}: {
  onAdd: (c: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState("#888888")
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  const commit = () => {
    onAdd(draft.toLowerCase())
    onClose()
  }

  return (
    <div
      ref={ref}
      className="absolute top-full left-0 z-40 mt-3 flex flex-col gap-3 border border-rule bg-bg p-3"
    >
      <HexColorPicker color={draft} onChange={setDraft} />
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs tracking-widest text-muted uppercase">#</span>
        <HexColorInput
          color={draft}
          onChange={setDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit()
          }}
          prefixed={false}
          className="w-24 border-b border-fg/50 bg-transparent pb-1 font-mono text-sm text-fg uppercase focus:outline-none"
        />
        <button
          onClick={commit}
          className="ml-auto border border-fg px-3 py-1 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
        >
          Add
        </button>
      </div>
    </div>
  )
}

export function ColorField({
  q,
  value,
  onChange,
  suggested,
}: {
  q: Extract<Question, { kind: "color" }>
  value: string[]
  onChange: (v: string[]) => void
  suggested?: string[]
}) {
  const max = q.max ?? 4
  const [picking, setPicking] = useState(false)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [hexDraft, setHexDraft] = useState("")
  const [hexError, setHexError] = useState<string | null>(null)
  const add = (c: string) => {
    const normalized = c.toLowerCase()
    if (value.some((color) => color.toLowerCase() === normalized) || value.length >= max) return
    onChange([...value, normalized])
  }
  const remove = (c: string) => onChange(value.filter((x) => x !== c))
  const reorder = (to: number) => {
    if (draggedIndex === null || draggedIndex === to) return
    const reordered = [...value]
    const [moved] = reordered.splice(draggedIndex, 1)
    reordered.splice(to, 0, moved)
    onChange(reordered)
    setDraggedIndex(to)
  }

  const addHex = () => {
    if (value.length >= max) {
      setHexError(`You can choose up to ${max} colors.`)
      return
    }
    const match = hexDraft.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
    if (!match) {
      setHexError("Enter a 3 or 6 digit hex code.")
      return
    }
    const digits =
      match[1].length === 3
        ? match[1]
            .split("")
            .map((digit) => digit + digit)
            .join("")
        : match[1]
    const color = `#${digits.toLowerCase()}`
    if (value.some((existing) => existing.toLowerCase() === color)) {
      setHexError("That color is already in your palette.")
      return
    }
    add(color)
    setHexDraft("")
    setHexError(null)
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="relative flex flex-wrap items-start gap-x-12 gap-y-6">
        {value.map((c, index) => (
          <div
            key={c}
            draggable
            onDragStart={() => setDraggedIndex(index)}
            onDragOver={(event) => {
              event.preventDefault()
              reorder(index)
            }}
            onDragEnd={() => setDraggedIndex(null)}
            className={`flex w-16 cursor-grab flex-col items-center gap-2 transition-opacity active:cursor-grabbing ${
              draggedIndex === index ? "opacity-50" : ""
            }`}
          >
            <div className="flex items-center justify-center gap-1 font-mono text-xs tracking-widest whitespace-nowrap text-muted uppercase">
              <DotsSixVertical size={14} />
              {COLOR_ROLES[index]}
            </div>
            <Swatch color={c} onClick={() => remove(c)} size="lg">
              <span className="absolute inset-0 flex items-center justify-center text-fg opacity-0 mix-blend-difference transition-opacity group-hover:opacity-100">
                <X size={18} weight="regular" />
              </span>
            </Swatch>
            <span className="text-center font-mono text-xs tracking-widest whitespace-nowrap text-muted uppercase">
              {c}
            </span>
          </div>
        ))}
      </div>
      <div className="flex max-w-lg flex-col gap-3">
        <div className="font-mono text-xs tracking-widest text-muted uppercase">
          Choose your own color
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="relative">
            <button
              type="button"
              onClick={() => setPicking((open) => !open)}
              disabled={value.length >= max}
              className="group flex h-10 shrink-0 items-center gap-3 border border-rule pr-4 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:border-fg disabled:opacity-30"
              aria-expanded={picking}
            >
              <span
                className="h-full w-10 border-r border-rule"
                style={{
                  background:
                    "linear-gradient(135deg, #ff3b30, #ffcc00 25%, #34c759 50%, #007aff 75%, #af52de)",
                }}
                aria-hidden="true"
              />
              Color spectrum
            </button>
            {picking && <ColorPickerPopover onAdd={add} onClose={() => setPicking(false)} />}
          </div>
          <div className="flex min-w-0 flex-1 items-center border-b border-rule pb-2 focus-within:border-fg">
            <label htmlFor="custom-hex-color" className="sr-only">
              Enter a hex code
            </label>
            <span className="font-mono text-base text-muted">#</span>
            <input
              id="custom-hex-color"
              type="text"
              inputMode="text"
              autoComplete="off"
              value={hexDraft.replace(/^#/, "")}
              placeholder="HEX CODE"
              maxLength={6}
              onChange={(event) => {
                setHexDraft(event.target.value.replace(/[^0-9a-f]/gi, ""))
                setHexError(null)
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  addHex()
                }
              }}
              aria-describedby={hexError ? "custom-hex-error" : undefined}
              aria-invalid={hexError ? true : undefined}
              className="min-w-0 flex-1 bg-transparent pl-1 font-mono text-base tracking-widest text-fg uppercase placeholder:text-fg/45 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={addHex}
            className="border border-fg px-4 py-2 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg disabled:pointer-events-none disabled:border-fg/40 disabled:text-fg/45"
            disabled={value.length >= max}
          >
            Add
          </button>
        </div>
        {hexError && (
          <p id="custom-hex-error" className="text-sm font-light text-red-500" role="alert">
            {hexError}
          </p>
        )}
      </div>
      {suggested && suggested.length > 0 && (
        <div>
          <div className="mb-3 font-mono text-xs tracking-widest text-muted uppercase">
            From your logo
          </div>
          <div className="flex flex-wrap gap-2">
            {suggested.map((c, index) => (
              <span
                key={c}
                className="animate-palette-rise"
                style={{ animationDelay: `${index * 55}ms` }}
              >
                <Swatch
                  color={c}
                  size="sm"
                  onClick={() => add(c)}
                  disabled={value.includes(c) || value.length >= max}
                />
              </span>
            ))}
          </div>
        </div>
      )}
      <div>
        <div className="mb-3 font-mono text-xs tracking-widest text-muted uppercase">Starter</div>
        <div className="flex flex-wrap gap-2">
          {DEFAULT_PALETTE.map((c) => (
            <Swatch
              key={c}
              color={c}
              size="sm"
              onClick={() => add(c)}
              disabled={value.includes(c) || value.length >= max}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export function FileUpload({
  q,
  value,
  onChange,
  companionValue,
  onCompanionChange,
}: {
  q: Extract<Question, { kind: "file_upload" }>
  value: UploadedFile[]
  onChange: (v: UploadedFile[]) => void
  companionValue?: string
  onCompanionChange?: (v: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const generateUploadUrl = useMutation(api.files.generateUploadUrl)

  const uploadOne = async (file: File): Promise<UploadedFile> => {
    const uploadUrl = await generateUploadUrl()
    const res = await fetch(uploadUrl, {
      method: "POST",
      // Many files the browser can't classify (e.g. Adobe .ai) report an empty
      // file.type. An empty Content-Type header is rejected by the storage
      // endpoint with HTTP 400, so fall back to a generic binary type.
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

  const handle = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setError(null)
    const available = q.maxFiles === undefined ? files.length : q.maxFiles - value.length
    if (available <= 0) {
      setError(`You can upload up to ${q.maxFiles} files.`)
      return
    }
    const list = Array.from(files).slice(0, available)
    setPending((p) => p + list.length)
    try {
      const uploaded = (await Promise.all(list.map(uploadOne))).map((file, index) =>
        q.editableLabels ? { ...file, label: LOGO_LABELS[value.length + index] } : file,
      )
      onChange(q.multiple ? [...value, ...uploaded] : uploaded.slice(0, 1))
    } catch (e: any) {
      setError(e?.message ?? "Upload failed")
    } finally {
      setPending((p) => p - list.length)
    }
  }
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const rename = (i: number, label: string) =>
    onChange(value.map((file, index) => (index === i ? { ...file, label } : file)))

  return (
    <div className="flex flex-col gap-6">
      {q.companion && onCompanionChange && (
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs tracking-widest text-muted uppercase">
            Describe the imagery you want
          </span>
          <textarea
            rows={3}
            value={companionValue ?? ""}
            placeholder={q.companion.placeholder}
            onChange={(e) => onCompanionChange(e.target.value)}
            className="w-full resize-none border-b border-fg/50 bg-transparent pb-2 text-base font-light text-fg placeholder:text-fg/45 focus:border-fg focus:outline-none"
          />
        </label>
      )}
      <div
        onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          handle(e.dataTransfer.files)
        }}
        className="cursor-pointer border border-dashed border-fg/60 px-6 py-10 text-center transition-colors hover:border-fg"
      >
        <div className="flex flex-col items-center gap-3 text-fg">
          <UploadSimple size={20} weight="regular" />
          <span className="font-mono text-xs tracking-widest uppercase">
            {pending > 0 ? `Uploading ${pending}...` : "Drop files or click to browse"}
          </span>
        </div>
        <input
          ref={ref}
          type="file"
          accept={q.accept}
          multiple={q.multiple}
          className="hidden"
          onChange={(e) => handle(e.target.files)}
        />
      </div>
      {error && <div className="font-mono text-xs tracking-widest text-fg uppercase">{error}</div>}
      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {value.map((f, i) => (
            <div key={f.key} className="group flex min-w-0 flex-col gap-2">
              <div className="relative aspect-square">
                {f.type.startsWith("image/") ? (
                  <StoredImage
                    storageId={f.storageId}
                    alt={f.name}
                    className="h-full w-full border border-rule object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center border border-fg px-2 text-center font-mono text-xs tracking-widest break-all text-fg uppercase">
                    {f.name}
                  </div>
                )}
                <button
                  onClick={() => remove(i)}
                  className="absolute top-1 right-1 bg-fg px-2 py-0.5 font-mono text-xs tracking-widest text-bg uppercase opacity-0 transition-opacity group-hover:opacity-100"
                >
                  remove
                </button>
              </div>
              {q.editableLabels && (
                <input
                  type="text"
                  value={f.label ?? LOGO_LABELS[i]}
                  aria-label={`Title for ${f.name}`}
                  onChange={(event) => rename(i, event.target.value)}
                  className="w-full border-b border-fg/50 bg-transparent pb-1 text-sm font-light text-fg placeholder:text-fg/45 focus:border-fg focus:outline-none"
                />
              )}
              {!q.editableLabels && (
                <div className="truncate text-xs font-light text-muted" title={f.name}>
                  {f.name}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function SingleSelect({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "single_select" }>
  value: string
  onChange: (v: string) => void
}) {
  const isOther = value.startsWith("other:") || value === "other"
  const otherText = value.startsWith("other:") ? value.slice("other:".length) : ""
  const otherInputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (isOther) otherInputRef.current?.focus()
  }, [isOther])

  return (
    <div className="flex flex-col gap-2" role="radiogroup">
      {q.options.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`group flex items-center gap-4 border px-5 py-4 text-left transition-all duration-200 active:scale-[0.99] ${
              active
                ? "border-fg bg-fg text-bg"
                : "border-white/50 bg-white/[0.03] text-fg hover:border-white hover:bg-white/[0.07]"
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                active ? "border-bg" : "border-white/80 group-hover:border-fg"
              }`}
            >
              {active && <span className="h-2 w-2 rounded-full bg-bg" />}
            </span>
            <span className="text-lg font-normal tracking-tight">{opt.label}</span>
            {opt.blurb && (
              <span
                className={`ml-auto hidden max-w-xs text-right text-sm sm:block ${
                  active ? "text-bg/70" : "text-white/85"
                }`}
              >
                {opt.blurb}
              </span>
            )}
          </button>
        )
      })}
      {q.allowOther && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!isOther) onChange("other:")
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isOther) {
              e.preventDefault()
              onChange("other:")
            }
          }}
          className={`group flex cursor-pointer items-center gap-4 border px-5 py-4 text-left transition-all duration-200 ${
            isOther
              ? "border-fg bg-white/[0.07]"
              : "border-white/50 bg-white/[0.03] hover:border-white hover:bg-white/[0.07]"
          }`}
        >
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
              isOther ? "border-fg" : "border-white/80 group-hover:border-fg"
            }`}
          >
            {isOther && <span className="h-2 w-2 rounded-full bg-fg" />}
          </span>
          <span className="shrink-0 text-lg font-normal tracking-tight text-fg">
            {q.allowOther.label}
          </span>
          <input
            ref={otherInputRef}
            type="text"
            value={otherText}
            placeholder={q.allowOther.placeholder}
            tabIndex={isOther ? 0 : -1}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onChange(`other:${e.target.value}`)}
            className={`ml-auto w-full max-w-xs bg-transparent text-right text-base font-light text-fg placeholder:text-fg/45 focus:outline-none ${isOther ? "" : "pointer-events-none opacity-0"}`}
          />
        </div>
      )}
    </div>
  )
}

function formatNumber(n: number, format?: "currency") {
  if (format === "currency") {
    if (n >= 1000) {
      const k = n / 1000
      const s = k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)
      return `$${s}k`
    }
    return `$${n}`
  }
  return String(n)
}

export function RangeSlider({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "range" }>
  value: RangeValue
  onChange: (v: RangeValue) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<"lo" | "hi" | null>(null)
  const [lo, hi] = value
  const span = q.max - q.min

  const valueAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return q.min
    const t = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const raw = q.min + t * span
    const stepped = Math.round(raw / q.step) * q.step
    return Math.max(q.min, Math.min(q.max, stepped))
  }

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      const v = valueAt(e.clientX)
      if (dragging === "lo") onChange([Math.min(v, hi), hi])
      else onChange([lo, Math.max(v, lo)])
    }
    const onUp = () => setDragging(null)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
  }, [dragging, lo, hi])

  const pct = (n: number) => `${((n - q.min) / span) * 100}%`

  const onTrackPointerDown = (e: React.PointerEvent) => {
    const v = valueAt(e.clientX)
    const which = Math.abs(v - lo) <= Math.abs(v - hi) ? "lo" : "hi"
    if (which === "lo") onChange([v, hi])
    else onChange([lo, v])
    setDragging(which)
  }

  const onThumbKey = (which: "lo" | "hi") => (e: React.KeyboardEvent) => {
    const delta =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? -q.step
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? q.step
          : 0
    if (!delta) return
    e.preventDefault()
    if (which === "lo") onChange([Math.max(q.min, Math.min(lo + delta, hi)), hi])
    else onChange([lo, Math.min(q.max, Math.max(hi + delta, lo))])
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between font-mono text-xs tracking-widest text-muted uppercase">
        <span className="text-fg">{formatNumber(lo, q.format)}</span>
        <span className="text-fg">{formatNumber(hi, q.format)}</span>
      </div>
      <div className="relative h-10 touch-none px-2 select-none">
        <div
          ref={trackRef}
          onPointerDown={onTrackPointerDown}
          className="relative h-full cursor-pointer"
        >
          <div className="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2 bg-rule" />
          <div
            className="absolute top-1/2 h-px -translate-y-1/2 bg-fg"
            style={{ left: pct(lo), right: `calc(100% - ${pct(hi)})` }}
          />
          {(["lo", "hi"] as const).map((which) => {
            const v = which === "lo" ? lo : hi
            return (
              <div
                key={which}
                role="slider"
                tabIndex={0}
                aria-valuemin={q.min}
                aria-valuemax={q.max}
                aria-valuenow={v}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  setDragging(which)
                }}
                onKeyDown={onThumbKey(which)}
                className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 border border-fg bg-white focus:outline-none"
                style={{ left: pct(v) }}
              />
            )
          })}
        </div>
      </div>
      <div className="flex justify-between font-mono text-xs tracking-widest text-muted uppercase">
        <span>{formatNumber(q.min, q.format)}</span>
        <span>{formatNumber(q.max, q.format)}</span>
      </div>
    </div>
  )
}

export function ListField({
  value,
  onChange,
  noun,
}: {
  q: Extract<Question, { kind: "list" }>
  value: ListItem[]
  onChange: (v: ListItem[]) => void
  noun: string
}) {
  const update = (id: string, patch: Partial<ListItem>) =>
    onChange(value.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  const remove = (id: string) => onChange(value.filter((it) => it.id !== id))
  const add = () => onChange([...value, { id: crypto.randomUUID(), name: "", description: "" }])

  return (
    <div className="flex flex-col gap-4">
      {value.map((item, i) => (
        <div
          key={item.id}
          className="group relative flex flex-col gap-2 border border-rule px-4 py-4"
        >
          <div className="flex items-baseline gap-3">
            <span className="w-6 font-mono text-xs tracking-widest text-muted uppercase">
              {String(i + 1).padStart(2, "0")}
            </span>
            <input
              autoFocus={i === value.length - 1}
              type="text"
              value={item.name}
              placeholder={`${noun.charAt(0).toUpperCase() + noun.slice(1)} name`}
              onChange={(e) => update(item.id, { name: e.target.value })}
              className="flex-1 border-b border-fg/50 bg-transparent pb-1 text-lg font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
            />
            <button
              onClick={() => remove(item.id)}
              aria-label="Remove"
              className="text-muted transition-colors hover:text-fg"
            >
              <X size={16} weight="regular" />
            </button>
          </div>
          <textarea
            value={item.description}
            placeholder="Description (optional)"
            onChange={(e) => update(item.id, { description: e.target.value })}
            rows={2}
            className="ml-9 w-[calc(100%-2.25rem)] resize-none bg-transparent pb-1 text-sm font-light text-fg placeholder:text-fg/45 focus:outline-none"
          />
        </div>
      ))}
      <button
        onClick={add}
        className="flex items-center gap-2 self-start border border-fg px-4 py-2 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
      >
        <Plus size={14} weight="regular" />
        Add {noun}
      </button>
    </div>
  )
}

export function MultiSelect({
  q,
  value,
  onChange,
  onOptionInteract,
}: {
  q: Extract<Question, { kind: "multi_select" }>
  value: string[]
  onChange: (v: string[]) => void
  onOptionInteract?: (value: string) => void
}) {
  const otherIndices = value
    .map((v, i) => (v.startsWith("other:") || v === "other" ? i : -1))
    .filter((i) => i >= 0)
  const lastOtherRef = useRef<HTMLInputElement>(null)

  const selectedValues = value.filter((v) => !v.startsWith("other:") && v !== "other")
  const atMax = q.max !== undefined && value.length >= q.max

  const clashWarning = q.clashes
    ? (() => {
        for (const [a, b] of q.clashes) {
          if (selectedValues.includes(a) && selectedValues.includes(b)) {
            const labelA = q.options.find((o) => o.value === a)?.label ?? a
            const labelB = q.options.find((o) => o.value === b)?.label ?? b
            return `${labelA} and ${labelB} tend to clash — they might pull the design in opposite directions.`
          }
        }
        return null
      })()
    : null

  const toggle = (v: string) => {
    onOptionInteract?.(v)
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  }

  const addOther = () => {
    onOptionInteract?.("other:")
    onChange([...value, "other:"])
    setTimeout(() => lastOtherRef.current?.focus(), 0)
  }

  const setOtherAt = (i: number, text: string) => {
    onOptionInteract?.(`other:${text}`)
    onChange(value.map((v, idx) => (idx === i ? `other:${text}` : v)))
  }

  const removeAt = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {q.options.map((opt) => {
          const active = value.includes(opt.value)
          const disabled = !active && atMax
          return (
            <button
              key={opt.value}
              onClick={() => !disabled && toggle(opt.value)}
              disabled={disabled}
              aria-pressed={active}
              className={`border px-4 py-2.5 text-base font-normal tracking-tight transition-all duration-200 active:scale-[0.97] ${
                active
                  ? "border-fg bg-fg text-bg"
                  : disabled
                    ? "cursor-not-allowed border-white/30 text-white/55"
                    : "border-white/55 bg-white/[0.03] text-fg hover:border-white hover:bg-white/[0.08]"
              }`}
            >
              {opt.label}
            </button>
          )
        })}
        {q.allowOther && (
          <button
            onClick={addOther}
            disabled={atMax}
            className={`flex items-center gap-2 border border-dashed px-4 py-2.5 text-base font-normal tracking-tight transition-all duration-200 ${atMax ? "cursor-not-allowed border-white/30 text-white/55" : "border-white/60 text-fg hover:border-white hover:bg-white/[0.08]"}`}
          >
            <Plus size={14} weight="regular" />
            {q.allowOther.label}
          </button>
        )}
      </div>
      {clashWarning && <p className="text-sm font-light text-red-500">{clashWarning}</p>}
      {q.allowOther && otherIndices.length > 0 && (
        <div className="flex flex-col gap-2">
          {otherIndices.map((vi, n) => {
            const raw = value[vi]
            const text = raw.startsWith("other:") ? raw.slice("other:".length) : ""
            const isLast = n === otherIndices.length - 1
            return (
              <div key={vi} className="group flex items-center gap-3">
                <input
                  ref={isLast ? lastOtherRef : undefined}
                  type="text"
                  value={text}
                  placeholder={q.allowOther!.placeholder}
                  onChange={(e) => setOtherAt(vi, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      if (text.trim() !== "") addOther()
                    }
                  }}
                  className="flex-1 border-b border-fg/50 bg-transparent pb-1 text-lg font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
                />
                <button
                  onClick={() => removeAt(vi)}
                  aria-label="Remove"
                  className="text-muted transition-colors hover:text-fg"
                >
                  <X size={16} weight="regular" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function FeatureSelect({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "feature_select" }>
  value: FeatureChoice[]
  onChange: (v: FeatureChoice[]) => void
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const lastCustomRef = useRef<HTMLInputElement>(null)

  const toggleExpand = (val: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(val)) next.delete(val)
      else next.add(val)
      return next
    })

  const choiceFor = (val: string) => value.find((c) => c.value === val)
  const customChoices = value.filter((c) => c.value === "custom")

  const toggle = (val: string) => {
    const exists = value.some((c) => c.value === val)
    onChange(exists ? value.filter((c) => c.value !== val) : [...value, { value: val }])
  }

  const setNote = (val: string, note: string) =>
    onChange(value.map((c) => (c.value === val ? { ...c, note } : c)))

  const addCustom = () => {
    onChange([...value, { value: "custom", id: crypto.randomUUID(), label: "", note: "" }])
    setTimeout(() => lastCustomRef.current?.focus(), 0)
  }
  const setCustom = (id: string, patch: Partial<FeatureChoice>) =>
    onChange(value.map((c) => (c.value === "custom" && c.id === id ? { ...c, ...patch } : c)))
  const removeCustom = (id: string) =>
    onChange(value.filter((c) => !(c.value === "custom" && c.id === id)))

  return (
    <div className="flex flex-col gap-2">
      {q.options.map((opt) => {
        const choice = choiceFor(opt.value)
        const active = !!choice
        const isOpen = expanded.has(opt.value)
        return (
          <div
            key={opt.value}
            className={`border transition-colors ${active ? "border-fg bg-white/[0.04]" : "border-white/40 bg-white/[0.02]"}`}
          >
            <div className="flex items-stretch">
              <button
                onClick={() => toggle(opt.value)}
                aria-pressed={active}
                className="flex flex-1 items-center gap-3 px-4 py-3 text-left"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center border text-[11px] leading-none ${active ? "border-fg bg-fg text-bg" : "border-white/50 text-transparent"}`}
                >
                  ✓
                </span>
                <span className="text-base font-normal tracking-tight text-fg">{opt.label}</span>
              </button>
              <button
                onClick={() => toggleExpand(opt.value)}
                aria-expanded={isOpen}
                aria-label={`What is ${opt.label}?`}
                className="flex shrink-0 items-center gap-1.5 border-l border-white/15 px-3 font-mono text-[10px] tracking-widest text-muted uppercase transition-colors hover:text-fg"
              >
                What's this?
                <CaretDown
                  size={12}
                  weight="regular"
                  className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
            </div>
            {isOpen && (
              <p className="border-t border-white/10 px-4 py-3 text-sm leading-relaxed font-light text-muted">
                {opt.blurb}
              </p>
            )}
            {active && (
              <div className="border-t border-white/10 px-4 py-3">
                <textarea
                  value={choice?.note ?? ""}
                  placeholder={q.notePlaceholder}
                  onChange={(e) => setNote(opt.value, e.target.value)}
                  rows={2}
                  className="w-full resize-none bg-transparent text-sm font-light text-fg placeholder:text-fg/40 focus:outline-none"
                />
              </div>
            )}
          </div>
        )
      })}

      {customChoices.map((c, i) => (
        <div key={c.id} className="border border-dashed border-white/50 bg-white/[0.02]">
          <div className="flex items-center gap-3 px-4 py-3">
            <Plus size={14} weight="regular" className="shrink-0 text-muted" />
            <input
              ref={i === customChoices.length - 1 ? lastCustomRef : undefined}
              type="text"
              value={c.label ?? ""}
              placeholder={q.allowOther?.placeholder ?? "Describe it…"}
              onChange={(e) => setCustom(c.id!, { label: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  if ((c.label ?? "").trim() !== "") addCustom()
                }
              }}
              className="flex-1 border-b border-fg/40 bg-transparent pb-1 text-base font-light tracking-tight text-fg placeholder:text-fg/40 focus:outline-none"
            />
            <button
              onClick={() => removeCustom(c.id!)}
              aria-label="Remove"
              className="shrink-0 text-muted transition-colors hover:text-fg"
            >
              <X size={16} weight="regular" />
            </button>
          </div>
          <div className="border-t border-white/10 px-4 py-3">
            <textarea
              value={c.note ?? ""}
              placeholder={q.notePlaceholder}
              onChange={(e) => setCustom(c.id!, { note: e.target.value })}
              rows={2}
              className="w-full resize-none bg-transparent text-sm font-light text-fg placeholder:text-fg/40 focus:outline-none"
            />
          </div>
        </div>
      ))}

      {q.allowOther && (
        <button
          onClick={addCustom}
          className="flex items-center gap-2 self-start border border-dashed border-white/60 px-4 py-2.5 text-base font-normal tracking-tight text-fg transition-colors hover:border-white hover:bg-white/[0.08]"
        >
          <Plus size={14} weight="regular" />
          {q.allowOther.label}
        </button>
      )}
    </div>
  )
}

export function OfferingsField({
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "offerings" }>
  value: Offering[]
  onChange: (v: Offering[]) => void
}) {
  const update = (id: string, patch: Partial<Offering>) =>
    onChange(value.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  const remove = (id: string) => onChange(value.filter((it) => it.id !== id))
  const add = () =>
    onChange([...value, { id: crypto.randomUUID(), name: "", description: "", kind: "service" }])

  return (
    <div className="flex flex-col gap-4">
      {value.map((item, i) => (
        <div
          key={item.id}
          className="group relative flex flex-col gap-3 border border-rule px-4 py-4"
        >
          <div className="flex items-baseline gap-3">
            <span className="w-6 font-mono text-xs tracking-widest text-muted uppercase">
              {String(i + 1).padStart(2, "0")}
            </span>
            <input
              autoFocus={i === value.length - 1}
              type="text"
              value={item.name}
              placeholder={item.kind === "product" ? "Product name" : "Service name"}
              onChange={(e) => update(item.id, { name: e.target.value })}
              className="flex-1 border-b border-fg/50 bg-transparent pb-1 text-lg font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
            />
            <button
              onClick={() => remove(item.id)}
              aria-label="Remove"
              className="text-muted transition-colors hover:text-fg"
            >
              <X size={16} weight="regular" />
            </button>
          </div>
          <textarea
            value={item.description}
            placeholder="Description (optional)"
            onChange={(e) => update(item.id, { description: e.target.value })}
            rows={2}
            className="ml-9 w-[calc(100%-2.25rem)] resize-none bg-transparent pb-1 text-sm font-light text-fg placeholder:text-fg/45 focus:outline-none"
          />
          <div className="ml-9 flex gap-2">
            {(["service", "product"] as const).map((k) => {
              const active = item.kind === k
              return (
                <button
                  key={k}
                  onClick={() => update(item.id, { kind: k })}
                  className={`border px-3 py-1 font-mono text-xs tracking-widest uppercase transition-colors ${
                    active
                      ? "border-fg bg-fg text-bg"
                      : "border-rule text-fg hover:bg-fg hover:text-bg"
                  }`}
                >
                  {k}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <button
        onClick={add}
        className="flex items-center gap-2 self-start border border-fg px-4 py-2 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
      >
        <Plus size={14} weight="regular" />
        Add {value.length === 0 ? "service or product" : "another"}
      </button>
    </div>
  )
}

export function LinksField({
  q,
  value,
  onChange,
}: {
  q: Extract<Question, { kind: "links" }>
  value: LinksValue
  onChange: (v: LinksValue) => void
}) {
  const links = value.links
  const files = value.files
  const lastInputRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const generateUploadUrl = useMutation(api.files.generateUploadUrl)

  const notes = links.map((_, i) => value.notes?.[i] ?? "")
  const setLink = (i: number, v: string) =>
    onChange({ ...value, notes, links: links.map((l, idx) => (idx === i ? v : l)) })
  const setNote = (i: number, v: string) =>
    onChange({ ...value, notes: notes.map((n, idx) => (idx === i ? v : n)) })
  const addLink = () => {
    onChange({ ...value, links: [...links, ""], notes: [...notes, ""] })
    setTimeout(() => lastInputRef.current?.focus(), 0)
  }
  const removeLink = (i: number) =>
    onChange({
      ...value,
      links: links.filter((_, idx) => idx !== i),
      notes: notes.filter((_, idx) => idx !== i),
    })

  const uploadOne = async (file: File): Promise<UploadedFile> => {
    const uploadUrl = await generateUploadUrl()
    const res = await fetch(uploadUrl, {
      method: "POST",
      // Many files the browser can't classify (e.g. Adobe .ai) report an empty
      // file.type. An empty Content-Type header is rejected by the storage
      // endpoint with HTTP 400, so fall back to a generic binary type.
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

  const handleFiles = async (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return
    setError(null)
    const list = Array.from(incoming)
    setPending((p) => p + list.length)
    try {
      const uploaded = await Promise.all(list.map(uploadOne))
      onChange({ ...value, files: [...files, ...uploaded] })
    } catch (e: any) {
      setError(e?.message ?? "Upload failed")
    } finally {
      setPending((p) => p - list.length)
    }
  }
  const removeFile = (i: number) =>
    onChange({ ...value, files: files.filter((_, idx) => idx !== i) })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {links.map((link, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="group flex items-center gap-3">
              <span className="w-6 font-mono text-xs tracking-widest text-muted uppercase">
                {String(i + 1).padStart(2, "0")}
              </span>
              <input
                ref={i === links.length - 1 ? lastInputRef : undefined}
                autoFocus={i === links.length - 1 && link === ""}
                type="url"
                value={link}
                placeholder={q.placeholder ?? "https://…"}
                onChange={(e) => setLink(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    if (link.trim() !== "") addLink()
                  }
                }}
                className="flex-1 border-b border-fg/50 bg-transparent pb-1 text-lg font-light tracking-tight text-fg placeholder:text-fg/45 focus:outline-none"
              />
              <button
                onClick={() => removeLink(i)}
                aria-label="Remove link"
                className="text-muted transition-colors hover:text-fg"
              >
                <X size={16} weight="regular" />
              </button>
            </div>
            {q.notes && (
              <textarea
                rows={2}
                value={notes[i]}
                placeholder={q.notes.placeholder}
                onChange={(e) => setNote(i, e.target.value)}
                className={`ml-9 w-[calc(100%-2.25rem)] resize-none border-b bg-transparent pb-1 text-sm font-light text-fg placeholder:text-fg/45 focus:outline-none ${
                  q.notes.required && link.trim() && !notes[i].trim() ? "border-fg" : "border-rule"
                }`}
              />
            )}
          </div>
        ))}
        <button
          onClick={addLink}
          className="flex items-center gap-2 self-start border border-fg px-4 py-2 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
        >
          <Plus size={14} weight="regular" />
          Add link
        </button>
      </div>

      {q.uploads && (
        <div className="flex flex-col gap-3">
          {q.uploads.hint && (
            <div className="font-mono text-xs tracking-widest text-muted uppercase">
              {q.uploads.hint}
            </div>
          )}
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              handleFiles(e.dataTransfer.files)
            }}
            className="cursor-pointer border border-dashed border-fg/60 px-6 py-8 text-center transition-colors hover:border-fg"
          >
            <div className="flex flex-col items-center gap-3 text-fg">
              <UploadSimple size={20} weight="regular" />
              <span className="font-mono text-xs tracking-widest uppercase">
                {pending > 0 ? `Uploading ${pending}...` : "Drop files or click to browse"}
              </span>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={q.uploads.accept}
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>
          {error && (
            <div className="font-mono text-xs tracking-widest text-fg uppercase">{error}</div>
          )}
          {files.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {files.map((f, i) => (
                <div key={f.key} className="group relative aspect-square">
                  {f.type.startsWith("image/") ? (
                    <StoredImage
                      storageId={f.storageId}
                      alt={f.name}
                      className="h-full w-full border border-rule object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center border border-fg px-2 text-center font-mono text-xs tracking-widest break-all text-fg uppercase">
                      {f.name}
                    </div>
                  )}
                  <button
                    onClick={() => removeFile(i)}
                    className="absolute top-1 right-1 bg-fg px-2 py-0.5 font-mono text-xs tracking-widest text-bg uppercase opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

import { ArrowLeft, ArrowRight } from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useEffect, useMemo, useState } from "react"
import { api } from "../convex/_generated/api"
import type { Id } from "../convex/_generated/dataModel"
import { AssetGroupsField, BrandColorsField, DetailsField } from "./brand-fields"
import {
  ColorField,
  FeatureSelect,
  FileUpload,
  LinksField,
  ListField,
  LongText,
  MultiSelect,
  OfferingsField,
  RangeSlider,
  ShortText,
  SingleSelect,
} from "./fields"
import { FileGallery } from "./file-preview"
import { LandingPage } from "./landing"
import { QuestionGraphic, GThankYou } from "./motion-graphics"
import { extractPalette } from "./palette"
import {
  companionIds,
  isColorComplete,
  isGroupComplete,
  questions,
  sections,
  type AssetGroup,
  type BrandColor,
  type DetailsValue,
  type Answers,
  type AnswerValue,
  type FeatureChoice,
  type LinksValue,
  type ListItem,
  type Offering,
  type Question,
  type UploadedFile,
} from "./questions"

const STORAGE_KEY = "sidebrary.intake.v1"
// Old submissions-in-progress saved logos/colors in a different shape;
// normalizeAnswers drops those so the new fields start clean.

type Saved = { answers: Answers; index: number; reachedReview: boolean }

const REVIEW_INDEX = questions.length

// Coerce a saved answer to the shape its question's current `kind` expects.
// Saved progress can predate a question changing kind (e.g. `vibe` went from
// single_select to multi_select), which would otherwise crash a field that
// calls `.map` on what is now the wrong type. Returns undefined to drop it.
function normalizeAnswer(q: Question, v: AnswerValue): AnswerValue | undefined {
  switch (q.kind) {
    case "short_text":
    case "long_text":
    case "single_select":
      return typeof v === "string" ? v : undefined
    case "multi_select":
    case "color":
      // Old single_select/single-color saved a bare string; wrap it.
      if (typeof v === "string") return v ? [v] : []
      return Array.isArray(v) && v.every((x) => typeof x === "string") ? v : undefined
    case "range":
      return Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number")
        ? (v as AnswerValue)
        : undefined
    case "file_upload":
    case "list":
    case "offerings":
      return Array.isArray(v) ? v : undefined
    case "feature_select":
      if (!Array.isArray(v)) return undefined
      // Earlier versions saved these as a multi_select string[]; coerce those
      // (including "other:"-prefixed custom entries) into FeatureChoice objects.
      if (v.every((x) => typeof x === "string")) {
        return (v as string[]).map((s) =>
          s.startsWith("other:") || s === "other"
            ? {
                value: "custom",
                id: crypto.randomUUID(),
                label: s.startsWith("other:") ? s.slice("other:".length) : "",
              }
            : { value: s },
        )
      }
      return v.every((x) => x && typeof x === "object" && "value" in x) ? v : undefined
    case "asset_groups":
      return Array.isArray(v) && v.every((x) => x && typeof x === "object" && "title" in x)
        ? v
        : undefined
    case "brand_colors":
      return Array.isArray(v) && v.every((x) => x && typeof x === "object" && "hex" in x)
        ? v
        : undefined
    case "details":
      return v && typeof v === "object" && !Array.isArray(v) && !("links" in v) ? v : undefined
    case "links":
      return v &&
        typeof v === "object" &&
        !Array.isArray(v) &&
        Array.isArray((v as LinksValue).links)
        ? v
        : undefined
  }
}

function normalizeAnswers(raw: Answers): Answers {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const out: Answers = {}
  for (const id of companionIds) {
    if (typeof raw[id] === "string") out[id] = raw[id]
  }
  for (const [id, value] of Object.entries(raw)) {
    const q = byId.get(id)
    if (!q) continue // drop answers for questions that no longer exist
    const normalized = normalizeAnswer(q, value)
    if (normalized !== undefined) out[id] = normalized
  }
  return out
}

function loadSaved(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Saved
      const clamped = Math.max(0, Math.min(parsed.index ?? 0, REVIEW_INDEX))
      return {
        answers: normalizeAnswers(parsed.answers ?? {}),
        index: clamped,
        reachedReview: parsed.reachedReview ?? clamped === REVIEW_INDEX,
      }
    }
  } catch {}
  return { answers: {}, index: 0, reachedReview: false }
}

function defaultValue(q: Question | undefined): AnswerValue {
  if (!q) return ""
  if (q.kind === "multi_select" || q.kind === "color") return []
  if (q.kind === "file_upload") return []
  if (q.kind === "range") return [q.min, q.max]
  if (q.kind === "list") return []
  if (q.kind === "offerings") return [] as Offering[]
  if (q.kind === "feature_select") return [] as FeatureChoice[]
  if (q.kind === "links") return { links: [""], notes: [""], files: [] } as LinksValue
  if (q.kind === "asset_groups" || q.kind === "brand_colors") return []
  if (q.kind === "details") return {} as DetailsValue
  return ""
}

function isEmpty(v: AnswerValue) {
  if (typeof v === "string") {
    if (v.startsWith("other:")) return v.slice("other:".length).trim() === ""
    return v.trim() === ""
  }
  if (Array.isArray(v)) return v.length === 0
  if (!("links" in v)) return Object.values(v).every((x) => !x.trim())
  // LinksValue
  const lv = v as LinksValue
  return lv.links.filter((l) => l.trim() !== "").length === 0 && lv.files.length === 0
}

// Entries the client started must be finished (or removed) before moving on,
// even on optional questions. Returns a reason, or null when it's fine.
function incompleteReason(q: Question, v: AnswerValue): string | null {
  if (q.kind === "asset_groups" && !(v as AssetGroup[]).every(isGroupComplete)) {
    return `Finish or remove each ${q.noun} to continue.`
  }
  if (q.kind === "brand_colors" && !(v as BrandColor[]).every(isColorComplete)) {
    return "Finish or remove each color to continue."
  }
  if (q.kind === "links" && q.notes?.required) {
    const lv = v as LinksValue
    if (lv.links.some((l, i) => l.trim() && !(lv.notes?.[i] ?? "").trim())) {
      return "Add a note for every link to continue."
    }
  }
  return null
}

type SubmitState = { kind: "idle" } | { kind: "success" } | { kind: "error" }

function hasAnyProgress(answers: Answers, index: number) {
  if (index > 0) return true
  return Object.values(answers).some((v) => {
    if (typeof v === "string") return v.trim() !== ""
    if (Array.isArray(v)) return v.length > 0
    return true
  })
}

export default function App() {
  const [screen, setScreen] = useState<"landing" | "questionnaire">("landing")
  const [{ answers, index, reachedReview }, setState] = useState<Saved>(() => loadSaved())
  const [activeVibe, setActiveVibe] = useState(() => {
    const savedVibes = answers.vibe
    return Array.isArray(savedVibes) ? ((savedVibes.at(-1) as string | undefined) ?? "") : ""
  })
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: "idle" })
  const submitMutation = useMutation(api.submissions.submit)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ answers, index, reachedReview }))
  }, [answers, index, reachedReview])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA") return
      next()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const isReview = index === REVIEW_INDEX

  const [displayIndex, setDisplayIndex] = useState(index)
  const [phase, setPhase] = useState<"in" | "out">("in")

  useEffect(() => {
    if (displayIndex === index) return
    setPhase("out")
    const t = setTimeout(() => {
      setDisplayIndex(index)
      setPhase("in")
    }, 240)
    return () => clearTimeout(t)
  }, [index, displayIndex])

  const isDisplayReview = displayIndex === REVIEW_INDEX
  const q = questions[displayIndex]

  const value = useMemo(() => (q ? (answers[q.id] ?? defaultValue(q)) : ""), [answers, q])

  const sourceLogoStorageId = useMemo(() => {
    if (q?.kind !== "color" || !q.sourceAnswerId) return null
    const src = answers[q.sourceAnswerId]
    if (!Array.isArray(src) || src.length === 0) return null
    const first = src[0] as UploadedFile | string
    return typeof first === "string" ? null : (first?.storageId ?? null)
  }, [answers, q])

  const sourceLogoUrl = useQuery(
    api.files.getUrl,
    sourceLogoStorageId ? { storageId: sourceLogoStorageId as Id<"_storage"> } : "skip",
  )

  const [suggested, setSuggested] = useState<string[]>([])
  useEffect(() => {
    if (!sourceLogoUrl) {
      setSuggested([])
      return
    }
    let cancelled = false
    extractPalette(sourceLogoUrl)
      .then((p) => {
        if (!cancelled) setSuggested(p)
      })
      .catch(() => {
        if (!cancelled) setSuggested([])
      })
    return () => {
      cancelled = true
    }
  }, [sourceLogoUrl])

  const { prompt, listNoun } = useMemo(() => {
    if (q?.kind === "list" && q.itemNounSource) {
      const src = answers[q.itemNounSource.answerId]
      const hit = typeof src === "string" ? q.itemNounSource.map[src] : undefined
      if (hit) return { prompt: hit.prompt, listNoun: hit.noun }
    }
    return { prompt: q?.prompt ?? "", listNoun: q?.kind === "list" ? q.itemNoun : "" }
  }, [answers, q])

  const setValue = (v: AnswerValue) =>
    setState((s) => ({ ...s, answers: { ...s.answers, [q.id]: v } }))

  const currentValue = q ? (answers[q.id] ?? defaultValue(q)) : ""
  const blockReason = isReview || !q ? null : incompleteReason(q, currentValue)
  const canAdvance = isReview || (!blockReason && (!q?.required || !isEmpty(currentValue)))

  const next = () => {
    if (phase === "out" || !canAdvance) return
    if (index < REVIEW_INDEX) {
      setState((s) => {
        const nextIndex = s.index + 1
        return {
          ...s,
          index: nextIndex,
          reachedReview: s.reachedReview || nextIndex === REVIEW_INDEX,
        }
      })
    } else {
      submit()
    }
  }

  const prev = () => {
    if (phase === "out") return
    if (index > 0) setState((s) => ({ ...s, index: s.index - 1 }))
  }

  const submit = async () => {
    try {
      const known = new Set([...questions.map((q) => q.id), ...companionIds])
      const filtered = Object.fromEntries(Object.entries(answers).filter(([k]) => known.has(k)))
      await submitMutation({
        ...filtered,
        submittedAt: new Date().toISOString(),
      })
      localStorage.removeItem(STORAGE_KEY)
      setSubmitState({ kind: "success" })
    } catch (e) {
      console.error("[submit]", e)
      setSubmitState({ kind: "error" })
    }
  }

  if (screen === "landing") {
    return (
      <LandingPage
        hasProgress={hasAnyProgress(answers, index)}
        onContinue={() => setScreen("questionnaire")}
        onStartNew={() => {
          localStorage.removeItem(STORAGE_KEY)
          setState({ answers: {}, index: 0, reachedReview: false })
          setActiveVibe("")
          setScreen("questionnaire")
        }}
      />
    )
  }

  if (submitState.kind === "success") {
    return (
      <main className="flex min-h-screen">
        <div className="flex w-full flex-col justify-center px-8 py-16 lg:w-1/2 lg:px-16">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
            <h1 className="text-4xl font-light tracking-tight sm:text-5xl">Thank you.</h1>
            <p className="max-w-sm text-base leading-relaxed font-light text-muted">
              Our team will review everything you've shared and start making preparations. We'll be
              in touch shortly to set up a meeting where we can align on the details, fill any gaps,
              and get the project moving.
            </p>
            <div className="font-mono text-xs tracking-widest text-muted uppercase">
              You'll hear from us soon.
            </div>
          </div>
        </div>
        <aside className="hidden items-center justify-center border-l border-rule lg:flex lg:w-1/2">
          <div className="flex h-full w-full items-center justify-center p-8">
            <GThankYou />
          </div>
        </aside>
      </main>
    )
  }

  if (submitState.kind === "error") {
    return (
      <main className="flex min-h-screen">
        <div className="flex flex-1 flex-col justify-center px-8 py-16 lg:px-16">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
            <div className="font-mono text-xs tracking-widest text-muted uppercase">
              Something went wrong
            </div>
            <h1 className="text-4xl font-light tracking-tight sm:text-5xl">
              We couldn't build your preview.
            </h1>
            <p className="max-w-md text-sm text-muted">
              Your answers are saved. Give it another try.
            </p>
            <button
              onClick={submit}
              className="group flex items-center gap-2 self-start border border-fg px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
            >
              Try again
              <ArrowRight
                size={14}
                weight="regular"
                className="transition-transform group-hover:translate-x-1"
              />
            </button>
          </div>
        </div>
      </main>
    )
  }

  const activeSection = isDisplayReview ? null : q?.section
  const sectionProgress = sections.map((section) => {
    const idxs = questions.flatMap((qq, i) => (qq.section === section.id ? [i] : []))
    const done = isDisplayReview ? idxs.length : idxs.filter((i) => i < displayIndex).length
    return { ...section, fraction: done / idxs.length, count: idxs.length }
  })
  const sectionNumber = sections.findIndex((section) => section.id === activeSection)

  return (
    <main className="flex min-h-screen flex-col">
      <div className="flex flex-1">
        {/* Left: question content */}
        <section className="flex w-full flex-col lg:w-1/2">
          <div className="flex flex-1 flex-col justify-center">
            <div className="mx-auto w-full max-w-xl px-8 py-16 sm:px-10">
              <div
                key={isDisplayReview ? "__review__" : q.id}
                className={`flex flex-col gap-8 ${phase === "out" ? "animate-question-out" : "animate-question-in"}`}
              >
                <h1 className="text-4xl font-light tracking-tight sm:text-5xl">
                  {isDisplayReview ? "Review your answers." : prompt}
                </h1>
                {!isDisplayReview && q.hint ? (
                  <p className="-mt-4 max-w-lg text-sm leading-relaxed font-light text-muted">
                    {q.hint}
                  </p>
                ) : null}

                {isDisplayReview ? (
                  <ReviewSummary
                    answers={answers}
                    onEdit={(i) => setState((s) => ({ ...s, index: i }))}
                  />
                ) : (
                  <Field
                    q={q}
                    value={value}
                    setValue={setValue}
                    onSubmit={next}
                    suggested={suggested}
                    listNoun={listNoun}
                    onVibeInteract={setActiveVibe}
                    answers={answers}
                    setAnswer={(id, v) =>
                      setState((s) => ({ ...s, answers: { ...s.answers, [id]: v } }))
                    }
                  />
                )}

                {blockReason ? (
                  <p className="font-mono text-xs tracking-widest text-muted uppercase">
                    {blockReason}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {index === 0 ? (
                    <button
                      onClick={() => setScreen("landing")}
                      className="group flex items-center gap-2 border border-fg px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
                    >
                      <ArrowLeft
                        size={14}
                        weight="regular"
                        className="transition-transform group-hover:-translate-x-1"
                      />
                      Landing
                    </button>
                  ) : (
                    <button
                      onClick={prev}
                      className="group flex items-center gap-2 border border-fg px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
                    >
                      <ArrowLeft
                        size={14}
                        weight="regular"
                        className="transition-transform group-hover:-translate-x-1"
                      />
                      Back
                    </button>
                  )}
                  <button
                    onClick={next}
                    disabled={!canAdvance}
                    className="group flex items-center gap-2 border border-fg px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg disabled:pointer-events-none disabled:border-fg/40 disabled:text-fg/45"
                  >
                    {isReview ? "Submit" : "Next"}
                    <ArrowRight
                      size={14}
                      weight="regular"
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </button>
                  {!isReview && reachedReview ? (
                    <button
                      onClick={() => setState((state) => ({ ...state, index: REVIEW_INDEX }))}
                      className="group flex items-center gap-2 border border-fg px-4 py-3 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
                    >
                      Back to review
                      <ArrowRight
                        size={14}
                        weight="regular"
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right: motion graphic */}
        <aside className="hidden items-center justify-center border-l border-rule lg:flex lg:w-1/2">
          <div
            key={isDisplayReview ? "__review__" : q?.id}
            className={`flex h-full w-full items-center justify-center p-8 ${phase === "out" ? "animate-graphic-out" : "animate-graphic-in"}`}
          >
            <QuestionGraphic
              index={displayIndex}
              questionId={q?.id}
              isReview={isDisplayReview}
              selection={q?.id === "vibe" && Array.isArray(value) ? (value as string[]) : undefined}
              activeVibe={q?.id === "vibe" ? activeVibe : undefined}
            />
          </div>
        </aside>
      </div>

      {/* Progress through the parts */}
      <div
        className="grid gap-px border-t border-rule"
        style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}
      >
        {sectionProgress.map((section, i) => (
          <div key={section.id} className="flex flex-col gap-2 px-4 pt-3 pb-4 sm:px-8">
            <span
              className={`font-mono text-xs tracking-widest uppercase transition-colors ${
                section.id === activeSection ||
                (isDisplayReview && i === sections.length - 1) ||
                sectionNumber === -1
                  ? "text-fg"
                  : "text-muted"
              }`}
            >
              {i + 1}. {section.title}
            </span>
            <div className="relative h-px w-full bg-rule">
              <div
                className="absolute inset-y-0 left-0 bg-fg transition-[width] duration-700 ease-out"
                style={{ width: `${section.fraction * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}

function Field({
  q,
  value,
  setValue,
  onSubmit,
  suggested,
  listNoun,
  onVibeInteract,
  answers,
  setAnswer,
}: {
  answers: Answers
  setAnswer: (id: string, v: AnswerValue) => void
  q: (typeof questions)[number]
  value: AnswerValue
  setValue: (v: AnswerValue) => void
  onSubmit: () => void
  suggested: string[]
  listNoun: string
  onVibeInteract: (vibe: string) => void
}) {
  switch (q.kind) {
    case "short_text":
      return <ShortText q={q} value={value as string} onChange={setValue} onSubmit={onSubmit} />
    case "long_text":
      return <LongText q={q} value={value as string} onChange={setValue} onSubmit={onSubmit} />
    case "color":
      return (
        <ColorField q={q} value={value as string[]} onChange={setValue} suggested={suggested} />
      )
    case "file_upload":
      return (
        <FileUpload
          q={q}
          value={value as any}
          onChange={setValue}
          companionValue={q.companion ? (answers[q.companion.id] as string | undefined) : undefined}
          onCompanionChange={q.companion ? (v) => setAnswer(q.companion!.id, v) : undefined}
        />
      )
    case "details":
      return <DetailsField q={q} value={value as DetailsValue} onChange={setValue} />
    case "asset_groups":
      return <AssetGroupsField q={q} value={value as AssetGroup[]} onChange={setValue} />
    case "brand_colors":
      return <BrandColorsField q={q} value={value as BrandColor[]} onChange={setValue} />
    case "single_select":
      return <SingleSelect q={q} value={value as string} onChange={setValue} />
    case "multi_select":
      return (
        <MultiSelect
          q={q}
          value={value as string[]}
          onChange={setValue}
          onOptionInteract={q.id === "vibe" ? onVibeInteract : undefined}
        />
      )
    case "range":
      return <RangeSlider q={q} value={value as [number, number]} onChange={setValue} />
    case "list":
      return <ListField q={q} value={value as ListItem[]} onChange={setValue} noun={listNoun} />
    case "offerings":
      return <OfferingsField q={q} value={value as Offering[]} onChange={setValue} />
    case "feature_select":
      return <FeatureSelect q={q} value={value as FeatureChoice[]} onChange={setValue} />
    case "links":
      return <LinksField q={q} value={value as LinksValue} onChange={setValue} />
  }
}

function formatAnswer(q: Question, value: AnswerValue): string {
  if (value === undefined || value === null) return ""
  switch (q.kind) {
    case "short_text":
    case "long_text": {
      const s = value as string
      return s.startsWith("other:") ? s.slice("other:".length) : s
    }
    case "single_select": {
      const s = value as string
      if (s.startsWith("other:")) return s.slice("other:".length) || "Other"
      const hit = q.options.find((o) => o.value === s)
      return hit?.label ?? s
    }
    case "multi_select": {
      const arr = value as string[]
      return arr
        .map((v) => {
          if (v.startsWith("other:")) return v.slice("other:".length) || "Other"
          return q.options.find((o) => o.value === v)?.label ?? v
        })
        .join(", ")
    }
    case "feature_select": {
      const arr = value as FeatureChoice[]
      return arr
        .map((c) => {
          const base =
            c.value === "custom"
              ? (c.label?.trim() ?? "")
              : (q.options.find((o) => o.value === c.value)?.label ?? c.value)
          if (!base) return ""
          return c.note?.trim() ? `${base} — ${c.note.trim()}` : base
        })
        .filter(Boolean)
        .join(", ")
    }
    case "color":
      return (value as string[]).join(", ")
    case "range": {
      const [lo, hi] = value as [number, number]
      if (q.format === "currency") return `$${lo.toLocaleString()} – $${hi.toLocaleString()}`
      return `${lo} – ${hi}`
    }
    case "file_upload": {
      const files = value as UploadedFile[]
      if (files.length === 0) return ""
      return files.map((f) => f.name).join(", ")
    }
    case "list": {
      const items = value as ListItem[]
      return items
        .map((i) => i.name)
        .filter(Boolean)
        .join(", ")
    }
    case "offerings": {
      const items = value as Offering[]
      return items
        .filter((i) => i.name.trim() !== "")
        .map((i) => `${i.name} (${i.kind})`)
        .join(", ")
    }
    case "details": {
      const d = value as DetailsValue
      return q.fields
        .filter((f) => d[f.key]?.trim())
        .map((f) => `${f.label}: ${d[f.key]}`)
        .join(" · ")
    }
    case "asset_groups":
      return (value as AssetGroup[]).map((g) => g.title).join(", ")
    case "brand_colors":
      return (value as BrandColor[]).map((c) => c.name).join(", ")
    case "links": {
      const lv = value as LinksValue
      const links = lv.links.filter((l) => l.trim() !== "")
      const parts: string[] = []
      if (links.length) parts.push(links.join(", "))
      if (lv.files.length) parts.push(`${lv.files.length} file${lv.files.length === 1 ? "" : "s"}`)
      return parts.join(" · ")
    }
  }
}

function ReviewSummary({ answers, onEdit }: { answers: Answers; onEdit: (index: number) => void }) {
  return (
    <div className="flex flex-col gap-10">
      {sections.map((section, sectionIndex) => (
        <div key={section.id} className="flex flex-col gap-3">
          <h2 className="text-xl font-light tracking-tight">
            {sectionIndex + 1}. {section.title}
          </h2>
          <div className="flex flex-col divide-y divide-rule border-t border-b border-rule">
            {questions.map((q, i) => {
              if (q.section !== section.id) return null
              const raw = answers[q.id]
              const v = raw === undefined ? defaultValue(q) : raw
              const formatted = formatAnswer(q, v)
              const companion =
                q.kind === "file_upload" && q.companion
                  ? ((answers[q.companion.id] as string | undefined) ?? "").trim()
                  : ""
              const empty = (isEmpty(v) || formatted === "") && !companion
              return (
                <div key={q.id} className="group flex items-start gap-4 px-4 py-4">
                  <span className="w-8 shrink-0 font-mono text-xs tracking-widest text-muted uppercase">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <span className="font-mono text-xs tracking-widest text-muted uppercase">
                      {q.prompt}
                    </span>
                    {empty ? (
                      <span className="text-base font-light tracking-tight text-muted italic">
                        —
                      </span>
                    ) : (
                      <>
                        {companion ? (
                          <span className="text-base font-light tracking-tight text-fg">
                            {companion}
                          </span>
                        ) : null}
                        {!isEmpty(v) ? (
                          <ReviewAnswer q={q} value={v} formatted={formatted} />
                        ) : null}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onEdit(i)}
                    className="shrink-0 border border-fg px-3 py-2 font-mono text-xs tracking-widest text-fg uppercase transition-colors hover:bg-fg hover:text-bg"
                  >
                    Edit
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function ReviewAnswer({
  q,
  value,
  formatted,
}: {
  q: Question
  value: AnswerValue
  formatted: string
}) {
  if (q.kind === "color") {
    return (
      <div className="flex flex-wrap gap-3">
        {(value as string[]).map((color, index) => (
          <div key={color} className="flex items-center gap-2">
            <span
              className="h-8 w-8 shrink-0 border border-rule"
              style={{ backgroundColor: color }}
            />
            <span className="font-mono text-xs tracking-widest text-muted uppercase">
              {["Primary", "Secondary", "Tertiary", "Accent"][index]} · {color}
            </span>
          </div>
        ))}
      </div>
    )
  }

  if (q.kind === "file_upload") {
    return <FileGallery files={value as UploadedFile[]} />
  }

  if (q.kind === "brand_colors") {
    return (
      <div className="flex flex-col gap-3">
        {(value as BrandColor[]).map((c) => (
          <div key={c.id} className="flex items-start gap-3">
            <span
              className="h-8 w-8 shrink-0 border border-rule"
              style={{ backgroundColor: c.hex }}
            />
            <div className="flex flex-col gap-1">
              <span className="text-sm text-fg">
                {c.name} <span className="font-mono text-xs text-muted uppercase">{c.hex}</span>
              </span>
              <span className="text-sm font-light text-muted">{c.usage}</span>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (q.kind === "asset_groups") {
    return (
      <div className="flex flex-col gap-6">
        {(value as AssetGroup[]).map((g) => (
          <div key={g.id} className="flex flex-col gap-2">
            <span className="text-sm text-fg">{g.title}</span>
            <span className="text-sm font-light text-muted">{g.description}</span>
            <FileGallery files={g.files} />
          </div>
        ))}
      </div>
    )
  }

  if (q.kind === "details") {
    const d = value as DetailsValue
    return (
      <div className="flex flex-col gap-2">
        {q.fields
          .filter((f) => d[f.key]?.trim())
          .map((f) => (
            <div key={f.key} className="flex flex-col">
              <span className="font-mono text-xs tracking-widest text-muted uppercase">
                {f.label}
              </span>
              <span className="text-sm font-light whitespace-pre-wrap text-fg">{d[f.key]}</span>
            </div>
          ))}
      </div>
    )
  }

  if (q.kind === "links") {
    const linkValue = value as LinksValue
    const links = linkValue.links.filter((link) => link.trim())
    return (
      <div className="flex flex-col gap-4">
        {links.length > 0 ? (
          <div className="flex flex-col gap-2">
            {linkValue.links.map((link, i) =>
              link.trim() ? (
                <div key={i} className="flex flex-col gap-1">
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-sm font-light text-fg underline decoration-rule underline-offset-4 hover:decoration-fg"
                  >
                    {link}
                  </a>
                  {linkValue.notes?.[i]?.trim() ? (
                    <span className="text-sm font-light text-muted">{linkValue.notes[i]}</span>
                  ) : null}
                </div>
              ) : null,
            )}
          </div>
        ) : null}
        <FileGallery files={linkValue.files} />
      </div>
    )
  }

  if (q.kind === "feature_select") {
    const choices = (value as FeatureChoice[]).filter((c) =>
      c.value === "custom" ? Boolean(c.label?.trim() || c.note?.trim()) : true,
    )
    return (
      <div className="flex flex-col gap-3">
        {choices.map((c, i) => {
          const label =
            c.value === "custom"
              ? c.label?.trim() || "Custom"
              : (q.options.find((o) => o.value === c.value)?.label ?? c.value)
          return (
            <div key={c.id ?? `${c.value}-${i}`} className="flex flex-col gap-1">
              <span className="text-base font-light tracking-tight text-fg">{label}</span>
              {c.note?.trim() ? (
                <span className="text-sm font-light text-muted">{c.note.trim()}</span>
              ) : null}
            </div>
          )
        })}
      </div>
    )
  }

  return <span className="text-base font-light tracking-tight text-fg">{formatted}</span>
}

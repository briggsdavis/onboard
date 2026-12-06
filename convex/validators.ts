import { v } from "convex/values"

const uploadedFile = v.object({
  key: v.string(),
  name: v.string(),
  label: v.optional(v.string()),
  type: v.string(),
  size: v.number(),
  storageId: v.string(),
})

const offering = v.object({
  id: v.string(),
  name: v.string(),
  description: v.string(),
  kind: v.union(v.literal("service"), v.literal("product")),
})

const linksValue = v.object({
  links: v.array(v.string()),
  notes: v.optional(v.array(v.string())),
  files: v.array(uploadedFile),
})

const assetGroup = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  files: v.array(uploadedFile),
})

const brandColor = v.object({
  id: v.string(),
  hex: v.string(),
  name: v.string(),
  usage: v.string(),
})

// A chosen feature/visual element, with an optional free-text note. Custom
// entries use value "custom" and carry their text in `label`.
const featureChoice = v.object({
  value: v.string(),
  id: v.optional(v.string()),
  label: v.optional(v.string()),
  note: v.optional(v.string()),
})

// Older submissions stored logos as a flat file list and colors as bare hex
// strings, so both shapes stay valid.
export const submissionFields = {
  business_name: v.optional(v.string()),
  offerings: v.optional(v.array(offering)),
  audience: v.optional(v.string()),
  competitors: v.optional(linksValue),
  contact: v.optional(v.record(v.string(), v.string())),
  existing_site: v.optional(v.record(v.string(), v.string())),
  branding_amount: v.optional(v.string()),
  logo: v.optional(v.union(v.array(assetGroup), v.array(uploadedFile))),
  colors: v.optional(v.union(v.array(brandColor), v.array(v.string()))),
  fonts: v.optional(v.array(assetGroup)),
  vibe: v.optional(v.array(v.string())),
  imagery: v.optional(v.array(uploadedFile)),
  images: v.optional(v.array(uploadedFile)),
  images_description: v.optional(v.string()),
  inspiration: v.optional(linksValue),
  // Older submissions stored these as a flat string[]; both shapes stay valid.
  visual_elements: v.optional(v.union(v.array(featureChoice), v.array(v.string()))),
  pages: v.optional(v.array(v.string())),
  features: v.optional(v.union(v.array(featureChoice), v.array(v.string()))),
  budget: v.optional(v.array(v.number())),
  deadline: v.optional(v.string()),
  deadline_hard: v.optional(v.string()),
  notes: v.optional(v.string()),
  questions_for_us: v.optional(v.string()),
  submittedAt: v.string(),
}

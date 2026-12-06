export type SectionId = "company" | "branding" | "visual" | "extras"

export const sections: { id: SectionId; title: string }[] = [
  { id: "company", title: "Company" },
  { id: "branding", title: "Branding" },
  { id: "visual", title: "Visual elements" },
  { id: "extras", title: "Add-ons" },
]

type Base = { section: SectionId }

export type Question = Base &
  (
    | {
        id: string
        kind: "short_text"
        prompt: string
        hint?: string
        placeholder?: string
        required?: boolean
      }
    | {
        id: string
        kind: "long_text"
        prompt: string
        hint?: string
        placeholder?: string
        required?: boolean
      }
    | {
        id: string
        kind: "color"
        prompt: string
        hint?: string
        max?: number
        required?: boolean
        sourceAnswerId?: string
      }
    | {
        id: string
        kind: "file_upload"
        prompt: string
        hint?: string
        multiple?: boolean
        maxFiles?: number
        editableLabels?: boolean
        accept?: string
        companion?: { id: string; placeholder: string }
        required?: boolean
      }
    | {
        id: string
        kind: "single_select"
        prompt: string
        hint?: string
        options: { value: string; label: string; blurb?: string }[]
        allowOther?: { label: string; placeholder?: string }
        required?: boolean
      }
    | {
        id: string
        kind: "multi_select"
        prompt: string
        hint?: string
        options: { value: string; label: string; blurb?: string }[]
        allowOther?: { label: string; placeholder?: string }
        max?: number
        clashes?: [string, string][]
        required?: boolean
      }
    | {
        id: string
        kind: "feature_select"
        prompt: string
        hint?: string
        /** Each option carries a one-sentence, plain-language explanation shown on demand. */
        options: { value: string; label: string; blurb: string }[]
        allowOther?: { label: string; placeholder?: string }
        /** Placeholder for the per-option description box shown once an option is picked. */
        notePlaceholder: string
        required?: boolean
      }
    | {
        id: string
        kind: "range"
        prompt: string
        hint?: string
        min: number
        max: number
        step: number
        format?: "currency"
        required?: boolean
      }
    | {
        id: string
        kind: "list"
        prompt: string
        hint?: string
        itemNoun: string
        itemNounSource?: { answerId: string; map: Record<string, { prompt: string; noun: string }> }
        required?: boolean
      }
    | {
        id: string
        kind: "offerings"
        prompt: string
        hint?: string
        required?: boolean
      }
    | {
        id: string
        kind: "links"
        prompt: string
        hint?: string
        placeholder?: string
        uploads?: { hint?: string; accept?: string }
        notes?: { placeholder: string; required?: boolean }
        required?: boolean
      }
    | {
        id: string
        kind: "details"
        prompt: string
        hint?: string
        fields: { key: string; label: string; placeholder?: string; multiline?: boolean }[]
        required?: boolean
      }
    | {
        id: string
        kind: "asset_groups"
        prompt: string
        hint?: string
        noun: string
        titleLabel: string
        titlePlaceholder: string
        descriptionLabel: string
        descriptionPlaceholder: string
        filesLabel: string
        accept?: string
        previewFont?: boolean
        required?: boolean
      }
    | {
        id: string
        kind: "brand_colors"
        prompt: string
        hint?: string
        required?: boolean
      }
  )

export type UploadedFile = {
  key: string
  name: string
  label?: string
  type: string
  size: number
  storageId: string
}

export type RangeValue = [number, number]

export type ListItem = { id: string; name: string; description: string }

export type Offering = {
  id: string
  name: string
  description: string
  kind: "service" | "product"
}

export type LinksValue = {
  links: string[]
  notes?: string[]
  files: UploadedFile[]
}

export type DetailsValue = Record<string, string>

export type AssetGroup = {
  id: string
  title: string
  description: string
  files: UploadedFile[]
}

export type BrandColor = { id: string; hex: string; name: string; usage: string }

/**
 * One chosen feature (functional or visual). `value` is the option's value, or
 * "custom" for a user-added one (with the typed text in `label`). `note` is the
 * optional free-text description the client can add for that choice.
 */
export type FeatureChoice = { value: string; id?: string; label?: string; note?: string }

export const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function isGroupComplete(g: AssetGroup) {
  return g.title.trim() !== "" && g.description.trim() !== "" && g.files.length > 0
}

export function isColorComplete(c: BrandColor) {
  return HEX_RE.test(c.hex) && c.name.trim() !== "" && c.usage.trim() !== ""
}

export type AnswerValue =
  | string
  | string[]
  | UploadedFile[]
  | RangeValue
  | ListItem[]
  | Offering[]
  | LinksValue
  | DetailsValue
  | AssetGroup[]
  | BrandColor[]
  | FeatureChoice[]

export type Answers = Record<string, AnswerValue>

export const questions: Question[] = [
  // ── Part 1: Company ──
  {
    section: "company",
    id: "business_name",
    kind: "short_text",
    prompt: "What is the name of your business?",
    hint: "The name as you'd want it to appear on the site.",
    placeholder: "e.g. Cedar & Stone",
    required: true,
  },
  {
    section: "company",
    id: "offerings",
    kind: "offerings",
    prompt: "What do you sell?",
    hint: "Add each service or product. A name, optional description, and whether it's a service or a product.",
    required: true,
  },
  {
    section: "company",
    id: "audience",
    kind: "short_text",
    prompt: "Who is it for?",
    hint: "Who has the problem you solve, where they are, and any traits that shape the site.",
    placeholder: "e.g. independent restaurant owners",
  },
  {
    section: "company",
    id: "competitors",
    kind: "links",
    prompt: "Who are your competitors?",
    hint: "Add each competitor's site and what you'd do differently. Every link needs a note.",
    placeholder: "https://…",
    notes: {
      placeholder: "What do they do better, or what do you want to do differently?",
      required: true,
    },
  },
  {
    section: "company",
    id: "contact",
    kind: "details",
    prompt: "How can customers reach you?",
    hint: "What should appear on the site. Leave blank anything that doesn't apply.",
    fields: [
      { key: "email", label: "Public email", placeholder: "hello@yourbusiness.com" },
      { key: "phone", label: "Phone", placeholder: "(555) 123-4567" },
      {
        key: "address",
        label: "Address or service area",
        placeholder: "123 Main St, or 'Greater Austin'",
      },
      { key: "hours", label: "Hours", placeholder: "Mon–Fri 9–5", multiline: true },
      {
        key: "socials",
        label: "Social handles",
        placeholder: "@yourbusiness on Instagram…",
        multiline: true,
      },
    ],
  },
  {
    section: "company",
    id: "existing_site",
    kind: "details",
    prompt: "Do you have a website or domain already?",
    hint: "Only if you have one. Skip this if you're starting fresh.",
    fields: [
      { key: "url", label: "Current website", placeholder: "https://…" },
      {
        key: "registrar",
        label: "Where is the domain registered?",
        placeholder: "e.g. GoDaddy, Squarespace, Namecheap",
      },
      {
        key: "access",
        label: "Can you give us access?",
        placeholder: "e.g. yes, or 'need to find the login'",
      },
    ],
  },

  // ── Part 2: Branding ──
  {
    section: "branding",
    id: "branding_amount",
    kind: "single_select",
    prompt: "How much branding do you already have?",
    hint: "Be honest. If you have nothing, skip the next few steps and we'll propose a direction.",
    options: [
      { value: "none", label: "Nothing at all", blurb: "Starting from scratch." },
      { value: "logo_only", label: "Just a logo" },
      { value: "basic", label: "Some basic ideas", blurb: "Colors, a font, a vague direction." },
      { value: "full_kit", label: "Full brand kit", blurb: "Guidelines, assets, the works." },
    ],
    allowOther: { label: "Other", placeholder: "Describe what you have…" },
  },
  {
    section: "branding",
    id: "logo",
    kind: "asset_groups",
    prompt: "Upload your logos.",
    hint: "Group logos by type. Give each group a title, its files (every color or size of that logo), and where it's used. Skip this if you don't have a logo.",
    noun: "logo type",
    titleLabel: "Logo type",
    titlePlaceholder: "e.g. Primary, Icon, Wordmark",
    descriptionLabel: "Where it's used",
    descriptionPlaceholder: "e.g. Site header and anywhere the full logo fits",
    filesLabel: "Files: SVG or vector first, then PNG",
    accept: "image/*,.svg,.ai,.eps,.pdf",
  },
  {
    section: "branding",
    id: "colors",
    kind: "brand_colors",
    prompt: "What are your brand colors?",
    hint: "Add every brand color with its hex code, a name, and where it's used. Skip this if you don't have colors yet.",
  },
  {
    section: "branding",
    id: "fonts",
    kind: "asset_groups",
    prompt: "What fonts do you use?",
    hint: "Add each font with its files, its name, and where it's used. Skip this if you don't have fonts yet.",
    noun: "font",
    titleLabel: "Font name",
    titlePlaceholder: "e.g. Inter",
    descriptionLabel: "Where it's used",
    descriptionPlaceholder: "e.g. Headings H1–H2",
    filesLabel: "Font files: OTF, TTF, WOFF, or WOFF2",
    accept: ".otf,.ttf,.woff,.woff2",
    previewFont: true,
  },
  {
    section: "branding",
    id: "vibe",
    kind: "multi_select",
    prompt: "Pick a vibe.",
    hint: "Choose up to 3. We'll blend them into something that feels like you.",
    options: [
      {
        value: "editorial",
        label: "Editorial",
        blurb: "Serif type, calm whitespace, magazine-like.",
      },
      { value: "brutalist", label: "Brutalist", blurb: "Raw, mono, unapologetic grids." },
      { value: "playful", label: "Playful", blurb: "Color, motion, rounded forms." },
      { value: "luxury", label: "Luxury", blurb: "Restrained, dark, gilded accents." },
      { value: "organic", label: "Organic", blurb: "Earthy palette, soft shapes." },
      { value: "technical", label: "Technical", blurb: "Dense, precise, schematic." },
    ],
    max: 3,
    clashes: [
      ["organic", "luxury"],
      ["organic", "brutalist"],
      ["organic", "technical"],
      ["playful", "luxury"],
      ["playful", "technical"],
      ["brutalist", "luxury"],
      ["editorial", "playful"],
    ],
    allowOther: { label: "Custom vibe", placeholder: "Describe your vibe…" },
    required: true,
  },
  {
    section: "branding",
    id: "imagery",
    kind: "file_upload",
    prompt: "Do you have brand guidelines or other brand assets?",
    hint: "Brand guideline PDFs, style guides, icon sets, patterns: anything that defines your brand. Skip this if you don't have any.",
    multiple: true,
  },
  {
    section: "branding",
    id: "images",
    kind: "file_upload",
    prompt: "What imagery should we use?",
    hint: "Upload photos you'd like used, describe the kind of imagery you want, or both.",
    multiple: true,
    accept: "image/*",
    companion: {
      id: "images_description",
      placeholder: "e.g. Candid, warm, natural light, real people rather than stock",
    },
  },
  {
    section: "branding",
    id: "inspiration",
    kind: "links",
    prompt: "Sites you like?",
    hint: "Add links one at a time, with an optional note on what you like. Drop in screenshots too.",
    placeholder: "https://…",
    notes: { placeholder: "What do you like about it? (optional)" },
    uploads: { hint: "Screenshots of sites you like", accept: "image/*" },
  },

  // ── Part 3: Visual elements ──
  {
    section: "visual",
    id: "visual_elements",
    kind: "feature_select",
    prompt: "Any standout visual elements?",
    hint: 'Optional touches that go beyond a standard website. Tap a "What\'s this?" to see what each one means, and add a note if you have something specific in mind.',
    notePlaceholder: "Anything specific in mind for this? The more you tell us, the better.",
    options: [
      {
        value: "three_d",
        label: "3D objects",
        blurb:
          "Objects people can spin and view from any angle, like holding a product in their hand.",
      },
      {
        value: "hover_rich",
        label: "Rich hover interactions",
        blurb:
          "Eye-catching effects when the mouse moves over something, far more involved than a button just changing color.",
      },
      {
        value: "scroll_complex",
        label: "Complex scroll animations",
        blurb:
          "Animations that play and build as you scroll down the page, like a story unfolding.",
      },
      {
        value: "parallax",
        label: "Parallax depth",
        blurb:
          "Background and foreground move at different speeds as you scroll, giving a sense of depth.",
      },
      {
        value: "custom_cursor",
        label: "Custom cursor",
        blurb: "A one-of-a-kind mouse pointer that reacts as it moves across the page.",
      },
      {
        value: "page_transitions",
        label: "Animated page transitions",
        blurb: "Pages fade or slide into each other smoothly instead of switching instantly.",
      },
      {
        value: "kinetic_type",
        label: "Kinetic typography",
        blurb: "Text that moves, grows, or animates to grab attention.",
      },
      {
        value: "webgl_bg",
        label: "Rich moving backgrounds",
        blurb: "Backgrounds with flowing color and light that gently move on their own.",
      },
      {
        value: "particles",
        label: "Particle & generative effects",
        blurb: "Little floating shapes that react to the mouse and movement.",
      },
      {
        value: "scrollytelling",
        label: "Pinned storytelling sections",
        blurb:
          "A section that stays put while its content animates, great for telling a step-by-step story.",
      },
      {
        value: "micro",
        label: "Micro-interactions",
        blurb: "Small, satisfying touches when you click or tap, so the site feels responsive.",
      },
      {
        value: "preloader",
        label: "Animated intro / preloader",
        blurb: "A short branded animation that greets people the first time the page loads.",
      },
      {
        value: "video_bg",
        label: "Video & motion backgrounds",
        blurb: "A looping video playing quietly behind a section to set the mood.",
      },
    ],
    allowOther: { label: "Add your own", placeholder: "Describe the visual element…" },
  },

  // ── Part 4: Add-ons ──
  {
    section: "extras",
    id: "pages",
    kind: "multi_select",
    prompt: "Which pages do you need?",
    hint: "Choose every page visitors will need, including any custom pages.",
    options: [
      { value: "home", label: "Home" },
      { value: "about", label: "About" },
      { value: "work", label: "Work / Portfolio" },
      { value: "shop", label: "Shop" },
      { value: "blog", label: "Journal / Blog" },
      { value: "contact", label: "Contact" },
      { value: "booking", label: "Booking" },
      { value: "menu", label: "Menu" },
    ],
    allowOther: { label: "Other", placeholder: "Describe the page…" },
    required: true,
  },
  {
    section: "extras",
    id: "features",
    kind: "feature_select",
    prompt: "Which features matter?",
    hint: "Pick everything the site should do now or soon. Tap a feature's \"What's this?\" for a plain-English explanation, and add a note on anything you have specific plans for.",
    notePlaceholder: "Anything specific in mind for this? The more you tell us, the better.",
    options: [
      {
        value: "newsletter",
        label: "Newsletter signup",
        blurb: "A box where visitors drop their email so you can send them updates later.",
      },
      {
        value: "email_marketing",
        label: "Email marketing integration",
        blurb:
          "Connects the site to your email tool so new signups land straight in your mailing list.",
      },
      {
        value: "stylized_emails",
        label: "Stylized emails",
        blurb:
          "The emails you send (receipts, confirmations, newsletters) arrive dressed in your brand's colors and logo instead of plain text.",
      },
      {
        value: "cms",
        label: "CMS so you can edit",
        blurb:
          "A simple dashboard that lets you change text and images yourself, no developer needed.",
      },
      {
        value: "ecom",
        label: "E-commerce",
        blurb: "Sell products online with a cart and a checkout that takes payment.",
      },
      {
        value: "order_tracking",
        label: "Order tracking system",
        blurb: "Lets customers check where their order is after they buy.",
      },
      {
        value: "booking",
        label: "Booking / scheduling",
        blurb: "Lets people book a time or appointment right on the site.",
      },
      {
        value: "catering",
        label: "Catering system",
        blurb: "Lets customers request catering for an event and give you the details you need.",
      },
      {
        value: "ticketing",
        label: "Ticketing system",
        blurb: "Sell or hand out tickets for events, with a limit on how many are available.",
      },
      {
        value: "contact_form",
        label: "Contact form",
        blurb: "A form visitors fill in to message you without opening their own email.",
      },
      {
        value: "announcement_bar",
        label: "Announcement bar",
        blurb: "A thin strip across the top of the site for a timely message or promo.",
      },
      {
        value: "popup",
        label: "Pop-up",
        blurb:
          "A small window that appears over the page to highlight an offer or ask for an email.",
      },
      {
        value: "i18n",
        label: "Multiple languages",
        blurb: "Shows the site in more than one language so visitors can pick their own.",
      },
      {
        value: "search",
        label: "Search",
        blurb: "A search box so visitors can quickly find what they're looking for.",
      },
      {
        value: "auth",
        label: "Login / accounts",
        blurb: "Lets customers create an account and log in to see their own information.",
      },
      {
        value: "analytics",
        label: "Analytics",
        blurb: "Tracks how many people visit and what they do, so you can see what's working.",
      },
      {
        value: "reviews",
        label: "Reviews & testimonials",
        blurb: "Shows customer ratings and quotes to build trust with new visitors.",
      },
    ],
    allowOther: { label: "Add your own", placeholder: "Describe the feature…" },
  },
  {
    section: "extras",
    id: "budget",
    kind: "range",
    prompt: "What's your budget?",
    hint: "Drag the handles to set a range.",
    min: 1000,
    max: 10000,
    step: 500,
    format: "currency",
  },
  {
    section: "extras",
    id: "deadline",
    kind: "short_text",
    prompt: "Any deadline?",
    hint: "A launch date, an event, or 'whenever'.",
    placeholder: "e.g. before March",
  },
  {
    section: "extras",
    id: "deadline_hard",
    kind: "single_select",
    prompt: "Is that a hard deadline?",
    hint: "Hard means the site has to be live by then, no exceptions.",
    options: [
      {
        value: "hard",
        label: "Yes, hard deadline",
        blurb: "Tied to a launch, event, or commitment.",
      },
      { value: "flexible", label: "No, it's flexible", blurb: "A target, not a must." },
    ],
  },
  {
    section: "extras",
    id: "notes",
    kind: "long_text",
    prompt: "Anything else we should know?",
    hint: "Share must-haves, constraints, references, and anything we should avoid.",
    placeholder: "References, must-haves, things to avoid…",
  },
  {
    section: "extras",
    id: "questions_for_us",
    kind: "long_text",
    prompt: "Do you have any questions for us?",
    hint: "Anything you'd like us to address.",
    placeholder: "Ask away…",
  },
]

/** Answer ids written by a question's companion text box rather than a question of their own. */
export const companionIds = questions.flatMap((q) =>
  q.kind === "file_upload" && q.companion ? [q.companion.id] : [],
)

import { v } from "convex/values"
import { internalAction } from "./_generated/server"

// Convex provides process.env in functions; declared here for the typechecker.
declare const process: { env: Record<string, string | undefined> }

export const NOTIFY_TO = "max@socialsatisfaction.agency"

// The 13 VDVG sites, collapsed into one label when all are picked.
const VDVG_SITES = [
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

function siteLabels(sites: string[]) {
  if (!VDVG_SITES.every((site) => sites.includes(site))) return sites
  return [...sites.filter((site) => !VDVG_SITES.includes(site)), "All VDVG sites"]
}

function escape(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br>")
}

// Admin light-mode colors.
const BG = "#fafaf9"
const FG = "#0c0c0c"
const MUTED = "#6f6f6c"
const RULE = "#e2e2df"
const SANS = "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Arial, sans-serif"
const MONO = "'SFMono-Regular', Menlo, Consolas, monospace"

export type RequestEmail = {
  sites: string[]
  description: string
  location: string
  imageCount: number
  listLink?: string
  hasListFile?: boolean
}

export function renderRequestEmail(request: RequestEmail, adminUrl: string) {
  const origin = new URL(adminUrl).origin
  const label = (text: string) =>
    `<div style="font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${MUTED};margin:0 0 8px">${text}</div>`
  const block = (title: string, body: string) =>
    `<tr><td style="padding:0 0 28px">${label(title)}<div style="font-family:${SANS};font-size:16px;line-height:1.5;color:${FG};font-weight:300">${body}</div></td></tr>`
  const chips = siteLabels(request.sites)
    .map(
      (site) =>
        `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 10px;border:1px solid ${FG};font-family:${MONO};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${FG}">${escape(site)}</span>`,
    )
    .join("")
  const images =
    request.imageCount === 0
      ? "No images attached"
      : `${request.imageCount} image${request.imageCount === 1 ? "" : "s"} attached`

  const listParts = [
    request.listLink
      ? `<a href="${escape(request.listLink)}" style="color:${FG}">${escape(request.listLink)}</a>`
      : "",
    request.hasListFile
      ? "A document is attached. Open the request in the admin to download it."
      : "",
  ].filter(Boolean)
  const listBlock = listParts.length ? block("List of changes", listParts.join("<br>")) : ""

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:${BG}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG}"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 32px"><img src="${origin}/favicon.png" width="40" height="40" alt="Social Satisfaction" style="display:block;border:0"></td></tr>
<tr><td style="padding:0 0 28px;border-bottom:1px solid ${RULE}"><h1 style="margin:0;font-family:${SANS};font-size:28px;line-height:1.2;font-weight:300;color:${FG}">New change request</h1></td></tr>
<tr><td style="padding:28px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:0 0 22px">${label("Websites")}${chips}</td></tr>
${listBlock}
${request.description ? block("What should change", escape(request.description)) : ""}
${request.location ? block("Where on the site", escape(request.location)) : ""}
${block("Images", images)}
</table></td></tr>
<tr><td style="padding:4px 0 36px"><a href="${adminUrl}" style="display:inline-block;padding:14px 22px;background:${FG};color:${BG};text-decoration:none;font-family:${MONO};font-size:12px;letter-spacing:2px;text-transform:uppercase">Open change requests</a></td></tr>
<tr><td style="padding:20px 0 0;border-top:1px solid ${RULE};font-family:${SANS};font-size:12px;color:${MUTED};font-weight:300">Sent from the Social Satisfaction admin.</td></tr>
</table></td></tr></table></body></html>`

  const text = [
    "New change request",
    "",
    `Websites: ${siteLabels(request.sites).join(", ")}`,
    "",
    ...(request.listLink ? [`List of changes: ${request.listLink}`, ""] : []),
    ...(request.hasListFile
      ? ["A document with the list of changes is attached in the admin.", ""]
      : []),
    ...(request.description ? [`What should change:\n${request.description}`, ""] : []),
    ...(request.location ? [`Where on the site:\n${request.location}`, ""] : []),
    images,
    "",
    `Open change requests: ${adminUrl}`,
  ].join("\n")

  return { html, text }
}

/**
 * Emails NOTIFY_TO about a new change request. Does nothing until the
 * RESEND_API_KEY, RESEND_FROM and ADMIN_URL environment variables are set on
 * the deployment, so saving a request never depends on email.
 */
export const sendNewRequestEmail = internalAction({
  args: {
    sites: v.array(v.string()),
    description: v.string(),
    location: v.string(),
    imageCount: v.number(),
    listLink: v.optional(v.string()),
    hasListFile: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (_ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const from = process.env.RESEND_FROM
    const adminUrl = process.env.ADMIN_URL
    if (!apiKey || !from || !adminUrl) {
      console.log("Change request email skipped: RESEND_API_KEY, RESEND_FROM or ADMIN_URL not set")
      return null
    }
    const { html, text } = renderRequestEmail(args, adminUrl)
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [NOTIFY_TO],
        subject: `New change request: ${siteLabels(args.sites).join(", ")}`.slice(0, 150),
        html,
        text,
      }),
    })
    if (!res.ok) console.error(`Resend error ${res.status}: ${await res.text()}`)
    return null
  },
})

// Line icons for the admin sidebar. Each path uses pathLength="1" so the
// hover animation in index.css can fade the icon out and redraw it.

const PATHS: Record<string, string[]> = {
  submissions: ["M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", "M4 13h4l1 2h6l1-2h4"],
  access: [
    "M11 15a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0",
    "M10 12.5L19.5 3",
    "M16.5 6l3 3",
    "M14 8.5l2 2",
  ],
  requests: ["M4 20h4L19 9l-4-4L4 16z", "M13 7l4 4"],
  completed: ["M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0", "M8 12.5l2.5 2.5L16 9.5"],
  records: ["M4 20h16", "M7 16v-5", "M12 16V6", "M17 16V9"],
}

export function NavIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="nav-icon shrink-0"
    >
      {(PATHS[name] ?? []).map((d) => (
        <path key={d} d={d} pathLength={1} />
      ))}
    </svg>
  )
}

/**
 * Play the fade-and-redraw once on the icon inside `item`. It always runs to
 * the end, even if the pointer leaves; hovering again mid-animation is ignored.
 */
export function playNavIcon(item: HTMLElement) {
  const icon = item.querySelector<SVGElement>(".nav-icon")
  if (!icon || icon.classList.contains("redraw")) return
  icon.classList.add("redraw")
  const paths = icon.querySelectorAll("path")
  if (paths.length === 0 || getComputedStyle(paths[0]).animationName === "none") {
    icon.classList.remove("redraw") // reduced motion: nothing to play
    return
  }
  paths[0].addEventListener("animationend", () => icon.classList.remove("redraw"), { once: true })
}

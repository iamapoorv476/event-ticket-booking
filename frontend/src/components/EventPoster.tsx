import type { EventSummary } from "../api/api.client";

/** Poster colourways; an event's category always maps to the same one. */
const colourways = [
  { surface: "bg-vermilion", text: "text-paper", accent: "bg-ochre" },
  { surface: "bg-teal", text: "text-paper", accent: "bg-vermilion" },
  { surface: "bg-ochre", text: "text-ink", accent: "bg-teal" },
  { surface: "bg-plum", text: "text-paper", accent: "bg-ochre" },
  { surface: "bg-ink", text: "text-paper", accent: "bg-vermilion" },
] as const;

function stableHash(text: string): number {
  let hash = 0;
  for (const character of text) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

/**
 * Original poster artwork drawn with CSS from the event's own data, since
 * the API provides no images. Decorative only: the card states the same facts in text.
 */
export function EventPoster({
  event,
  size = "regular",
}: {
  event: Pick<EventSummary, "code" | "category" | "startsAt">;
  size?: "regular" | "large";
}) {
  const colourway = colourways[stableHash(event.category.toLowerCase()) % colourways.length] ?? colourways[0];
  const shapeVariant = stableHash(event.code) % 2;
  const startsAt = new Date(event.startsAt);
  const day = startsAt.toLocaleDateString(undefined, { day: "2-digit" });
  const month = startsAt.toLocaleDateString(undefined, { month: "short" });

  return (
    <div
      aria-hidden="true"
      className={`relative flex h-full flex-col overflow-hidden p-6 ${colourway.surface} ${colourway.text} ${
        size === "large" ? "min-h-72 md:min-h-96" : "min-h-52"
      }`}
    >
      {shapeVariant === 0 ? (
        <div className={`absolute -right-12 -top-12 h-44 w-44 rounded-full ${colourway.accent}`} />
      ) : (
        <div className={`absolute -bottom-16 right-6 h-40 w-40 rounded-t-full ${colourway.accent}`} />
      )}
      <div
        className="absolute bottom-0 left-0 h-1/3 w-1/2 opacity-25"
        style={{ backgroundImage: "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 10px)" }}
      />
      <p className="relative max-w-[70%] text-xs font-semibold uppercase tracking-[0.2em]">{event.category}</p>
      <p className={`relative mt-auto font-display font-black leading-none ${size === "large" ? "text-8xl md:text-9xl" : "text-7xl"}`}>
        {day}
      </p>
      <p className="relative mt-1 text-sm font-semibold uppercase tracking-[0.3em]">{month}</p>
    </div>
  );
}
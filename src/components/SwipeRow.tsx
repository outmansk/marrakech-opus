import { Children, isValidElement, useRef, type ReactNode } from "react";
import { useAutoScroll } from "@/hooks/useAutoScroll";
import { useLocalizedText } from "@/hooks/useLocalizedText";

/**
 * Phones: one swipeable row (CSS scroll-snap, the next card peeks out); from `from` up: a grid.
 * Layout is pure CSS, so the pre-rendered HTML and the hydrated page are identical, and each item is
 * rendered once (no separate mobile and desktop copies). On phones the row moves by itself (useAutoScroll).
 */
const LAYOUTS = {
  sm: {
    track: "sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0",
    item: "sm:block",
    hint: "sm:hidden",
  },
  md: {
    track: "md:mx-0 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:px-0 md:pb-0",
    item: "md:block",
    hint: "md:hidden",
  },
} as const;

const COLUMNS = { 2: "", 3: "lg:grid-cols-3", "xl-3": "xl:grid-cols-3" } as const;
const BLEED = { "5": "-mx-5 px-5 scroll-pl-5", "4": "-mx-4 px-4 scroll-pl-4", "0": "" } as const;

interface SwipeRowProps {
  label: string;
  children: ReactNode;
  /** Breakpoint from which the row becomes a grid. */
  from?: keyof typeof LAYOUTS;
  /** Columns on large screens. */
  columns?: keyof typeof COLUMNS;
  /** Horizontal padding of the parent on phones, so the row can run edge to edge. */
  bleed?: keyof typeof BLEED;
  hint?: string;
  className?: string;
}

export default function SwipeRow({ label, children, from = "sm", columns = 3, bleed = "5", hint, className = "" }: SwipeRowProps) {
  const tL = useLocalizedText();
  const items = Children.toArray(children);
  const layout = LAYOUTS[from];
  const trackRef = useRef<HTMLDivElement>(null);
  useAutoScroll(trackRef, { enabled: items.length > 1 });
  return (
    <div className={className}>
      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        className={`${BLEED[bleed]} flex snap-x snap-mandatory gap-3.5 overflow-x-auto overscroll-x-contain pb-1 scrollbar-hide ${layout.track} ${COLUMNS[columns]}`}
      >
        {items.map((item, index) => (
          <div key={isValidElement(item) && item.key != null ? item.key : index} className={`flex min-w-0 flex-[0_0_calc(100%-44px)] snap-start ${layout.item}`}>
            {item}
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <p className={`mt-3 text-[13px] text-[#655f56] ${layout.hint}`}>{hint ?? tL("Glissez pour voir les autres", "Swipe to see more", "Deslice para ver más")}</p>
      )}
    </div>
  );
}

import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import OptimizedImage from "@/components/ui/OptimizedImage";
import SwipeRow from "@/components/SwipeRow";
import { useProperties } from "@/hooks/useBiens";
import { useLocalePath } from "@/hooks/useLocalePath";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { CAROUSEL_QUERY } from "@/lib/propertyDeals";
import { AREA_PAGES, areaAvailable, areaPath } from "@/content/areaPages";
import { ZONES } from "@/content/zones";

/**
 * Home « Explorer Marrakech »: one card per area page that has available listings (the others are
 * noindex), with a photo from the area, the count and a link to the area page. Reads the list the
 * home page already prefetches, so the pre-rendered HTML carries the cards and their links.
 */
export default function HomeAreas() {
  const tL = useLocalizedText();
  const { lang } = useLocalePath();
  const { data: properties = [] } = useProperties(CAROUSEL_QUERY);
  const areas = AREA_PAGES.map((page) => ({ page, available: areaAvailable(page, properties) })).filter(({ available }) => available.length > 0);
  if (!areas.length) return null;

  return (
    <SwipeRow label={tL("Quartiers de Marrakech", "Marrakech areas", "Barrios de Marrakech")} columns={3} hint={tL("Glissez pour voir les autres quartiers", "Swipe to see more areas", "Deslice para ver más barrios")} className="[&_p]:text-[#e8ddcf]">
      {areas.map(({ page, available }) => {
        const cover = available.find((property) => property.photo_principale || property.photos?.[0]);
        const image = cover?.photo_principale || cover?.photos?.[0];
        const label = ZONES[page.zone].label[lang];
        const count = available.length;
        return (
          <Link
            key={page.zone}
            to={areaPath(page, lang)}
            className="group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden border border-[#fbf8f2]/25 bg-[#14100c] text-[#fbf8f2] hover:text-[#fbf8f2]"
          >
            {image && (
              <OptimizedImage src={image} alt="" size="card" className="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.04]" wrapperClassName="absolute inset-0 h-full w-full bg-[#14100c] [&>div]:hidden" />
            )}
            <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,16,12,0)_35%,rgba(20,16,12,0.85)_100%)]" />
            <span className="relative flex items-end justify-between gap-3 p-5">
              <span className="flex flex-col gap-1.5">
                <span className="font-serif text-[26px] leading-none">{label}</span>
                <span className="text-[13px] leading-none text-[#f0c9b8]">
                  {count} {count > 1 ? tL("biens disponibles", "available properties", "inmuebles disponibles") : tL("bien disponible", "available property", "inmueble disponible")}
                </span>
              </span>
              <ArrowUpRight size={18} strokeWidth={1.5} aria-hidden="true" className="flex-none text-[#f0c9b8]" />
            </span>
          </Link>
        );
      })}
    </SwipeRow>
  );
}

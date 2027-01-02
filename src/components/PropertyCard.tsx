import { Link } from "react-router-dom";
import { ArrowRight, Bath, Bed, MapPin, Maximize, MessageCircle } from "lucide-react";
import type { Bien } from "@/types/property";
import OptimizedImage from "@/components/ui/OptimizedImage";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { useLocalePath } from "@/hooks/useLocalePath";
import { formatPrice } from "@/lib/propertyDetail";
import { propertyPath } from "@/lib/propertyUrl";
import { propertyText, serviceName, typeName } from "@/lib/propertyI18n";
import { zoneLabel } from "@/content/zones";
import FurnishedBadge from "@/components/FurnishedBadge";
import { getServices, isSoldOnly, isUnavailable } from "@/lib/propertyServices";
import { priceForService, resolveListingPrice, selectedService } from "@/lib/listingDisplay";
import { dealLine } from "@/lib/propertyDeals";

interface PropertyCardProps {
  property: Bien;
  revealDelay?: number;
  activeType?: string;
  /** First card of a list that starts on screen (catalogue): its photo is the page's main image. */
  priority?: boolean;
}

const PropertyCard = ({ property, activeType, priority = false }: PropertyCardProps) => {
  const tL = useLocalizedText();
  const { lang, lp } = useLocalePath();
  const titre = propertyText(property, lang).titre;

  const devise = property.devise || 'MAD';
  const { kind, amount } = resolveListingPrice(property, activeType);
  const isSale = kind === "vente";
  const isSublet = kind === "sous-location";
  const hasSublet = getServices(property).includes("sous-location");
  const contextualService = selectedService(property, activeType)
    ?? (getServices(property).length === 1 ? kind : null);
  const alsoSublet = !isSublet && hasSublet && (!activeType || activeType === "all")
    ? priceForService(property, "sous-location") : null;

  // Bien à louer ET à vendre (sans filtre de service) : le loyer d'abord, le prix de vente en dessous.
  const alsoSale = (!activeType || activeType === "all") && !isSale && getServices(property).includes("vente") && property.prix_vente ? property.prix_vente : null;
  const badge = alsoSale
    ? tL("À louer · À vendre", "For rent · For sale", "En alquiler · En venta")
    : isSale
    ? tL("À vendre", "For sale", "En venta")
    : isSublet
    ? serviceName(kind, lang)
    : kind === "location-longue-duree"
      ? tL("Location longue durée", "Long-term rent", "Alquiler de larga duración")
      : tL("Séjour", "Stay", "Estancia");
  const priceLabel = isSale
    ? tL("Prix de vente", "Sale price", "Precio de venta")
    : isSublet
      ? tL("Loyer de sous-location", "Monthly sublet rent", "Alquiler mensual de subarriendo")
    : kind === "location-longue-duree"
      ? (hasSublet && priceForService(property, "sous-location") !== amount
        ? (property.reference?.trim().toUpperCase() === "DP-26-SALMA"
          ? tL("Loyer familial", "Family rental", "Alquiler familiar")
          : tL("Loyer longue durée", "Long-term rent", "Alquiler de larga duración"))
        : tL("Loyer mensuel", "Monthly rent", "Alquiler mensual"))
      : tL("Prix par nuit", "Price per night", "Precio por noche");
  const priceSuffix = kind === "location-longue-duree" || isSublet ? tL("/ mois", "/ month", "/ mes") : kind === "location-courte-duree" ? tL("/ nuit", "/ night", "/ noche") : null;

  const image = property.photo_principale || property.photos?.[0] || "/placeholder.svg";
  // Règle de l'agence : la carte montre toujours la surface du terrain, sinon la surface habitable.
  const surface = property.surface_terrain || property.surface_habitable;
  const surfaceLabel = property.surface_terrain ? tL("Terrain", "Plot", "Parcela") : tL("Surface", "Area", "Superficie");
  const typeLabel = property.type ? typeName(property.type, lang) : null;
  const href = lp(propertyPath(property)) + (contextualService && getServices(property).length > 1 ? `?intention=${contextualService}` : "");
  const serviceContext = contextualService ? ` · ${serviceName(contextualService, lang)}` : "";
  const viewLabel = tL("Voir le bien", "View property", "Ver la propiedad");
  const whatsappUrl = `https://wa.me/212605387041?text=${encodeURIComponent(tL(
    `Bonjour, je suis intéressé(e) par le bien : ${property.titre}${property.reference ? ` (Réf. ${property.reference})` : ""}${serviceContext}`,
    `Hello, I am interested in this property: ${titre}${property.reference ? ` (Ref. ${property.reference})` : ""}${serviceContext}`,
    `Hola, me interesa este inmueble: ${titre}${property.reference ? ` (Ref. ${property.reference})` : ""}${serviceContext}`,
  ))}`;

  const specs = [
    property.chambres != null && property.chambres > 0 && { icon: Bed, value: String(property.chambres), label: property.chambres > 1 ? tL("Chambres", "Bedrooms", "Dormitorios") : tL("Chambre", "Bedroom", "Dormitorio") },
    property.salles_de_bain != null && property.salles_de_bain > 0 && { icon: Bath, value: String(property.salles_de_bain), label: property.salles_de_bain > 1 ? tL("Salles de bain", "Bathrooms", "Baños") : tL("Salle de bain", "Bathroom", "Baño") },
    surface != null && surface > 0 && { icon: Maximize, value: `${surface} m²`, label: surfaceLabel },
  ].filter(Boolean) as { icon: typeof Bed; value: string; label: string }[];

  return (
    <div className="mobile-property-visible h-full w-full [container-type:inline-size]">
      <article className="group flex h-full flex-col border border-[#e6ddd0] bg-[#fffdf9] text-[#211f1b] transition-[box-shadow,border-color] duration-300 hover:border-[#d6c9b6] hover:shadow-[0_24px_44px_-30px_rgba(33,31,27,0.45)]">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[4/3] flex-none overflow-hidden bg-[#e9e1d5]">
          <OptimizedImage src={image} alt={`${typeLabel ?? ""} — ${titre}`} size="card" priority={priority} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]" wrapperClassName="h-full w-full" />
          <span className={`pointer-events-none absolute left-3.5 top-3.5 z-[1] px-3 pb-2 pt-[9px] text-xs font-medium uppercase leading-none tracking-[0.12em] ${isSale ? "bg-[#211f1b] text-[#fbf8f2]" : "bg-[#a4573e] text-white"}`}>{badge}</span>
          {isUnavailable(property) && (
            <span className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2 bg-[#211f1b]/45 px-4 text-center">
              <span className="bg-[#fbf8f2] px-4 pb-2.5 pt-3 text-xs font-semibold uppercase leading-none tracking-[0.2em] text-[#211f1b]">
                {isSoldOnly(property) ? tL("Déjà vendu", "Already sold", "Ya vendido") : tL("Déjà loué", "Already rented", "Ya alquilado")}
              </span>
              {dealLine(property, lang) && <span className="max-w-[90%] text-[13px] font-medium leading-snug text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]">{dealLine(property, lang)}</span>}
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col gap-5 p-[clamp(18px,6cqi,26px)]">
          <div className="flex flex-col gap-2.5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium uppercase leading-[1.35] tracking-[0.12em]">
              {typeLabel && <span className="text-[#a4573e]">{typeLabel}</span>}
              <span className="flex items-center gap-[5px] text-[#655f56]"><MapPin size={14} strokeWidth={1.6} className="flex-none" aria-hidden="true" />{zoneLabel(property, lang)}</span>
            </p>
            <FurnishedBadge property={property} showDeposit={!isSale && !isSublet} />
            <h3 className="m-0 text-[clamp(25px,7.4cqi,29px)] font-medium leading-[1.12] tracking-[-0.005em] [text-wrap:pretty]">
              <Link to={href} className="text-[#211f1b] transition-colors duration-200 hover:text-[#a4573e]">{titre}</Link>
            </h3>
          </div>

          <div className="mt-auto flex flex-col gap-[18px]">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase leading-[1.35] tracking-[0.1em] text-[#655f56]">
                {priceLabel}
              </span>
              {amount ? (
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="whitespace-nowrap font-serif text-[31px] font-medium leading-[1.05]">{formatPrice(amount, devise, lang)}</span>
                  {priceSuffix && <span className="text-[15px] leading-[1.2] text-[#655f56]">{priceSuffix}</span>}
                </p>
              ) : (
                <p className="font-serif text-[27px] font-medium leading-[1.1]">{tL("Prix sur demande", "Price on request", "Precio bajo petición")}</p>
              )}
              {alsoSublet && (
                <p className="text-sm leading-snug text-[#655f56]">
                  {tL("ou en sous-location :", "or sublet:", "o en subarriendo:")}{" "}
                  <span className="font-semibold">{formatPrice(alsoSublet, devise, lang)} {tL("/ mois", "/ month", "/ mes")}</span>
                </p>
              )}
              {alsoSale && (
                <p className="text-sm leading-snug text-[#655f56]">
                  {tL("ou à vendre :", "or for sale:", "o en venta:")}{" "}
                  <span className="whitespace-nowrap font-semibold text-[#211f1b]">{formatPrice(alsoSale, devise, lang)}</span>
                </p>
              )}
            </div>

            {specs.length > 0 && (
              <ul className="flex flex-wrap gap-x-[26px] gap-y-3.5 border-t border-[#ece4d8] pt-4">
                {specs.map(({ icon: Icon, value, label }) => (
                  <li key={label} className="flex flex-col gap-1">
                    <span className="flex items-center gap-[7px] whitespace-nowrap text-base font-medium leading-[1.1]"><Icon size={18} strokeWidth={1.5} className="flex-none text-[#8b6f5c]" aria-hidden="true" />{value}</span>
                    <span className="text-xs leading-[1.2] text-[#655f56]">{label}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap gap-2">
              <Link to={href} aria-label={`${viewLabel} : ${titre}`} className="flex min-h-[50px] flex-[1_1_150px] items-center justify-between gap-2.5 whitespace-nowrap bg-[#211f1b] px-[15px] text-sm font-medium leading-none tracking-[0.02em] text-[#fbf8f2] transition-colors duration-200 hover:bg-[#a4573e] hover:text-white">
                <span>{viewLabel}</span>
                <ArrowRight size={18} strokeWidth={1.5} className="flex-none" aria-hidden="true" />
              </Link>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`${tL("Se renseigner sur WhatsApp", "Ask on WhatsApp", "Consultar por WhatsApp")} : ${titre}`} className="flex min-h-[50px] flex-[1_1_110px] items-center justify-center gap-2 whitespace-nowrap border border-[#211f1b] px-3.5 text-sm font-medium leading-none tracking-[0.02em] text-[#211f1b] transition-colors duration-200 hover:bg-[#211f1b] hover:text-[#fbf8f2]">
                <MessageCircle size={18} strokeWidth={1.5} className="flex-none" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};

export default PropertyCard;

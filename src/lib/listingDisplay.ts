import type { Bien, BienService } from "@/types/property";
import { getServices, isUnavailable } from "@/lib/propertyServices";

const DISPLAY_ORDER: BienService[] = ["location-longue-duree", "sous-location", "location-courte-duree", "vente"];

export function priceForService(property: Bien, service: BienService): number | null {
  const services = getServices(property);
  if (!services.includes(service)) return null;
  const price = service === "vente" ? property.prix_vente
    : service === "location-longue-duree" ? property.prix_location_longue
    : service === "location-courte-duree" ? property.prix_location_courte
    : property.prix;
  // A legacy price can represent an unambiguous single service only.
  return price || (services.length === 1 ? property.prix : null) || null;
}

export function selectedService(property: Bien, value?: string | null): BienService | null {
  return getServices(property).find((service) => service === value) ?? null;
}

export function resolveListingPrice(property: Bien, activeType?: string | null) {
  const services = getServices(property);
  const active = selectedService(property, activeType);
  const ordered = DISPLAY_ORDER.filter((service) => services.includes(service));
  const kind = active ?? ordered.find((service) => priceForService(property, service)) ?? ordered[0] ?? "vente";
  return { kind, amount: priceForService(property, kind) };
}

export function pricedAvailableListings(items: Bien[], service: BienService) {
  return items.flatMap((property) => {
    const value = priceForService(property, service);
    return !isUnavailable(property) && value ? [{ property, value, devise: property.devise || "MAD" }] : [];
  });
}

export function isMultiPropertySale(property: Pick<Bien, "reference">) {
  return property.reference?.trim().toUpperCase() === "DP-26-R7VLS";
}

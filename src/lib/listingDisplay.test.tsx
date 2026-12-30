import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import PropertyCard from "@/components/PropertyCard";
import { Reassurance, RentalTerms } from "@/components/property/PropertySections";
import { zoneOf } from "@/content/zones";
import type { Bien } from "@/types/property";
import { isMultiPropertySale, priceForService, pricedAvailableListings, resolveListingPrice } from "./listingDisplay";

vi.mock("@/hooks/useLocalePath", () => ({ useLocalePath: () => ({ lang: "fr", lp: (path: string) => path }) }));
vi.mock("@/hooks/useLocalizedText", () => ({ useLocalizedText: () => (fr: string) => fr }));

const listing = (values: Partial<Bien> = {}) => ({
  id: "test", titre: "Appartement Salma", type: "appartement", services: ["location-longue-duree", "sous-location"],
  prix_location_longue: 10000, prix: 15000, prix_vente: null, prix_location_courte: null,
  devise: "MAD", quartier: "Gueliz", reference: "DP-26-SALMA", meuble: false,
  photos: [], equipements: [], statut: "publie", ...values,
} as Bien);
const tazinsky = listing({ titre: "Villa Tazinsky", reference: "DP-26-TAZIN", services: ["sous-location"], prix: 30000, prix_location_longue: null });

afterEach(cleanup);

describe("listing display for the selected transaction", () => {
  it("uses Salma's rental price by default and sublet price only in the right context", () => {
    const property = listing();
    expect(resolveListingPrice(property)).toEqual({ kind: "location-longue-duree", amount: 10000 });
    expect(resolveListingPrice(property, "sous-location")).toEqual({ kind: "sous-location", amount: 15000 });
    expect(pricedAvailableListings([property], "sous-location")[0]?.value).toBe(15000);
  });

  it("renders both Salma prices in the catalogue and only the sublet price on the sublet card", () => {
    const { rerender } = render(<MemoryRouter><PropertyCard property={listing()} /></MemoryRouter>);
    const article = screen.getByRole("article");
    expect(within(article).getByText(/10\s000 MAD/)).toBeInTheDocument();
    expect(within(article).getByText(/15\s000 MAD/)).toBeInTheDocument();
    rerender(<MemoryRouter><PropertyCard property={listing()} activeType="sous-location" /></MemoryRouter>);
    expect(screen.getByText(/15\s000 MAD/)).toBeInTheDocument();
    expect(screen.queryByText(/10\s000 MAD/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir le bien : Appartement Salma" })).toHaveAttribute("href", expect.stringContaining("intention=sous-location"));
    const wa = screen.getByRole("link", { name: "Se renseigner sur WhatsApp : Appartement Salma" });
    expect(decodeURIComponent(wa.getAttribute("href")!)).toMatch(/DP-26-SALMA.*Sous-location/i);
  });

  it("shows neutral rental terms and only the confirmed long-term price for Salma", () => {
    const property = listing({ services: ["location-longue-duree"], prix: 10000 });
    render(<MemoryRouter><PropertyCard property={property} /><RentalTerms property={property} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Conditions de location" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Conditions de location familiale" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("article")).getByText(/10\s000 MAD/)).toBeInTheDocument();
    expect(within(screen.getByRole("article")).queryByText(/15\s000 MAD/)).not.toBeInTheDocument();
    expect(priceForService(property, "sous-location")).toBeNull();
    expect(screen.getByText(/2 mois de loyer.*20\s000 MAD/)).toBeInTheDocument();
  });

  it("shows Chwiter's fixed 50,000 MAD security deposit on the card and rental terms", () => {
    const property = listing({ titre: "Maison Chwiter", reference: "DP-26-CHW20", type: "maison", services: ["location-longue-duree"], prix_location_longue: 12000, prix: 12000, meuble: true });
    const { rerender } = render(<MemoryRouter><PropertyCard property={property} /><RentalTerms property={property} /></MemoryRouter>);
    expect(within(screen.getByRole("article")).getByText(/Caution : 50\s000 MAD/)).toBeInTheDocument();
    expect(screen.getByText(/^50\s000 MAD$/)).toBeInTheDocument();
    expect(screen.queryByText(/24\s000 MAD/)).not.toBeInTheDocument();
    rerender(<MemoryRouter><PropertyCard property={{ ...property, prix_location_longue: 14000 }} /><RentalTerms property={{ ...property, prix_location_longue: 14000 }} /></MemoryRouter>);
    expect(screen.getByText(/^50\s000 MAD$/)).toBeInTheDocument();
    expect(screen.queryByText(/28\s000 MAD/)).not.toBeInTheDocument();
  });

  it("keeps a sublet-only listing monthly and does not display buying terms", () => {
    expect(resolveListingPrice(tazinsky)).toEqual({ kind: "sous-location", amount: 30000 });
    const { rerender } = render(<Reassurance rental={false} sublease />);
    expect(screen.getByText(/Conditions de sous-location/)).toBeInTheDocument();
    expect(screen.queryByText(/chez le notaire/)).not.toBeInTheDocument();
    rerender(<Reassurance rental={false} />);
    expect(screen.getByText(/chez le notaire/)).toBeInTheDocument();
  });

  it("does not pass a sale or family rent off as an unpriced sublet", () => {
    const property = listing({ services: ["location-longue-duree", "sous-location", "vente"], prix_vente: 4200000, prix: null });
    expect(priceForService(property, "sous-location")).toBeNull();
    expect(resolveListingPrice(property, "vente")).toEqual({ kind: "vente", amount: 4200000 });
  });

  it("recognizes accented area names, excludes rented stock and identifies the portfolio separately", () => {
    expect(zoneOf({ id: "test", quartier: " Route de Fès " })).toBe("route-de-fes");
    expect(pricedAvailableListings([listing({ statut: "vendu-loue" }), tazinsky], "location-longue-duree")).toEqual([]);
    expect(isMultiPropertySale({ reference: "DP-26-R7VLS" })).toBe(true);
    expect(isMultiPropertySale({ reference: "DP-26-MAAD2" })).toBe(false);
  });
});

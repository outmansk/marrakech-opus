import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { StaticRouter } from "react-router-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bien } from "@/types/property";
import PropertyDetail from "./PropertyDetail";

const { current } = vi.hoisted(() => ({ current: { property: {} as Bien, lang: "fr" } }));
vi.mock("@/hooks/useBiens", () => ({ useProperty: () => ({ data: current.property, isLoading: false }) }));
vi.mock("@/lib/social/attribution", () => ({ originRef: () => null }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: current.lang } }) }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/VisitModal", () => ({ default: () => null }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/motion/Animations", () => ({ PageTransition: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/property/SimilarProperties", () => ({ default: () => null }));
vi.mock("@/components/property/PhotoGallery", () => ({ default: () => null }));

const listing = (values: Partial<Bien> = {}) => ({
  id: "chwiter", reference: "DP-26-CHW20", titre: "Maison Chwiter", titre_en: "Chwiter house", titre_es: "Casa Chwiter", slug: "maison-chwiter-patio-20k",
  quartier: "Chwiter", type: "maison", services: ["location-longue-duree"], statut: "publie",
  prix_location_longue: 12000, prix: 12000, devise: "MAD", meuble: true, photos: [], equipements: [], proximites: [],
  ...values,
} as Bien);

afterEach(cleanup);

describe("public Chwiter detail", () => {
  it.each([
    ["fr", "", "Caution", "50\u00a0000 MAD", "12\u00a0000 MAD", "24\u00a0000 MAD"],
    ["en", "/en", "Deposit", "50,000 MAD", "12,000 MAD", "24,000 MAD"],
    ["es", "/es", "Fianza", "50.000 MAD", "12.000 MAD", "24.000 MAD"],
  ])("renders the fixed amount both in initial HTML and client view (%s)", (lang, prefix, label, fixed, rent, incorrect) => {
    current.lang = lang;
    current.property = listing();
    const path = `${prefix}/bien/maison-chwiter-patio-20k`;
    const routes = <Routes><Route path={`${prefix}/bien/:id`} element={<PropertyDetail />} /></Routes>;
    const html = renderToString(<StaticRouter location={path}>{routes}</StaticRouter>);
    expect(html).toContain(fixed);
    expect(html).toContain(rent);
    expect(html).not.toContain(incorrect);
    render(<MemoryRouter initialEntries={[path]}>{routes}</MemoryRouter>);
    expect(screen.getByText(`${label}: ${fixed}`.replace("Caution:", "Caution :").replace(/\u00a0/g, " "))).toBeInTheDocument();
    expect(screen.getByText(fixed.replace(/\u00a0/g, " "))).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(incorrect);
  });
});

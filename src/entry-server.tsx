/**
 * Build-time pre-render entry (bundled by `vite build --ssr`, driven by scripts/prerender.mjs).
 * Renders each public page to static HTML with its data, meta tags and JSON-LD,
 * so search engines and AI crawlers read the content without running JavaScript.
 */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { dehydrate, type QueryClient } from "@tanstack/react-query";
import type { HelmetServerState } from "react-helmet-async";
import i18n from "./i18n";
import { LANGS, langFromPath, localizePath, stripLang } from "./i18n/routing";
import AppProviders from "./AppProviders";
import { createQueryClient } from "./lib/queryClient";
import AppRoutes, { type PublicPages } from "./AppRoutes";
import { supabase } from "./lib/supabase";
import { propertyIdFromParam, propertyPath } from "./lib/propertyUrl";
import { propertiesQueryOptions, propertyQueryOptions } from "./hooks/useBiens";
import { FILE_PROPERTIES } from "./lib/fileProperties";
import { SIMILAR_QUERY } from "./lib/propertyDetail";
import { CAROUSEL_QUERY, RECENT_DEALS_QUERY } from "./lib/propertyDeals";
import { articleQueryOptions, publishedArticlesQueryOptions } from "./hooks/useArticles";
import { withFileArticles } from "./content/blog";
import type { Article } from "./types/article";
import { LANDINGS, findLanding, landingCopyQueryOptions, landingPath } from "./content/landings";
import { AREA_PAGES, areaPath, findAreaPage } from "./content/areaPages";
import Index from "./pages/Index";
import Catalogue from "./pages/Catalogue";
import PropertyDetail from "./pages/PropertyDetail";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import Contact from "./pages/Contact";
import PropertyRequest from "./pages/PropertyRequest";
import NotFound from "./pages/NotFound";
import ServiceLanding from "./pages/ServiceLanding";
import About from "./pages/About";
import Owners from "./pages/Owners";
import AgencySolution from "./pages/AgencySolution";
import LegalNotice from "./pages/LegalNotice";
import Privacy from "./pages/Privacy";

const pages: PublicPages = { Index, Catalogue, PropertyDetail, Blog, BlogPost, Contact, PropertyRequest, ServiceLanding, About, Owners, LegalNotice, Privacy, AgencySolution, NotFound };

const STATIC_PATHS = ["/", "/catalogue", "/blog", "/contact", "/demande", "/a-propos", "/proprietaires", "/mentions-legales", "/confidentialite", "/solution-agences"];

/** Every public address to pre-render, in every language. */
export async function getPrerenderPaths(): Promise<string[]> {
  const [{ data: properties, error: propertiesError }, { data: articles, error: articlesError }] = await Promise.all([
    supabase.from("properties_v2").select("*").in("statut", ["publie", "vendu-loue"]),
    supabase.from("articles").select("*").eq("est_publie", true),
  ]);
  if (propertiesError) throw propertiesError;
  if (articlesError) throw articlesError;

  const paths = LANGS.flatMap((lang) => [...STATIC_PATHS, ...[...(properties ?? []), ...FILE_PROPERTIES.filter((file) => !(properties ?? []).some((property) => property.id === file.id))].map(propertyPath)].map((path) => localizePath(path, lang)));
  for (const landing of LANDINGS) paths.push(...LANGS.map((lang) => landingPath(landing.id, lang)));
  for (const page of AREA_PAGES) paths.push(...LANGS.map((lang) => areaPath(page, lang)));
  for (const article of withFileArticles((articles ?? []) as Article[], () => true)) {
    paths.push(localizePath(`/blog/${article.slug}`, LANGS.find((l) => l === article.lang) ?? "fr"));
  }
  return paths;
}

/** Loads the data a page needs into the query cache, under the same keys the page reads. */
async function prefetch(queryClient: QueryClient, url: string) {
  const lang = langFromPath(url);
  const path = stripLang(url);
  const [, section, param] = path.split("/");

  if (findLanding(lang, path)) {
    await Promise.all([
      queryClient.prefetchQuery(landingCopyQueryOptions(lang)),
      queryClient.prefetchQuery(propertiesQueryOptions({ statut: ["publie", "vendu-loue"] })),
    ]);
  }
  else if (findAreaPage(lang, path)) await queryClient.prefetchQuery(propertiesQueryOptions({ statut: ["publie", "vendu-loue"] }));
  else if (path === "/") await Promise.all([
    queryClient.prefetchQuery(propertiesQueryOptions(CAROUSEL_QUERY)),
    queryClient.prefetchQuery(propertiesQueryOptions(RECENT_DEALS_QUERY)),
  ]);
  else if (section === "catalogue" || section === "a-propos" || section === "proprietaires") await queryClient.prefetchQuery(propertiesQueryOptions({ statut: ["publie", "vendu-loue"] }));
  else if (section === "bien" && param) {
    // The property and the list its "similar properties" are picked from.
    await Promise.all([
      queryClient.prefetchQuery(propertyQueryOptions(propertyIdFromParam(param))),
      queryClient.prefetchQuery(propertiesQueryOptions(SIMILAR_QUERY)),
    ]);
  }
  else if (section === "blog" && param) await queryClient.prefetchQuery(articleQueryOptions(param));
  else if (section === "blog") await queryClient.prefetchQuery(publishedArticlesQueryOptions(lang));
}

/**
 * Long descriptions are only shown on the property page, which has its own single-property query.
 * Lists (cards, carousels, landings, catalogue search) never render them, so they are left out of
 * the state embedded in every page: about 200 KB less per page, with no change to the markup.
 */
const LIST_ONLY_HEAVY_FIELDS = ["description_longue", "description_longue_en", "description_longue_es"];
function lightState(state: ReturnType<typeof dehydrate>) {
  return {
    ...state,
    queries: state.queries.map((query) => {
      const data = query.state.data;
      if (query.queryKey[0] !== "biens" || !Array.isArray(data)) return query;
      const rows = data.map((row: Record<string, unknown>) => {
        const copy = { ...row };
        for (const field of LIST_ONLY_HEAVY_FIELDS) delete copy[field];
        return copy;
      });
      return { ...query, state: { ...query.state, data: rows } };
    }),
  };
}

export async function render(url: string) {
  const queryClient = createQueryClient();
  await prefetch(queryClient, url);
  await i18n.changeLanguage(langFromPath(url));

  const helmetContext: { helmet?: HelmetServerState } = {};
  const html = renderToString(
    <AppProviders queryClient={queryClient} helmetContext={helmetContext}>
      <StaticRouter location={url}>
        <AppRoutes pages={pages} />
      </StaticRouter>
    </AppProviders>,
  );

  const { helmet } = helmetContext;
  const head = helmet
    ? [helmet.title, helmet.meta, helmet.link, helmet.script].map((part) => part.toString()).join("")
    : "";
  const state = JSON.stringify(lightState(dehydrate(queryClient))).replace(/</g, "\\u003c");

  return {
    html,
    head,
    htmlAttributes: helmet?.htmlAttributes.toString() ?? "",
    state,
  };
}

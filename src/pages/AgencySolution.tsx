import { Link } from "react-router-dom";
import {
  ArrowRight, Building2, CalendarClock, FileSignature, FileText, Globe2, Inbox, MessageCircle, PenLine, Share2, Smartphone, Users,
  type LucideIcon,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Reveal } from "@/components/motion/Animations";
import { breadcrumbJsonLd } from "@/lib/breadcrumbs";
import { whatsappHref } from "@/lib/contact";
import { BASE_URL } from "@/hooks/useSEO";
import { useLocalePath } from "@/hooks/useLocalePath";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { AGENCY } from "@/content/agency";

/** Query string read by the contact page to pre-fill its message (see Contact.tsx). */
const AGENCY_CONTACT_SUBJECT = "solution-agences";

/**
 * B2B page: the software that runs Live In Marrakech, offered to other agencies.
 * Every feature listed here exists in the back-office code; no price, figure or testimonial.
 * Never show the admin URL or a screenshot with client data.
 */
export default function AgencySolution() {
  const { lang, lp } = useLocalePath();
  const tL = useLocalizedText();

  const path = lp("/solution-agences");
  const crumbs = [{ name: tL("Accueil", "Home", "Inicio"), path: lp("/") }, { name: tL("Solution pour agences", "Software for agencies", "Solución para agencias"), path }];
  const whatsapp = whatsappHref(AGENCY.phone, tL(
    "Bonjour, je dirige une agence immobilière et j’aimerais une démonstration de votre système de gestion.",
    "Hello, I run a real estate agency and would like a demo of your management system.",
    "Hola, dirijo una inmobiliaria y me gustaría una demostración de su sistema de gestión.",
  ));
  const contactLink = `${lp("/contact")}?sujet=${AGENCY_CONTACT_SUBJECT}`;

  const features: { icon: LucideIcon; title: string; text: string }[] = [
    {
      icon: Building2,
      title: tL("Gestion des biens", "Property management", "Gestión de inmuebles"),
      text: tL(
        "Vente, location longue durée, courte durée et sous-location sur une même fiche, avec un prix par service. Photos envoyées depuis le téléphone et optimisées automatiquement, statut publié, brouillon ou loué/vendu, référence générée pour chaque bien.",
        "Sale, long-term rental, short stay and sublet on one listing, with a price per service. Photos uploaded from the phone and optimised automatically, published, draft or let/sold status, a reference generated for each property.",
        "Venta, alquiler de larga duración, corta estancia y subarriendo en una misma ficha, con un precio por servicio. Fotos subidas desde el móvil y optimizadas automáticamente, estado publicado, borrador o alquilado/vendido, referencia generada para cada inmueble.",
      ),
    },
    {
      icon: Globe2,
      title: tL("Site trilingue visible sur Google", "Three-language site found on Google", "Web trilingüe visible en Google"),
      text: tL(
        "Annonces en français, anglais et espagnol, pages préparées à l’avance pour que Google et les assistants IA lisent leur contenu, plan du site généré automatiquement, pages de recherche par service et par quartier.",
        "Listings in French, English and Spanish, pages built in advance so Google and AI assistants can read their content, a sitemap generated automatically, search pages per service and per area.",
        "Anuncios en francés, inglés y español, páginas preparadas de antemano para que Google y los asistentes de IA lean su contenido, mapa del sitio generado automáticamente, páginas de búsqueda por servicio y por barrio.",
      ),
    },
    {
      icon: Users,
      title: tL("CRM clients et demandes", "Client CRM and leads", "CRM de clientes y solicitudes"),
      text: tL(
        "Chaque client suivi de « nouveau » à « converti », avec son budget et ses critères. Le formulaire de recherche sur mesure du site crée la fiche tout seul.",
        "Each client followed from “new” to “converted”, with budget and criteria. The site’s tailored-search form creates the record by itself.",
        "Cada cliente seguido de «nuevo» a «convertido», con su presupuesto y criterios. El formulario de búsqueda a medida de la web crea la ficha solo.",
      ),
    },
    {
      icon: Inbox,
      title: tL("Demandes de visite et messages", "Viewing requests and messages", "Solicitudes de visita y mensajes"),
      text: tL(
        "Les demandes de visite envoyées depuis une annonce et les messages du formulaire de contact arrivent dans le back-office, avec un compteur de ce qui reste à traiter.",
        "Viewing requests sent from a listing and contact-form messages land in the back-office, with a count of what is still to handle.",
        "Las solicitudes de visita enviadas desde un anuncio y los mensajes del formulario de contacto llegan al back-office, con un contador de lo pendiente.",
      ),
    },
    {
      icon: CalendarClock,
      title: tL("Agenda et contacts", "Diary and contacts", "Agenda y contactos"),
      text: tL(
        "Appels, rendez-vous, visites et relances, liés à un client, un propriétaire ou un bien. Un carnet pour les propriétaires, intermédiaires et agences partenaires.",
        "Calls, appointments, viewings and follow-ups, linked to a client, an owner or a property. An address book for owners, intermediaries and partner agencies.",
        "Llamadas, citas, visitas y seguimientos, vinculados a un cliente, un propietario o un inmueble. Una agenda de propietarios, intermediarios y agencias colaboradoras.",
      ),
    },
    {
      icon: FileText,
      title: tL("Contrats et reçus", "Contracts and receipts", "Contratos y recibos"),
      text: tL(
        "Contrat de bail, bon de réservation et reçu de paiement remplis depuis la fiche du bien, en français, en arabe ou en bilingue, prêts à imprimer.",
        "Lease, booking form and payment receipt filled in from the property record, in French, Arabic or both, ready to print.",
        "Contrato de arrendamiento, reserva y recibo de pago rellenados desde la ficha del inmueble, en francés, árabe o bilingüe, listos para imprimir.",
      ),
    },
    {
      icon: FileSignature,
      title: tL("Bons de visite digitaux", "Digital viewing vouchers", "Bonos de visita digitales"),
      text: tL(
        "Vous préparez le bon, vous envoyez un lien sur WhatsApp, le client le remplit et signe avec le doigt sur son téléphone. Le PDF est identique pour vous et pour lui, et un bon signé ne peut plus être modifié.",
        "You prepare the voucher and send a link on WhatsApp; the client fills it in and signs with a finger on their phone. The PDF is the same for you and for them, and a signed voucher can no longer be changed.",
        "Usted prepara el bono y envía un enlace por WhatsApp; el cliente lo rellena y firma con el dedo en su móvil. El PDF es idéntico para usted y para él, y un bono firmado ya no se puede modificar.",
      ),
    },
    {
      icon: Share2,
      title: tL("Suivi des réseaux sociaux", "Social media tracking", "Seguimiento de redes sociales"),
      text: tL(
        "Journal des annonces publiées dans les groupes Facebook, sur Instagram ou Marketplace, liens suivis pour savoir quelle publication amène des clients, alertes (doublons, bien loué encore en ligne) et export Excel.",
        "A log of listings posted in Facebook groups, on Instagram or Marketplace, tracked links showing which post brings clients, alerts (duplicates, let property still online) and Excel export.",
        "Registro de los anuncios publicados en grupos de Facebook, Instagram o Marketplace, enlaces con seguimiento para saber qué publicación trae clientes, alertas (duplicados, inmueble alquilado aún en línea) y exportación a Excel.",
      ),
    },
  ];

  const voucherSteps = [
    tL("L’agence prépare le bon : bien, quartier, date, visite sur place ou à distance.", "The agency prepares the voucher: property, area, date, on-site or remote viewing.", "La agencia prepara el bono: inmueble, barrio, fecha, visita presencial o a distancia."),
    tL("Le lien part sur WhatsApp en un geste.", "The link goes out on WhatsApp in one tap.", "El enlace sale por WhatsApp en un toque."),
    tL("Le client indique ses coordonnées et signe au doigt.", "The client enters their details and signs with a finger.", "El cliente indica sus datos y firma con el dedo."),
    tL("Le bon signé est daté par le serveur et téléchargeable en PDF.", "The signed voucher is timestamped by the server and downloadable as a PDF.", "El bono firmado lleva la fecha del servidor y se descarga en PDF."),
  ];

  const field = [
    {
      icon: Smartphone,
      title: tL("Conçu d’abord pour le téléphone", "Designed for the phone first", "Pensado primero para el móvil"),
      text: tL("Le back-office se manie au pouce, en visite ou en voiture : grandes zones tactiles, cartes sur mobile, tableaux sur ordinateur.", "The back-office works with one thumb, during a viewing or in the car: large touch targets, cards on mobile, tables on desktop.", "El back-office se maneja con el pulgar, en una visita o en el coche: zonas táctiles grandes, tarjetas en el móvil, tablas en el ordenador."),
    },
    {
      icon: PenLine,
      title: tL("Utilisé chaque jour par notre agence", "Used every day by our agency", "Usado cada día por nuestra agencia"),
      text: tL("Ce n’est pas une maquette : c’est l’outil avec lequel Live In Marrakech gère ses biens, ses clients et ses visites. Le site que vous parcourez en est la partie publique.", "It is not a mock-up: it is the tool Live In Marrakech uses to manage its properties, clients and viewings. The site you are browsing is its public side.", "No es una maqueta: es la herramienta con la que Live In Marrakech gestiona sus inmuebles, clientes y visitas. La web que está viendo es su parte pública."),
    },
  ];

  const steps = [
    { title: tL("Vous nous écrivez", "You get in touch", "Nos escribe"), text: tL("Sur WhatsApp ou par le formulaire, en quelques mots sur votre agence.", "On WhatsApp or through the form, with a few words about your agency.", "Por WhatsApp o con el formulario, con unas palabras sobre su agencia.") },
    { title: tL("Démonstration", "Demo", "Demostración"), text: tL("Nous vous montrons le système en fonctionnement, sur votre téléphone ou votre ordinateur.", "We show you the system at work, on your phone or computer.", "Le mostramos el sistema en funcionamiento, en su móvil o su ordenador.") },
    { title: tL("Proposition sur devis", "Quote", "Propuesta a medida"), text: tL("Nous voyons ensemble ce dont votre agence a besoin et vous envoyons une proposition.", "We look together at what your agency needs and send you a proposal.", "Vemos juntos lo que necesita su agencia y le enviamos una propuesta.") },
  ];

  const h1 = tL(
    "Le système qui fait tourner notre agence, pour la vôtre",
    "The system that runs our agency, for yours",
    "El sistema que hace funcionar nuestra agencia, para la suya",
  );

  return (
    <div className="min-h-screen bg-[#fbf8f2] text-[#211f1b]">
      <SEOHead
        title={tL("Logiciel pour agence immobilière au Maroc", "Real estate agency software in Morocco", "Software para inmobiliarias en Marruecos")}
        withBrand={false}
        description={tL(
          "Biens, CRM, agenda, contrats FR/AR, bons de visite signés au doigt et site trilingue : le système de Live In Marrakech, proposé aux agences.",
          "Listings, CRM, diary, FR/AR contracts, finger-signed viewing vouchers and a 3-language site: the Live In Marrakech system, offered to agencies.",
          "Inmuebles, CRM, agenda, contratos FR/AR, bonos de visita firmados con el dedo y web trilingüe: el sistema de Live In Marrakech para agencias.",
        )}
        schema={[
          breadcrumbJsonLd(crumbs),
          {
            "@context": "https://schema.org",
            "@type": "Service",
            "name": tL("Système de gestion pour agences immobilières", "Management system for real estate agencies", "Sistema de gestión para inmobiliarias"),
            "serviceType": tL("Logiciel de gestion immobilière", "Real estate management software", "Software de gestión inmobiliaria"),
            "audience": { "@type": "BusinessAudience", "audienceType": tL("Agences immobilières", "Real estate agencies", "Inmobiliarias") },
            "provider": { "@id": `${BASE_URL}/#business` },
            "inLanguage": lang,
            "url": `${BASE_URL}${path}`,
          },
        ]}
      />
      <Header />

      <main>
        {/* Accroche */}
        <section className="border-b border-[#e3d9ca] px-5 pb-14 pt-28 md:px-10 lg:pb-24 lg:pt-36">
          <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-[7fr_5fr] lg:gap-16">
            <div>
              <Breadcrumbs crumbs={crumbs} className="mb-6" />
              <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.24em] text-[#a4573e]">
                {tL("Pour les agences immobilières", "For real estate agencies", "Para inmobiliarias")}
              </p>
              <h1 className="text-[40px] font-normal leading-[1.02] tracking-[-0.01em] md:text-[60px]">{h1}</h1>
              <p className="mt-6 max-w-[620px] text-[15px] leading-[1.8] text-[#4f4a43] md:text-base">
                {tL(
                  "Biens, clients, visites, contrats et site web dans un seul outil, pensé pour une agence au Maroc qui travaille depuis son téléphone. Nous l’avons construit pour Live In Marrakech ; nous le proposons aujourd’hui aux autres agences.",
                  "Properties, clients, viewings, contracts and website in one tool, designed for an agency in Morocco that works from its phone. We built it for Live In Marrakech; we now offer it to other agencies.",
                  "Inmuebles, clientes, visitas, contratos y web en una sola herramienta, pensada para una agencia en Marruecos que trabaja desde el móvil. La creamos para Live In Marrakech; hoy la ofrecemos a otras agencias.",
                )}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-3 bg-primary px-6 text-xs font-medium uppercase tracking-[0.16em] text-primary-foreground transition-colors duration-200 hover:bg-[#211f1b]">
                    <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" />
                    {tL("Demander une démo sur WhatsApp", "Ask for a demo on WhatsApp", "Pedir una demo por WhatsApp")}
                  </a>
                )}
                <Link to={contactLink} className="flex min-h-14 items-center justify-center gap-3 border border-[#211f1b]/30 px-6 text-xs font-medium uppercase tracking-[0.16em] transition-colors duration-200 hover:border-[#211f1b] hover:bg-[#211f1b] hover:text-[#fbf8f2]">
                  {tL("Écrire un message", "Send a message", "Enviar un mensaje")}
                  <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <VoucherMock tL={tL} />
          </div>
        </section>

        {/* Fonctionnalités */}
        <section className="px-5 py-16 md:px-10 lg:py-28">
          <div className="mx-auto max-w-[1180px]">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-[#a4573e]">{tL("Ce qui est inclus", "What is included", "Qué incluye")}</p>
            <h2 className="max-w-[760px] text-[34px] font-normal leading-[1.05] md:text-[48px]">
              {tL("Tout le travail d’une agence, du premier contact au contrat", "All of an agency’s work, from first contact to contract", "Todo el trabajo de una agencia, del primer contacto al contrato")}
            </h2>
            <ul className="mt-10 grid gap-px overflow-hidden border border-[#e3d9ca] bg-[#e3d9ca] sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, text }, index) => (
                <li key={title} className="bg-[#fbf8f2]">
                  <Reveal delay={(index % 4) * 0.06} className="flex h-full flex-col gap-4 p-6 lg:p-7">
                    <Icon size={26} strokeWidth={1.4} className="text-primary" aria-hidden="true" />
                    <h3 className="text-[24px] font-medium leading-tight">{title}</h3>
                    <p className="text-[14px] leading-[1.75] text-[#4f4a43]">{text}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Bon de visite, étape par étape */}
        <section className="bg-[#211f1b] px-5 py-16 text-[#fbf8f2] md:px-10 lg:py-28">
          <div className="mx-auto grid max-w-[1180px] gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-[#e0a58f]">{tL("Bon de visite digital", "Digital viewing voucher", "Bono de visita digital")}</p>
              <h2 className="text-[34px] font-normal leading-[1.05] text-[#fbf8f2] md:text-[48px]">
                {tL("Fini le papier oublié dans la voiture", "No more paper left in the car", "Se acabó el papel olvidado en el coche")}
              </h2>
              <p className="mt-5 text-[15px] leading-[1.8] text-white/65">
                {tL(
                  "Le client signe sur son propre téléphone. Vous gardez une trace datée de chaque visite, sans imprimante.",
                  "The client signs on their own phone. You keep a dated record of every viewing, without a printer.",
                  "El cliente firma en su propio móvil. Usted conserva un registro fechado de cada visita, sin impresora.",
                )}
              </p>
            </div>
            <ol className="grid gap-px bg-white/10 sm:grid-cols-2">
              {voucherSteps.map((text, index) => (
                <li key={text} className="flex flex-col gap-3 bg-[#211f1b] p-6">
                  <span className="font-serif text-[40px] leading-none text-[#e0a58f]">{index + 1}</span>
                  <p className="text-[15px] leading-[1.7] text-white/80">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Terrain */}
        <section className="bg-[#ede5d8] px-5 py-16 md:px-10 lg:py-24">
          <div className="mx-auto grid max-w-[1180px] gap-8 md:grid-cols-2 md:gap-12">
            {field.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-5">
                <Icon size={28} strokeWidth={1.4} className="mt-1 shrink-0 text-[#a4573e]" aria-hidden="true" />
                <div>
                  <h2 className="text-[28px] font-normal leading-tight">{title}</h2>
                  <p className="mt-3 text-[15px] leading-[1.8] text-[#4f4a43]">{text}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-10 max-w-[1180px] text-[15px] text-[#4f4a43]">
            <Link to={lp("/catalogue")} className="underline decoration-[#a4573e]/50 underline-offset-4 hover:text-[#a4573e]">
              {tL("Voir le site public en action : notre catalogue", "See the public site at work: our catalogue", "Ver la web pública en acción: nuestro catálogo")}
            </Link>
          </p>
        </section>

        {/* Comment on démarre + appel à l'action */}
        <section className="px-5 py-16 md:px-10 lg:py-28">
          <div className="mx-auto max-w-[1180px]">
            <h2 className="text-[34px] font-normal leading-[1.05] md:text-[48px]">{tL("Comment on démarre", "How we start", "Cómo empezamos")}</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map(({ title, text }, index) => (
                <li key={title} className="border-t border-[#211f1b]/20 pt-5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#a4573e]">{tL("Étape", "Step", "Paso")} {index + 1}</span>
                  <h3 className="mt-2 text-[26px] font-medium leading-tight">{title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.75] text-[#4f4a43]">{text}</p>
                </li>
              ))}
            </ol>

            <div className="mt-14 flex flex-col gap-6 bg-[#a4573e] px-6 py-10 text-white md:px-12 lg:flex-row lg:items-center lg:justify-between lg:py-14">
              <h2 className="max-w-[560px] text-[30px] font-normal leading-[1.1] text-white md:text-[40px]">
                {tL("Envie de le voir sur votre téléphone ?", "Want to see it on your phone?", "¿Quiere verlo en su móvil?")}
              </h2>
              <div className="flex flex-col gap-3 sm:flex-row">
                {whatsapp && (
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center justify-center gap-3 bg-[#fbf8f2] px-6 text-xs font-medium uppercase tracking-[0.16em] text-[#211f1b] transition-colors duration-200 hover:bg-[#211f1b] hover:text-[#fbf8f2]">
                    <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" />
                    WhatsApp
                  </a>
                )}
                <Link to={contactLink} className="flex min-h-14 items-center justify-center gap-3 border border-white/60 px-6 text-xs font-medium uppercase tracking-[0.16em] text-white transition-colors duration-200 hover:bg-white hover:text-[#a4573e]">
                  {tL("Formulaire de contact", "Contact form", "Formulario de contacto")}
                  <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

/** Illustration of the voucher screen the client sees: labels only, no real data. */
function VoucherMock({ tL }: { tL: (fr: string, en: string, es: string) => string }) {
  const rows = [tL("Nom complet", "Full name", "Nombre completo"), tL("Téléphone", "Phone", "Teléfono"), tL("E-mail", "Email", "Correo")];
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-[320px] rounded-[34px] border border-[#d8cbb6] bg-white p-3 shadow-[0_30px_60px_-30px_rgba(33,31,27,0.35)]">
      <div className="rounded-[26px] bg-[#fbf8f2] px-5 pb-6 pt-7">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#a4573e]">{tL("Bon de visite", "Viewing voucher", "Bono de visita")}</p>
        <p className="mt-2 font-serif text-[26px] leading-tight">{tL("Confirmez votre visite", "Confirm your viewing", "Confirme su visita")}</p>
        <div className="mt-5 space-y-3">
          {rows.map((label) => (
            <div key={label}>
              <p className="text-[11px] font-semibold text-[#4f4a43]">{label}</p>
              <div className="mt-1 h-9 rounded-md border border-[#e3d9ca] bg-white" />
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] font-semibold text-[#4f4a43]">{tL("Signature", "Signature", "Firma")}</p>
        <div className="mt-1 flex h-20 items-center justify-center rounded-md border border-dashed border-[#d8cbb6] bg-white">
          <svg viewBox="0 0 160 50" className="h-12 w-40 text-[#211f1b]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 34c10-18 18-24 22-16s-6 22 2 18 14-26 22-22-4 24 4 22 12-16 18-14 2 12 8 12 14-10 22-12 18 2 28-4" />
          </svg>
        </div>
        <div className="mt-5 flex h-11 items-center justify-center rounded-md bg-primary text-[12px] font-medium uppercase tracking-[0.14em] text-primary-foreground">
          {tL("Signer le bon", "Sign the voucher", "Firmar el bono")}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mail, Menu, MessageCircle, Phone, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { useLocalePath } from "@/hooks/useLocalePath";
import { languageSwitchPath, stripLang } from "@/i18n/routing";

const Header = () => {
  const { t } = useTranslation();
  const tL = useLocalizedText();
  const location = useLocation();
  const { lang: currentLanguage, lp } = useLocalePath();
  const basePath = stripLang(location.pathname);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { to: "/", label: t("nav.accueil") },
    { to: "/catalogue", label: t("nav.catalogue") },
    { to: "/demande", label: tL("Décrire ma recherche", "Tell us what you need", "Cuéntenos qué busca") },
    { to: "/proprietaires", label: tL("Propriétaires", "Owners", "Propietarios") },
    { to: "/blog", label: t("nav.blog") },
    // Hidden from the desktop bar below xl so the logo keeps its room (still in the mobile menu and footer).
    { to: "/solution-agences", label: tL("Pour les agences", "For agencies", "Para agencias"), wideOnly: true },
    { to: "/contact", label: t("nav.contact") },
  ];

  const active = (to: string) => to === "/" ? basePath === "/" : basePath.startsWith(to);
  const nextLanguage = currentLanguage === "fr" ? "en" : currentLanguage === "en" ? "es" : "fr";
  const overHomeHero = basePath === "/" && !scrolled && !open;

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-[70] h-16 transition-colors duration-300 ${overHomeHero ? "border-transparent bg-transparent" : "border-b border-[#2b2722]/10 bg-[#f6f1e8]/95 backdrop-blur-xl"}`}>
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-5 md:px-10">
          <Link to={lp("/")} className={`whitespace-nowrap font-serif text-[22px] tracking-[-0.02em] transition-colors md:text-[26px] ${overHomeHero ? "text-white" : "text-[#211f1b]"}`}>
            Live In Marrakech
          </Link>

          <nav className="hidden items-center gap-4 lg:flex xl:gap-8" aria-label="Navigation principale">
            {links.map(({ to, label, wideOnly }) => (
              <Link
                key={to}
                to={lp(to)}
                className={`${wideOnly ? "hidden xl:inline " : ""}relative whitespace-nowrap py-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors xl:tracking-[0.2em] duration-200 ${overHomeHero ? (active(to) ? "text-white" : "text-white/80 hover:text-white") : active(to) ? "text-[#a4573e]" : "text-[#5c574f] hover:text-[#211f1b]"}`}
              >
                {label}
                {active(to) && <span className={`absolute inset-x-0 -bottom-1 h-px ${overHomeHero ? "bg-[#e7b39f]" : "bg-[#a4573e]"}`} />}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex xl:gap-4">
            <LanguageSwitcher variant={overHomeHero ? "light" : "dark"} />
            <span className={`h-5 w-px transition-colors ${overHomeHero ? "bg-white/30" : "bg-[#2b2722]/15"}`} />
            <a href="tel:+212605387041" aria-label="Téléphoner" className={`transition-colors hover:text-[#a4573e] ${overHomeHero ? "text-white/85" : "text-[#5c574f]"}`}>
              <Phone size={17} strokeWidth={1.4} />
            </a>
            <a href="mailto:contact@liveinmarrakech.com" aria-label="Envoyer un e-mail" className={`transition-colors hover:text-[#a4573e] ${overHomeHero ? "text-white/85" : "text-[#5c574f]"}`}>
              <Mail size={17} strokeWidth={1.4} />
            </a>
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <Link
              to={languageSwitchPath(location.pathname, location.search, nextLanguage)}
              hrefLang={nextLanguage}
              className={`grid min-h-11 min-w-11 place-items-center text-[13px] font-medium uppercase tracking-[0.16em] transition-colors ${overHomeHero ? "text-white" : "text-[#211f1b]"}`}
              aria-label={`Changer la langue, langue actuelle ${currentLanguage.toUpperCase()}`}
            >
              {currentLanguage.toUpperCase()}
            </Link>
            <button
              type="button"
              className={`grid h-11 w-11 place-items-center transition-colors ${overHomeHero ? "text-white" : "text-[#211f1b]"}`}
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={open}
            >
              {open ? <X size={25} strokeWidth={1.25} /> : <Menu size={25} strokeWidth={1.25} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] bg-[#f6f1e8] px-6 pb-8 pt-28 lg:hidden"
          >
            <nav className="space-y-2">
              {links.map(({ to, label }, index) => (
                <motion.div key={to} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
                  <Link to={lp(to)} className={`block border-b border-[#2b2722]/10 py-4 font-serif text-3xl ${active(to) ? "text-[#a4573e]" : "text-[#211f1b]"}`}>
                    {label}
                  </Link>
                </motion.div>
              ))}
            </nav>
            <div className="mt-10 flex items-center justify-between">
              <LanguageSwitcher variant="dark" />
              <a href="https://wa.me/212605387041" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 bg-[#5f6746] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-white">
                <MessageCircle size={16} /> WhatsApp
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;

import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MapPin, Phone, Mail, Send, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import Breadcrumbs from "@/components/Breadcrumbs";
import { breadcrumbJsonLd } from "@/lib/breadcrumbs";
import { Reveal, PageTransition } from "@/components/motion/Animations";
import { toast } from "sonner";
import { insertWithOrigin } from "@/lib/social/attribution";
import slide3 from "@/assets/slide2.webp";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { useLocalePath } from "@/hooks/useLocalePath";

const Contact = () => {
  const { t } = useTranslation();
  const tL = useLocalizedText();
  const { lp } = useLocalePath();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });

  // « ?sujet=solution-agences » (page Solution pour agences) : message prérempli, posé après
  // l’hydratation pour garder le HTML pré-rendu identique.
  const { search } = useLocation();
  const agencyMessage = tL(
    "Bonjour, je dirige une agence immobilière et je souhaite une démonstration de votre système de gestion (biens, clients, contrats, bons de visite).",
    "Hello, I run a real estate agency and would like a demo of your management system (properties, clients, contracts, viewing vouchers).",
    "Hola, dirijo una inmobiliaria y me gustaría una demostración de su sistema de gestión (inmuebles, clientes, contratos, bonos de visita).",
  );
  useEffect(() => {
    if (new URLSearchParams(search).get("sujet") !== "solution-agences") return;
    setFormData((prev) => (prev.message ? prev : { ...prev, message: agencyMessage }));
  }, [search, agencyMessage]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      toast.error(tL("Veuillez remplir tous les champs obligatoires.", "Please fill in all required fields.", "Por favor, complete todos los campos obligatorios."));
      return;
    }

    setLoading(true);
    try {
      const { error } = await insertWithOrigin("contact_messages", {
        name: formData.name,
        email: formData.email,
        phone: formData.phone || null,
        message: formData.message,
      });

      if (error) throw error;

      setSubmitted(true);
      toast.success(
        tL(
          "Votre message a été envoyé avec succès. Notre équipe vous contactera dans les plus brefs délais.",
          "Your message has been sent successfully. Our team will contact you shortly.",
          "Su mensaje ha sido enviado con éxito. Nuestro equipo se pondrá en contacto con usted en breve."
        )
      );
      setFormData({ name: "", email: "", phone: "", message: "" });
    } catch (err) {
      toast.error(
        tL(
          "Une erreur est survenue. Veuillez réessayer ou nous contacter par WhatsApp.",
          "An error occurred. Please try again or contact us via WhatsApp.",
          "Ocurrió un error. Inténtelo de nuevo o contáctenos por WhatsApp."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const crumbs = [{ name: tL("Accueil", "Home", "Inicio"), path: lp("/") }, { name: tL("Contact", "Contact", "Contacto"), path: lp("/contact") }];

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAF8F3] text-[#0A0A0A]">
        <SEOHead
          title={tL("Contactez-nous", "Contact Us", "Contáctenos")}
          description={tL(
            "Contactez l'agence immobilière Live In Marrakech. Téléphone, WhatsApp et e-mail pour la location et l’achat à Marrakech.",
            "Contact the Live In Marrakech real estate agency. Phone, WhatsApp and email for renting and buying in Marrakech.",
            "Contacte con la agencia inmobiliaria Live In Marrakech. Teléfono, WhatsApp y correo para alquilar y comprar en Marrakech."
          )}
          schema={breadcrumbJsonLd(crumbs)}
        />

        <Header />

        {/* ─── Hero Section with real local Riad asset ──────────────────── */}
        <section className="relative h-[50vh] md:h-[60vh] bg-black overflow-hidden flex items-center justify-center">
          <div className="absolute inset-0">
            <img
              src={slide3}
              alt={tL("La Koutoubia et l’Atlas au coucher du soleil", "The Koutoubia and the Atlas at sunset", "La Kutubía y el Atlas al atardecer")}
              width={1024}
              height={1024}
              className="w-full h-full object-cover opacity-60 scale-105"
            />
            <div
              className="absolute inset-0"
              style={{
                background: "linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.7) 100%)",
              }}
            />
          </div>

          <div className="relative z-10 text-center px-4 sm:px-6">
            <Breadcrumbs crumbs={crumbs} className="mb-5 justify-center !text-white/60" />
            <p className="anim-enter text-white/60 text-[10px] md:text-xs tracking-[0.3em] uppercase font-sans font-light mb-4">
              {tL("ENTRER EN CONTACT", "GET IN TOUCH", "PONERSE EN CONTACTO")}
            </p>
            <h1 style={{ animationDelay: "0.15s" }} className="anim-enter text-white font-serif text-4xl sm:text-5xl md:text-6xl font-light tracking-[0.02em] leading-tight">
              {t("nav.contact")}
            </h1>
          </div>
        </section>

        {/* ─── Main Content ────────────────────────────────────────── */}
        <section className="py-20 md:py-28">
          <div className="container mx-auto px-4 sm:px-6 md:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-20">
              
              {/* Left Column — Contact Information (5 cols) */}
              <div className="lg:col-span-5 space-y-12">
                <Reveal>
                  <span className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground font-sans block mb-3">
                    {tL("COORDONNÉES", "CONTACT DETAILS", "DATOS DE CONTACTO")}
                  </span>
                  <h2 className="font-serif text-3xl md:text-4xl font-light mb-6">
                    {tL("Nous aimerions avoir de vos nouvelles.", "We would love to hear from you.", "Nos encantaría saber de usted.")}
                  </h2>
                  <p className="text-muted-foreground font-light leading-relaxed">
                    {tL(
                      "Achat, location à l’année ou sous-location pour Airbnb : écrivez-nous ou appelez-nous, nous répondons à vos questions et organisons les visites, sur place ou en vidéo. Un séjour de courte durée ? Demandez-nous, nous cherchons pour vous.",
                      "Purchase, long-term rental or a sublet to run as an Airbnb: write to us or call us, we answer your questions and arrange viewings, in person or by video. Looking for a short stay? Just ask, we will search for you.",
                      "Compra, alquiler de larga duración o subarriendo para Airbnb: escríbanos o llámenos, respondemos a sus preguntas y organizamos las visitas, en persona o por vídeo. ¿Busca una estancia corta? Pregúntenos y buscamos por usted."
                    )}
                  </p>
                </Reveal>

                {/* Direct info cards */}
                <div className="space-y-6">
                  <Reveal delay={0.1}>
                    <div className="flex items-start gap-5 p-5 bg-white border border-[#0A0A0A]/5 rounded-sm">
                      <div className="w-11 h-11 shrink-0 border border-[#0A0A0A]/10 flex items-center justify-center bg-[#FAF8F3]">
                        <MapPin size={18} strokeWidth={1.25} />
                      </div>
                      <div>
                        <h3 className="font-serif text-base mb-1">{tL("Notre Adresse", "Our Address", "Nuestra Dirección")}</h3>
                        <p className="text-muted-foreground text-sm font-light leading-relaxed">
                          {t("footer.adresse")}
                        </p>
                      </div>
                    </div>
                  </Reveal>

                  <Reveal delay={0.2}>
                    <div className="flex items-start gap-5 p-5 bg-white border border-[#0A0A0A]/5 rounded-sm">
                      <div className="w-11 h-11 shrink-0 border border-[#0A0A0A]/10 flex items-center justify-center bg-[#FAF8F3]">
                        <Phone size={18} strokeWidth={1.25} />
                      </div>
                      <div>
                        <h3 className="font-serif text-base mb-1">{tL("Téléphone & WhatsApp", "Phone & WhatsApp", "Teléfono & WhatsApp")}</h3>
                        <a
                          href="tel:+212605387041"
                          className="block text-[#0A0A0A] hover:underline text-sm font-light leading-relaxed"
                        >
                          +212 6 05 38 70 41
                        </a>
                        <a
                          href="https://wa.me/212605387041"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-emerald-600 hover:underline text-xs tracking-wider uppercase font-medium mt-1 font-sans"
                        >
                          <span>{tL("Discussion instantanée", "Instant Chat", "Chat Instantáneo")}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        </a>
                      </div>
                    </div>
                  </Reveal>

                  <Reveal delay={0.3}>
                    <div className="flex items-start gap-5 p-5 bg-white border border-[#0A0A0A]/5 rounded-sm">
                      <div className="w-11 h-11 shrink-0 border border-[#0A0A0A]/10 flex items-center justify-center bg-[#FAF8F3]">
                        <Mail size={18} strokeWidth={1.25} />
                      </div>
                      <div>
                        <h3 className="font-serif text-base mb-1">{tL("Adresse E-mail", "Email Address", "Dirección de Correo")}</h3>
                        <a
                          href="mailto:contact@liveinmarrakech.com"
                          className="block text-[#0A0A0A] hover:underline text-sm font-light leading-relaxed"
                        >
                          contact@liveinmarrakech.com
                        </a>
                      </div>
                    </div>
                  </Reveal>
                </div>
              </div>

              {/* Right Column — Contact Form (7 cols) */}
              <div className="lg:col-span-7 bg-white p-8 md:p-12 border border-[#0A0A0A]/5 shadow-sm rounded-sm">
                <Reveal delay={0.1}>
                  {submitted ? (
                    <div className="text-center py-12 space-y-6">
                      <div className="w-16 h-16 bg-[#FAF8F3] border border-emerald-500/20 text-emerald-600 flex items-center justify-center rounded-full mx-auto">
                        <CheckCircle2 size={32} strokeWidth={1.25} />
                      </div>
                      <div className="space-y-2">
                        <h3 className="font-serif text-2xl">
                          {tL("Merci beaucoup !", "Thank you!", "¡Muchas gracias!")}
                        </h3>
                        <p className="text-muted-foreground text-sm font-light max-w-sm mx-auto leading-relaxed">
                          {tL(
                            "Votre demande a bien été reçue. Un de nos conseillers privés vous contactera dans les plus brefs délais.",
                            "Your inquiry has been received. One of our private advisors will get back to you shortly.",
                            "Su solicitud ha sido recibida. Uno de nuestros asesores privados se pondrá en contacto con usted en breve."
                          )}
                        </p>
                      </div>
                      <button
                        onClick={() => setSubmitted(false)}
                        className="inline-block border border-[#0A0A0A] px-8 py-3 text-[10px] tracking-[0.2em] uppercase font-sans font-medium hover:bg-[#0A0A0A] hover:text-white transition-all duration-300"
                      >
                        {tL("Envoyer un autre message", "Send another message", "Enviar otro mensaje")}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Name Input */}
                        <div className="space-y-2">
                          <label className="text-[10px] tracking-widest uppercase font-sans font-medium text-muted-foreground">
                            {tL("Votre Nom *", "Your Name *", "Su Nombre *")}
                          </label>
                          <input
                            type="text"
                            name="name"
                            required
                            value={formData.name}
                            onChange={handleChange}
                            placeholder={tL("Ex: Jean Dupont", "John Doe", "Ej: Juan Pérez")}
                            className="w-full h-12 px-4 bg-[#FAF8F3] border border-[#0A0A0A]/10 text-sm font-sans font-light focus:outline-none focus:border-[#0A0A0A]/30 transition-colors"
                          />
                        </div>

                        {/* Phone Input */}
                        <div className="space-y-2">
                          <label className="text-[10px] tracking-widest uppercase font-sans font-medium text-muted-foreground">
                            {tL("Numéro de Téléphone", "Phone Number", "Número de Teléfono")}
                          </label>
                          <input
                            type="tel"
                            name="phone"
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder="e.g. +33 6..."
                            className="w-full h-12 px-4 bg-[#FAF8F3] border border-[#0A0A0A]/10 text-sm font-sans font-light focus:outline-none focus:border-[#0A0A0A]/30 transition-colors"
                          />
                        </div>
                      </div>

                      {/* Email Input */}
                      <div className="space-y-2">
                        <label className="text-[10px] tracking-widest uppercase font-sans font-medium text-muted-foreground">
                          {tL("Adresse E-mail *", "Email Address *", "Dirección de Correo *")}
                        </label>
                        <input
                          type="email"
                          name="email"
                          required
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="name@example.com"
                          className="w-full h-12 px-4 bg-[#FAF8F3] border border-[#0A0A0A]/10 text-sm font-sans font-light focus:outline-none focus:border-[#0A0A0A]/30 transition-colors"
                        />
                      </div>

                      {/* Message Input */}
                      <div className="space-y-2">
                        <label className="text-[10px] tracking-widest uppercase font-sans font-medium text-muted-foreground">
                          {tL("Votre Message *", "Your Message *", "Su Mensaje *")}
                        </label>
                        <textarea
                          name="message"
                          required
                          rows={6}
                          value={formData.message}
                          onChange={handleChange}
                          placeholder={tL(
                            "Décrivez-nous votre projet immobilier...",
                            "Tell us about your real estate plans...",
                            "Cuéntenos sobre sus planes inmobiliarios..."
                          )}
                          className="w-full p-4 bg-[#FAF8F3] border border-[#0A0A0A]/10 text-sm font-sans font-light focus:outline-none focus:border-[#0A0A0A]/30 transition-colors resize-none"
                        />
                      </div>

                      {/* Submit Button */}
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 bg-[#0A0A0A] text-white flex items-center justify-center gap-2
                          text-[10px] tracking-[0.2em] uppercase font-sans font-medium
                          hover:bg-[#0A0A0A]/85 disabled:opacity-50 transition-colors"
                      >
                        {loading ? (
                          <span>{tL("Envoi en cours...", "Sending...", "Enviando...")}</span>
                        ) : (
                          <>
                            <span>{tL("Envoyer le Message", "Send Message", "Enviar Mensaje")}</span>
                            <Send size={12} />
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </Reveal>
              </div>

            </div>

            {/* ─── Interactive Map Section ────────────────────────────────── */}
            <Reveal delay={0.4}>
              <div className="mt-20 border border-[#0A0A0A]/5 rounded-sm overflow-hidden shadow-sm">
                <div className="bg-white p-6 border-b border-[#0A0A0A]/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-serif text-lg mb-1">{tL("Nos Bureaux à Marrakech", "Our Offices in Marrakech", "Nuestras Oficinas en Marrakech")}</h3>
                    <p className="text-muted-foreground text-xs font-light">
                      {tL("Venez nous rencontrer au cœur de l'Hivernage", "Come meet us in the heart of Hivernage", "Venga a conocernos en el corazón de Hivernage")}
                    </p>
                  </div>
                  <a 
                    href="https://maps.google.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-block border border-[#0A0A0A] px-5 py-2.5 text-[9px] tracking-[0.2em] uppercase font-sans font-medium hover:bg-[#0A0A0A] hover:text-white transition-all duration-300 self-start sm:self-auto"
                  >
                    {tL("Ouvrir dans Google Maps", "Open in Google Maps", "Abrir en Google Maps")}
                  </a>
                </div>
                <div className="relative w-full h-[400px] bg-[#FAF8F3]">
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3397.356262483861!2d-8.019777!3d31.623444!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzHCsDM3JzI0LjQiTiA4wrAwMTcxMS4yIlc!5e0!3m2!1sfr!2sma!4v1700000000000!5m2!1sfr!2sma"
                    width="100%"
                    height="100%"
                    style={{ border: 0, filter: "grayscale(1) contrast(1.1) opacity(0.85)" }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    title="Live In Marrakech Office Location"
                  />
                </div>
              </div>
            </Reveal>

          </div>
        </section>

        <Footer />
      </div>
    </PageTransition>
  );
};

export default Contact;

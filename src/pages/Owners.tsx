import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import InfoPageLayout from "@/components/InfoPageLayout";
import { useLocalePath } from "@/hooks/useLocalePath";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { propertiesQueryOptions } from "@/hooks/useBiens";
import { BASE_URL } from "@/hooks/useSEO";
import { AGENCY } from "@/content/agency";
import { AFTERCARE } from "@/content/aftercare";
import { landingPath } from "@/content/landings";
import { pricedAvailableListings } from "@/lib/listingDisplay";
import type { Bien } from "@/types/property";

// Page for owners who want to rent out a villa or an apartment (long term, or to a tenant who sublets
// with their written consent). Only confirmed facts: 1-year lease, tenant ID only, deposit set per
// property, remote signature, visit vouchers, follow-up after signing. Rents come from our listings.
export default function Owners() {
  const { lang, lp } = useLocalePath();
  const tL = useLocalizedText();
  const { data: properties = [] } = useQuery(propertiesQueryOptions({ statut: ["publie", "vendu-loue"] }));
  const after = AFTERCARE[lang];

  const format = (value: number, devise: string) => `${new Intl.NumberFormat(lang).format(value)} ${devise}`;
  const rentRange = (type: Bien["type"]) => {
    const values = pricedAvailableListings(properties.filter((property) => property.type === type), "location-longue-duree");
    const same = values.filter((item) => item.devise === (values[0]?.devise || "MAD")).map((item) => item.value);
    if (!same.length) return null;
    const devise = values[0].devise;
    const [low, high] = [Math.min(...same), Math.max(...same)];
    return { count: same.length, text: low === high ? format(low, devise) : `${format(low, devise)} – ${format(high, devise)}` };
  };
  const villas = rentRange("villa");
  const apartments = rentRange("appartement");
  const perMonth = tL(" par mois", " a month", " al mes");

  const whatsapp = `https://wa.me/212605387041?text=${encodeURIComponent(tL(
    "Bonjour, je suis propriétaire d’un bien à Marrakech et je souhaite le louer.",
    "Hello, I own a property in Marrakech and would like to rent it out.",
    "Hola, soy propietario de un inmueble en Marrakech y quiero alquilarlo.",
  ))}`;

  const rentsAnswer = villas || apartments
    ? tL(
      `Dans notre catalogue, ${villas ? `les villas disponibles à l’année se louent ${villas.text}${perMonth}` : ""}${villas && apartments ? " et " : ""}${apartments ? `les appartements ${apartments.text}${perMonth}` : ""}. Le loyer dépend surtout de la zone, de la surface, du nombre de chambres, de la piscine et du mobilier : nous en parlons avec vous à partir des biens comparables.`,
      `In our catalogue, ${villas ? `villas available by the year rent for ${villas.text}${perMonth}` : ""}${villas && apartments ? " and " : ""}${apartments ? `apartments for ${apartments.text}${perMonth}` : ""}. The rent depends mostly on the area, size, number of bedrooms, pool and furniture: we discuss it with you based on comparable homes.`,
      `En nuestro catálogo, ${villas ? `las villas disponibles por años se alquilan por ${villas.text}${perMonth}` : ""}${villas && apartments ? " y " : ""}${apartments ? `los pisos por ${apartments.text}${perMonth}` : ""}. El alquiler depende sobre todo de la zona, la superficie, los dormitorios, la piscina y el mobiliario: lo hablamos con usted a partir de inmuebles comparables.`,
    )
    : tL(
      "Le loyer dépend surtout de la zone, de la surface, du nombre de chambres, de la piscine et du mobilier : nous en parlons avec vous à partir des biens comparables de notre catalogue.",
      "The rent depends mostly on the area, size, number of bedrooms, pool and furniture: we discuss it with you based on comparable homes in our catalogue.",
      "El alquiler depende sobre todo de la zona, la superficie, los dormitorios, la piscina y el mobiliario: lo hablamos con usted a partir de inmuebles comparables de nuestro catálogo.",
    );

  const faq = [
    {
      q: tL("Quelle agence peut louer ma villa à l’année à Marrakech ?", "Which agency can rent out my villa long term in Marrakech?", "¿Qué agencia puede alquilar mi villa por años en Marrakech?"),
      a: tL(
        "Live In Marrakech est spécialisée dans la location à l’année de villas et d’appartements à Marrakech et dans ses environs. Nous trouvons le locataire, organisons les visites sur place ou en vidéo, faisons signer un bail d’un an minimum, sur place ou à distance, puis restons votre contact pendant la location.",
        "Live In Marrakech specialises in long-term rentals of villas and apartments in and around Marrakech. We find the tenant, arrange viewings on site or by video, have a lease of one year minimum signed, in person or remotely, and stay your contact throughout the tenancy.",
        "Live In Marrakech está especializada en el alquiler por años de villas y pisos en Marrakech y alrededores. Encontramos al inquilino, organizamos las visitas en persona o por vídeo, firmamos un contrato de un año como mínimo, en persona o a distancia, y seguimos siendo su contacto durante el alquiler.",
      ),
    },
    { q: tL("Combien puis-je louer ma villa à Marrakech ?", "How much can I rent my villa for in Marrakech?", "¿Por cuánto puedo alquilar mi villa en Marrakech?"), a: rentsAnswer },
    {
      q: tL("J’habite à l’étranger : pouvez-vous suivre la location ?", "I live abroad: can you look after the rental?", "Vivo en el extranjero: ¿pueden ocuparse del alquiler?"),
      a: tL(
        "Oui. Le bail peut être signé à distance par un lien sécurisé, et après la signature nous suivons le bien et les locataires : artisans de confiance pour les réparations, entretien, lien avec le locataire. Vous gardez un seul interlocuteur, joignable sur WhatsApp.",
        "Yes. The lease can be signed remotely through a secure link, and after signing we look after the property and the tenants: trusted tradespeople for repairs, upkeep and a go-between with the tenant. You keep one contact, reachable on WhatsApp.",
        "Sí. El contrato puede firmarse a distancia con un enlace seguro y, después de la firma, seguimos el inmueble y a los inquilinos: profesionales de confianza para las reparaciones, mantenimiento y enlace con el inquilino. Tiene un solo interlocutor, disponible por WhatsApp.",
      ),
    },
    {
      q: tL("Comment le locataire est-il sélectionné ?", "How is the tenant chosen?", "¿Cómo se elige al inquilino?"),
      a: tL(
        "Chaque visiteur signe un bon de visite. Le locataire présente son passeport ou sa carte d’identité, signe un bail écrit d’un an minimum et verse le dépôt de garantie fixé pour votre bien. Un état des lieux est fait à l’entrée et à la sortie. La décision finale vous appartient.",
        "Every visitor signs a viewing voucher. The tenant shows a passport or ID card, signs a written lease of one year minimum and pays the deposit set for your property. An inventory is made at check-in and check-out. The final decision is yours.",
        "Cada visitante firma un bono de visita. El inquilino presenta su pasaporte o documento de identidad, firma un contrato escrito de un año como mínimo y paga la fianza fijada para su inmueble. Se hace un estado de entrada y de salida. La decisión final es suya.",
      ),
    },
    {
      q: tL("Puis-je louer à quelqu’un qui fera de l’Airbnb ?", "Can I rent to someone who will run it as an Airbnb?", "¿Puedo alquilar a alguien que lo explote en Airbnb?"),
      a: tL(
        "Oui, si vous l’autorisez par écrit : c’est la sous-location. Le locataire vous verse un loyer fixe chaque mois et exploite le bien en location touristique, à sa charge et sous sa responsabilité. La loi n° 67-12 interdit la sous-location sans l’accord écrit du propriétaire : l’autorisation et ses conditions figurent dans le bail.",
        "Yes, if you allow it in writing: this is subletting. The tenant pays you a fixed monthly rent and runs the home as a holiday let, at their own cost and responsibility. Law No. 67-12 forbids subletting without the owner’s written consent: the permission and its conditions are written into the lease.",
        "Sí, si lo autoriza por escrito: es el subarriendo. El inquilino le paga un alquiler fijo cada mes y explota el inmueble como alquiler turístico, a su cargo y bajo su responsabilidad. La Ley n.º 67-12 prohíbe el subarriendo sin el permiso escrito del propietario: el permiso y sus condiciones figuran en el contrato.",
      ),
    },
    {
      q: tL("Combien coûte votre service ?", "How much does your service cost?", "¿Cuánto cuesta su servicio?"),
      a: tL(
        "Nos honoraires sont convenus avec vous avant la mise en location. Le suivi après la signature est compris ; seul le suivi d’un gros chantier peut être facturé à part, toujours avec votre accord.",
        "Our fees are agreed with you before the property is put up for rent. The follow-up after signing is included; only overseeing a large project may be charged separately, always with your agreement.",
        "Nuestros honorarios se acuerdan con usted antes de poner el inmueble en alquiler. El seguimiento después de la firma está incluido; solo el seguimiento de una obra importante puede facturarse aparte, siempre con su acuerdo.",
      ),
    },
  ];

  const h1 = tL("Propriétaires : louer votre villa ou appartement à Marrakech", "Owners: rent out your villa or apartment in Marrakech", "Propietarios: alquile su villa o piso en Marrakech");
  return (
    <InfoPageLayout
      path="/proprietaires"
      h1={h1}
      title={tL("Louer votre villa à Marrakech : agence pour propriétaires", "Rent out your villa in Marrakech: agency for owners", "Alquilar su villa en Marrakech: agencia para dueños")}
      description={tL(
        "Propriétaire d’une villa ou d’un appartement à Marrakech ? Nous trouvons un locataire à l’année, faisons signer le bail et suivons le bien, même à distance.",
        "Own a villa or apartment in Marrakech? We find a long-term tenant, get the lease signed and look after the property, even while you live abroad.",
        "¿Tiene una villa o un piso en Marrakech? Encontramos inquilino por años, firmamos el contrato y seguimos el inmueble, incluso si vive fuera.",
      )}
      schema={[
        {
          "@context": "https://schema.org",
          "@type": "Service",
          "inLanguage": lang,
          "name": h1,
          "serviceType": tL("Location longue durée et gestion locative", "Long-term letting and property management", "Alquiler de larga duración y gestión de alquileres"),
          "provider": { "@id": `${BASE_URL}/#business` },
          "areaServed": { "@type": "City", "name": "Marrakech" },
          "url": `${BASE_URL}${lp("/proprietaires")}`,
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "inLanguage": lang,
          "mainEntity": faq.map(({ q, a }) => ({ "@type": "Question", "name": q, "acceptedAnswer": { "@type": "Answer", "text": a } })),
        },
      ]}
    >
      <section>
        <p>
          {tL(
            "Live In Marrakech loue à l’année les villas et appartements de propriétaires à Marrakech et dans ses environs, à des familles, des expatriés et des résidents qui s’installent. Nous trouvons le locataire, organisons les visites, faisons signer le bail, y compris à distance, puis restons votre contact pendant toute la location.",
            "Live In Marrakech rents out owners’ villas and apartments by the year in and around Marrakech, to families, expats and residents settling in the city. We find the tenant, arrange the viewings, have the lease signed, remotely if needed, and stay your contact throughout the tenancy.",
            "Live In Marrakech alquila por años las villas y pisos de propietarios en Marrakech y alrededores, a familias, expatriados y residentes que se instalan. Encontramos al inquilino, organizamos las visitas, firmamos el contrato, también a distancia, y seguimos siendo su contacto durante todo el alquiler.",
          )}
        </p>
        <p>
          <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
            <MessageCircle size={16} aria-hidden="true" /> {tL("Présenter mon bien sur WhatsApp", "Tell us about my property on WhatsApp", "Presentar mi inmueble por WhatsApp")}
          </a>{" "}
          · <a href={`tel:${AGENCY.phone}`}>{AGENCY.phoneDisplay}</a> · <Link to={lp("/contact")}>{tL("Formulaire de contact", "Contact form", "Formulario de contacto")}</Link>
        </p>
      </section>

      <section>
        <h2>{tL("Comment ça se passe", "How it works", "Cómo funciona")}</h2>
        <ol className="mt-2 list-decimal pl-5">
          <li>{tL("Vous nous présentez le bien : adresse, photos, loyer souhaité, meublé ou vide.", "You tell us about the property: address, photos, expected rent, furnished or not.", "Nos presenta el inmueble: dirección, fotos, alquiler deseado, amueblado o no.")}</li>
          <li>{tL("Nous publions l’annonce sur notre site, en français, en anglais et en espagnol, et la proposons aux clients qui cherchent à louer.", "We publish the listing on our website in French, English and Spanish, and offer it to clients looking to rent.", "Publicamos el anuncio en nuestra web en francés, inglés y español, y lo ofrecemos a los clientes que buscan alquilar.")}</li>
          <li>{tL("Nous organisons les visites, sur place ou en vidéo en direct pour les candidats encore à l’étranger. Chaque visiteur signe un bon de visite.", "We arrange the viewings, in person or by live video for applicants still abroad. Every visitor signs a viewing voucher.", "Organizamos las visitas, en persona o por vídeo en directo para los candidatos que siguen en el extranjero. Cada visitante firma un bono de visita.")}</li>
          <li>{tL("Le bail d’un an minimum est signé sur place ou à distance, par un lien sécurisé. Le locataire présente une pièce d’identité et verse le dépôt de garantie fixé pour votre bien.", "The lease of one year minimum is signed in person or remotely through a secure link. The tenant shows an ID and pays the deposit set for your property.", "El contrato de un año como mínimo se firma en persona o a distancia con un enlace seguro. El inquilino presenta un documento de identidad y paga la fianza fijada para su inmueble.")}</li>
          <li>{tL("Après la signature, nous restons votre contact et celui du locataire.", "After signing, we stay your contact and the tenant’s.", "Después de la firma, seguimos siendo su contacto y el del inquilino.")}</li>
        </ol>
      </section>

      <section>
        <h2>{tL("Quel loyer pour votre bien ?", "What rent for your property?", "¿Qué alquiler para su inmueble?")}</h2>
        <p>{rentsAnswer}</p>
        <p>
          {tL("Voir les loyers par type et par zone sur la page", "See rents by type and area on our", "Vea los alquileres por tipo y zona en la página")}{" "}
          <Link to={landingPath("location", lang)}>{tL("Location longue durée", "long-term rental page", "Alquiler de larga duración")}</Link>.
        </p>
      </section>

      <section>
        <h2>{tL("Location à l’année ou sous-location", "Long-term rental or sublet", "Alquiler por años o subarriendo")}</h2>
        <p>
          {tL(
            "La location à l’année convient à la plupart des biens : un locataire qui y habite, un loyer chaque mois, un bail d’un an minimum. Si vous l’acceptez, vous pouvez aussi louer à un locataire qui exploitera le bien en location touristique : il vous verse un loyer fixe et gère les voyageurs. Votre accord écrit et ses conditions figurent alors dans le bail.",
            "A long-term rental suits most homes: a tenant who lives there, a rent every month, a lease of one year minimum. If you agree, you can also rent to a tenant who will run the home as a holiday let: they pay you a fixed rent and handle the guests. Your written consent and its conditions are then written into the lease.",
            "El alquiler por años conviene a la mayoría de inmuebles: un inquilino que vive en él, un alquiler cada mes, un contrato de un año como mínimo. Si lo acepta, también puede alquilar a un inquilino que explotará el inmueble como alquiler turístico: le paga un alquiler fijo y gestiona a los viajeros. Su permiso escrito y sus condiciones figuran entonces en el contrato.",
          )}{" "}
          <Link to={landingPath("sous-location", lang)}>{tL("En savoir plus sur la sous-location", "More about subletting", "Más sobre el subarriendo")}</Link>.
        </p>
      </section>

      <section>
        <h2>{after.title}</h2>
        <p>{after.intro}</p>
        <ul>
          {after.services.map(({ id, title, text }) => (
            <li key={id}><strong>{title}</strong> — {text}</li>
          ))}
        </ul>
        <p>{after.pricing}</p>
      </section>

      <section>
        <h2>{tL("Questions fréquentes des propriétaires", "Owners’ frequently asked questions", "Preguntas frecuentes de los propietarios")}</h2>
        {faq.map(({ q, a }) => (
          <div key={q} className="mt-5">
            <h3 className="mb-1 text-lg font-medium text-[#211f1b]">{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>
    </InfoPageLayout>
  );
}

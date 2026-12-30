import type { Bien } from "@/types/property";
import { depositMonthsOf, fixedDepositMadOf, furnishedOf } from "@/content/zones";
import { getServices } from "@/lib/propertyServices";
import { useLocalizedText } from "@/hooks/useLocalizedText";
import { useLocalePath } from "@/hooks/useLocalePath";
import { formatPrice } from "@/lib/propertyDetail";

/** "Furnished · deposit 2 months" / "Unfurnished · deposit 1 month" on long-term rentals; nothing while not specified. */
export default function FurnishedBadge({ property, className = "", showDeposit = true }: { property: Pick<Bien, "id" | "meuble" | "reference" | "services" | "service">; className?: string; showDeposit?: boolean }) {
  const tL = useLocalizedText();
  const { lang } = useLocalePath();
  const fixedMad = fixedDepositMadOf(property);
  const fixedLabel = fixedMad === null ? null : formatPrice(fixedMad, "MAD", lang);
  const furnished = furnishedOf(property);
  const months = depositMonthsOf(property);
  if (furnished === null || !getServices(property as Bien).includes("location-longue-duree")) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${className}`}>
      <span className="bg-[#5f6746] px-2 py-1 font-semibold uppercase tracking-[0.1em] text-white">
        {furnished ? tL("Meublé", "Furnished", "Amueblado") : tL("Vide", "Unfurnished", "Sin amueblar")}
      </span>
      {showDeposit && <span className="text-[#655f56]">
        {fixedLabel !== null ? tL(`Caution : ${fixedLabel}`, `Deposit: ${fixedLabel}`, `Fianza: ${fixedLabel}`) : months === 1 ? tL("Caution : 1 mois", "Deposit: 1 month", "Fianza: 1 mes") : tL(`Caution : ${months} mois`, `Deposit: ${months} months`, `Fianza: ${months} meses`)}
      </span>}
    </span>
  );
}

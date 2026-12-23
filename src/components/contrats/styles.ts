/* Classes communes aux pages de contrat (/contrat/:jeton et /contrat/suivi/:jeton), publiques et mobiles d'abord. */
export const contratUi = {
  input: "h-12 w-full rounded-md border bg-white px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-[hsl(36_8%_55%)] focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25",
  label: "text-sm font-semibold text-foreground",
  errorText: "flex items-start gap-1.5 text-sm font-medium text-destructive",
  primaryBtn: "inline-flex h-14 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[hsl(15_42%_38%)] disabled:opacity-60",
  outlineBtn: "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-input bg-white px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60",
};

// The 14 allergens regulated in the UK (FSA) and Ireland (FSAI, S.I. 489/2014),
// from Annex II of Regulation (EU) No 1169/2011. Keys are stored in the database.
export const ALLERGENS = [
  { key: "celery", label: "Celery" },
  { key: "gluten", label: "Cereals containing gluten" },
  { key: "crustaceans", label: "Crustaceans" },
  { key: "eggs", label: "Eggs" },
  { key: "fish", label: "Fish" },
  { key: "lupin", label: "Lupin" },
  { key: "milk", label: "Milk" },
  { key: "molluscs", label: "Molluscs" },
  { key: "mustard", label: "Mustard" },
  { key: "tree_nuts", label: "Tree nuts" },
  { key: "peanuts", label: "Peanuts" },
  { key: "sesame", label: "Sesame" },
  { key: "soya", label: "Soya" },
  { key: "sulphites", label: "Sulphur dioxide & sulphites" },
] as const;

export const DIETARY_TAGS = [
  { key: "vegan", label: "Vegan" },
  { key: "vegetarian", label: "Vegetarian" },
  { key: "halal", label: "Halal" },
] as const;

export type AllergenKey = (typeof ALLERGENS)[number]["key"];
export type DietaryKey = (typeof DIETARY_TAGS)[number]["key"];

const allergenLabels = new Map<string, string>(ALLERGENS.map((a) => [a.key, a.label]));
const dietaryLabels = new Map<string, string>(DIETARY_TAGS.map((d) => [d.key, d.label]));

export const allergenLabel = (key: string) => allergenLabels.get(key) ?? key;
export const dietaryLabel = (key: string) => dietaryLabels.get(key) ?? key;

/** Returns sorted, de-duplicated keys in canonical order, or null when the input is not a valid list. */
function normalize(value: unknown, allowed: Map<string, string>): string[] | null {
  if (!Array.isArray(value) || value.length > allowed.size) return null;
  if (value.some((key) => typeof key !== "string" || !allowed.has(key))) return null;
  const chosen = new Set(value as string[]);
  return [...allowed.keys()].filter((key) => chosen.has(key));
}

export const normalizeAllergens = (value: unknown) => normalize(value, allergenLabels);
export const normalizeDietary = (value: unknown) => normalize(value, dietaryLabels);

/** Declared dish allergens that match the guest's allergy request. */
export function allergenConflicts(declared: readonly string[] | null | undefined, requested: readonly string[] | null | undefined) {
  if (!declared?.length || !requested?.length) return [];
  return declared.filter((key) => requested.includes(key));
}

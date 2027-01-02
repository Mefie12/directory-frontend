interface CountryHeadingOptions {
  /** Row name without a country, e.g. "Top Businesses". */
  label: string;
  /** Used when none are local but some serve the country, e.g. "Businesses serving". */
  servingLabel?: string;
  /** The visitor's (or chosen) country. */
  country: string | null | undefined;
  /** Country of each listing in the row. */
  itemCountries: (string | null | undefined)[];
  /** Set when the row shows another country's listings instead. */
  fallbackCountry?: string | null;
}

/** Heading for one country-based listing row. Each row is worded on its own. */
export function countryHeading({
  label,
  servingLabel,
  country,
  itemCountries,
  fallbackCountry,
}: CountryHeadingOptions): string {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

  if (fallbackCountry) {
    const missing = country && !same(country, fallbackCountry) ? ` (none in ${country} yet)` : "";
    return `${label} in ${fallbackCountry}${missing}`;
  }

  if (!country || itemCountries.length === 0) return label;
  if (itemCountries.some((item) => !!item && same(item, country))) return `${label} in ${country}`;

  return servingLabel ? `${servingLabel} ${country}` : label;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, Suspense, useRef, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryState, parseAsString } from "nuqs";
import NavigationTab from "@/components/ux/navigation-tab";
import SearchHeader from "@/components/ux/search-header";
import BusinessCardCarousel from "@/components/discover/business-card-carousel";
import EventCardCarousel from "@/components/discover/event-card-carousel";
import EditorialCarousel from "@/components/discover/editorial-carousel";
import { CtaBanner } from "@/components/ux/cta-banner";
import CommunityCarousel from "@/components/communities/community-carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "next/navigation";
import type { CuratedCollection } from "@/types/curated-collections";
import { processImages, resolveCoverUrl } from "@/lib/directory/image-utils";
import { X } from "lucide-react";
import { useCountryContext } from "@/context/country-context";
import { countryHeading } from "@/lib/directory/country-heading";
// import { CountryFallbackNotice } from "@/components/directory/country-fallback-notice";
import type { CountryFallbackContext } from "@/lib/directory/types";
// --- Interfaces ---
interface ApiImage {
  id?: number;
  original: string;
  thumb: string;
  webp: string;
  card?: string;
  mime_type?: string;
}

interface ApiCategory {
  name: string;
}

interface ApiListing {
  reach_badge?: string | null;
  id: number;
  name: string;
  slug: string;
  type: string;
  listing_type: string;
  rating: string | number;
  ratings_count: string | number;
  address?: string;
  city?: string;
  country?: string;
  status: string;
  images: (ApiImage | string)[];
  /** Explicit cover image, when the vendor has set one — authoritative over `images[0]`. */
  cover?: ApiImage | null;
  primary_image?: string;
  cover_image?: string;
  categories: ApiCategory[];
  bio?: string;
  description?: string;
  created_at?: string;
  listing_verified?: boolean;
  is_verified?: boolean;
  // Event-specific fields
  event_start_date?: string;
  event_end_date?: string;
  event_venue?: string;
  event_city?: string;
  event_country?: string;
  event_price?: string | null;
  event_currency?: string | null;
  event_location_type?: string | null;
}

// --- Helper Functions ---

const formatDate = (dateString: string | undefined | null) => {
  if (!dateString) return "TBA";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "TBA";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "TBA";
  }
};

const classifyListing = (
  item: ApiListing
): "business" | "event" | "community" => {
  const rawType = (item.type || item.listing_type || "")
    .toString()
    .trim()
    .toLowerCase();

  if (rawType === "event") return "event";
  if (rawType === "community") return "community";
  return "business";
};


interface RowCountry {
  itemCountries: (string | null | undefined)[];
  fallbackCountry: string | null;
}

const EMPTY_ROW: RowCountry = { itemCountries: [], fallbackCountry: null };

function DiscoverContent() {
  const { masterCountry } = useCountryContext();
  const router = useRouter();
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [communities, setCommunities] = useState<any[]>([]);
  const [weekEvents, setWeekEvents] = useState<any[]>([]);
  const [soonEvents, setSoonEvents] = useState<any[]>([]);
  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [detectedCountry, setDetectedCountry] = useState<string | null>(null);
  const [fallbackContext, setFallbackContext] = useState<CountryFallbackContext>({
    applied: false,
    sourceCountry: null,
    fallbackCountry: null,
  });
  // Stable ref — holds the detected country full name for geo context preservation.
  // Using a ref instead of state avoids adding it to the useEffect dependency array
  // (which would cause an infinite fetch loop: fetch → set name → re-fetch → …).
  const detectedCountryRef = useRef<string | null>(null);
  const searchParams = useSearchParams();

  // The API already orders them (local, verified, rating), so only cut to 15.
  const topBusinesses = useMemo(() => businesses.slice(0, 15), [businesses]);
  const topCommunities = useMemo(() => communities.slice(0, 15), [communities]);

  // Each row words its own heading from its own listings.
  const [rows, setRows] = useState<Record<"business" | "community", RowCountry>>({
    business: EMPTY_ROW,
    community: EMPTY_ROW,
  });

  const handleClickEvent = () => {
    router.push("/claim");
  };

  const [filterCountry, setFilterCountry] = useQueryState(
    "country",
    parseAsString,
  );
  const filterQuery = searchParams.get("q");
  // Backed by the same "event_start_date"/"event_end_date" URL params that
  // SearchHeader writes, so the filter survives refresh/back-forward instead
  // of always starting cleared.
  const [dateFrom, setDateFrom] = useQueryState(
    "event_start_date",
    parseAsString.withDefault(""),
  );
  const [dateTo, setDateTo] = useQueryState(
    "event_end_date",
    parseAsString.withDefault(""),
  );

  useEffect(() => {
    const mapListings = (data: ApiListing[]) => {
      const businessesList: any[] = [];
      const eventsList: any[] = [];
      const communitiesList: any[] = [];

      data.forEach((item) => {
        // The explicit cover always wins over whichever image happens to be
        // first in `images` — keeps this page in sync with what every other
        // page shows for the same listing.
        const validImages = processImages(item.images, [
          resolveCoverUrl(item.cover),
          item.primary_image,
          item.cover_image,
        ]);

        const categoryName = item.categories?.[0]?.name || "General";
        const listingType = classifyListing(item);

        const buildLocation = () => {
          if (listingType === "event") {
            return (
              item.event_venue ||
              item.event_city ||
              item.event_country ||
              (item.event_location_type === "online" ? "Online" : "TBA")
            );
          }
          return item.city || item.country || "";
        };

        const commonProps = {
          id: item.id.toString(),
          name: item.name,
          title: item.name,
          slug: item.slug,
          description: item.bio || item.description || "",
          image: validImages[0],
          images: validImages,
          location: buildLocation(),
          verified: !!(item.listing_verified ?? item.is_verified),
        };

        if (listingType === "community") {
          communitiesList.push({
            ...commonProps,
            rating: Number(item.rating) || 0,
          });
        } else if (listingType === "event") {
          const priceLabel = item.event_price
            ? `${item.event_currency || ""} ${item.event_price}`.trim()
            : "";
          eventsList.push({
            ...commonProps,
            category: categoryName,
            startDate: formatDate(item.event_start_date),
            endDate: formatDate(item.event_end_date || item.event_start_date),
            price: priceLabel,
          });
        } else {
          businessesList.push({
            ...commonProps,
            category: categoryName,
            rating: Number(item.rating) || 0,
            reviewCount: Number(item.ratings_count) || 0,
            reachBadge: item.reach_badge,
          });
        }
      });

      return {
        businessesList,
        eventsList,
        communitiesList,
      };
    };

    let stale = false;

    const fetchData = async () => {
      try {
        setIsLoading(true);
        setFallbackContext({
          applied: false,
          sourceCountry: null,
          fallbackCountry: null,
        });

        // Build the URL for each type-scoped fetch
        const makeUrl = (type: string) => {
          const params = new URLSearchParams({ type, per_page: "20" });

          if (filterQuery) {
            params.set("q", filterQuery);
            if (filterCountry) {
              params.set("country", filterCountry);
            } else if (detectedCountryRef.current) {
              params.set("country", detectedCountryRef.current);
            }
            return `/api/search?${params.toString()}`;
          }

          if (filterCountry) {
            params.set("country", filterCountry);
            return `/api/all_listings_by_country_and_category?${params.toString()}`;
          }

          return `/api/listings_by_geolocation?${params.toString()}`;
        };

        const headers = { "Content-Type": "application/json", Accept: "application/json" };

        // Phase 1 — businesses + communities (filter-aware, geo-capable)
        // Run first so the geo-detected country name is available before event fetches start.
        const [bizRes, comRes] = await Promise.all([
          fetch(makeUrl("business"), { headers }),
          fetch(makeUrl("community"), { headers }),
        ]);

        if (stale) return;

        if (!bizRes.ok || !comRes.ok) {
          throw new Error("Failed to fetch listings");
        }

        const [bizJson, comJson] = await Promise.all([
          bizRes.json(),
          comRes.json(),
        ]);

        if (stale) return;

        const bizData: ApiListing[] = bizJson.data || bizJson.listings || [];
        const comData: ApiListing[] = comJson.data || comJson.listings || [];

        // Capture geo-detected country before firing event fetches.
        // meta.detected_country is the full country name (e.g. "Ghana") returned by GeoService.
        // Both the carousel title label and the event country filter use this same value.
        const detected =
          bizJson?.meta?.detected_country ??
          comJson?.meta?.detected_country ??
          null;
        const rowCountry = (
          json: typeof bizJson,
          data: ApiListing[],
        ): RowCountry => ({
          itemCountries: data.map((item) => item.country),
          fallbackCountry:
            !filterCountry && json?.meta?.fallback_applied === true && data.length > 0
              ? (json.meta.fallback_country ?? null)
              : null,
        });
        const business = rowCountry(bizJson, bizData);
        const community = rowCountry(comJson, comData);
        setRows({ business, community });

        // Events and collections only move to the fallback country when
        // neither row has anything for the visitor's own.
        const fallbackApplied = !!(business.fallbackCountry && community.fallbackCountry);
        const fallbackCountry = business.fallbackCountry;
        setFallbackContext({
          applied: fallbackApplied,
          sourceCountry: detected,
          fallbackCountry: fallbackApplied ? fallbackCountry : null,
        });
        if (detected) {
          setDetectedCountry(detected);
          if (!detectedCountryRef.current) {
            detectedCountryRef.current = detected;
          }
        }

        // Phase 2 + 3 — run in parallel after Phase 1 resolves the country
        // Phase 2: events filtered by resolved country
        // Phase 3: editorial curated collections filtered by resolved country
        const eventCountry = fallbackApplied
          ? fallbackCountry
          : filterCountry || detectedCountryRef.current || null;
        const eventParams = new URLSearchParams({ per_page: "15" });
        if (eventCountry) eventParams.set("country", eventCountry);

        const collectionsParams = new URLSearchParams();
        if (eventCountry) collectionsParams.set("country", eventCountry);

        const [weekRes, soonRes, collectionsRes] = await Promise.all([
          fetch(`/api/discover_events?preset=this_week&${eventParams}`, { headers }),
          fetch(`/api/discover_events?preset=happening_soon&${eventParams}`, { headers }),
          fetch(`/api/curated_collections?${collectionsParams}`, { headers }),
        ]);

        const [weekJson, soonJson, collectionsJson] = await Promise.all([
          weekRes.ok ? weekRes.json() : Promise.resolve({ data: [] }),
          soonRes.ok ? soonRes.json() : Promise.resolve({ data: [] }),
          collectionsRes.ok ? collectionsRes.json() : Promise.resolve({ data: [] }),
        ]);

        if (stale) return;

        const weekData: ApiListing[] = weekJson.data || [];
        const soonData: ApiListing[] = soonJson.data || [];

        setBusinesses(mapListings(bizData).businessesList);
        setCommunities(mapListings(comData).communitiesList);
        setWeekEvents(mapListings(weekData).eventsList);
        setSoonEvents(mapListings(soonData).eventsList);
        setCollections(Array.isArray(collectionsJson.data) ? collectionsJson.data : []);
      } catch (error) {
        if (!stale) {
          setFallbackContext({
            applied: false,
            sourceCountry: null,
            fallbackCountry: null,
          });
          console.error("Failed to fetch discover data", error);
        }
      } finally {
        if (!stale) setIsLoading(false);
      }
    };

    fetchData();
    return () => { stale = true; };
  }, [filterCountry, filterQuery, masterCountry?.code]);

  const rowCountryName = filterCountry || detectedCountry;
  const businessTitle = countryHeading({
    label: "Top Businesses",
    servingLabel: "Businesses serving",
    country: rowCountryName,
    ...rows.business,
  });
  const communityTitle = countryHeading({
    label: "Popular communities",
    country: rowCountryName,
    ...rows.community,
  });

  // Client-side date filter (v2 pattern): ISO string comparison on startDateRaw
  const filterByDate = (events: any[]) => {
    if (!dateFrom && !dateTo) return events;
    return events.filter((e) => {
      const raw: string | undefined = e.startDateRaw;
      if (!raw) return true;
      if (dateFrom && raw < dateFrom) return false;
      if (dateTo && raw > dateTo) return false;
      return true;
    });
  };

  const visibleWeekEvents = filterByDate(weekEvents);
  const visibleSoonEvents = filterByDate(soonEvents);
  const hasDiscoverResults =
    collections.length > 0 ||
    topBusinesses.length > 0 ||
    topCommunities.length > 0 ||
    visibleWeekEvents.length > 0 ||
    visibleSoonEvents.length > 0;
  const emptyCountry =
    filterCountry || (!fallbackContext.applied ? detectedCountry : null);

  const SectionSkeleton = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-80 w-full rounded-2xl" />
      ))}
    </div>
  );

  return (
    <div className="overflow-x-hidden pt-20 bg-gray-50">
      <div className="w-full">
        <NavigationTab />
        <Suspense fallback={<div className="h-20" />}>
          <SearchHeader
            context="discover"
            detectedCountry={detectedCountry}
            onDateRangeChange={(start, end) => { setDateFrom(start); setDateTo(end); }}
          />
        </Suspense>
        {filterCountry && (
          <div className="mx-4 mb-3 flex items-center lg:mx-16">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#9ACC23]/40 bg-[#9ACC23]/10 px-3 py-1.5 text-sm font-medium text-[#52720F]">
              Country: {filterCountry}
              <button
                type="button"
                onClick={() => setFilterCountry(null)}
                className="rounded-full p-0.5 hover:bg-[#9ACC23]/20 focus:outline-none focus:ring-2 focus:ring-[#6D9418]"
                aria-label={`Remove ${filterCountry} country filter`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          </div>
        )}
        {/* <CountryFallbackNotice
          {...fallbackContext}
          applied={!filterCountry && fallbackContext.applied}
          surface="discover"
          className="mx-4 mb-5 lg:mx-16"
        /> */}
      </div>

      <div className="space-y-2">
        {/* Editorial curated collections — renders above algorithmic when available */}
        {isLoading ? (
          <div className="px-4 lg:px-16 py-8 space-y-8">
            <SectionSkeleton />
            <SectionSkeleton />
          </div>
        ) : collections.length > 0 ? (
          <div>
            {collections.map((collection) => (
              <EditorialCarousel key={collection.id} collection={collection} />
            ))}
          </div>
        ) : null}

        {!isLoading && !hasDiscoverResults && (
          <div className="px-4 py-16 text-center lg:px-16">
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-14">
              <h2 className="text-xl font-semibold text-gray-900">
                {emptyCountry
                  ? `We don’t have listings in ${emptyCountry} yet.`
                  : "No listings found yet."}
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                {emptyCountry
                  ? "Try another country or check back soon."
                  : "Try choosing a country or check back soon."}
              </p>
            </div>
          </div>
        )}

        {/* Algorithmic carousels */}
        {isLoading || !hasDiscoverResults ? null : (
          <>
            <BusinessCardCarousel
              businesses={topBusinesses}
              title={businessTitle}
            />
            {visibleWeekEvents.length > 0 && (
              <EventCardCarousel
                events={visibleWeekEvents}
                title="Happening this week"
              />
            )}
            {visibleSoonEvents.length > 0 && (
              <EventCardCarousel
                events={visibleSoonEvents}
                title="Happening soon"
              />
            )}
            <CommunityCarousel
              communities={topCommunities}
              title={communityTitle}
              showTitle={true}
              showNavigation={true}
            />
          </>
        )}

        {/* Ready to grow your business section */}
        {/* <div className="py-12 px-4 lg:px-16 bg-white">
          <div className="flex flex-col lg:flex-row overflow-hidden rounded-2xl bg-white shadow-sm">
            <div className="relative w-full lg:w-1/2 h-80 lg:h-auto">
              <Image
                src="/images/backgroundImages/business/vendor.jpg"
                alt="Vendor serving customer"
                fill
                className="object-cover"
                unoptimized={true}
                priority
              />
            </div>
            <div className="flex flex-col justify-center bg-[#0D7077] text-white w-full lg:w-1/2 p-8 lg:p-16 space-y-6">
              <h2 className="text-3xl md:text-5xl font-medium leading-tight">
                Grow Your Business with Mefie
              </h2>
              <p className="text-base md:text-lg leading-relaxed">
                Join a network of vendors and service providers reaching new
                audiences through Mefie. Showcase your products, connect with
                customers, and expand your business in a thriving digital
                marketplace.
              </p>
              <Button onClick={handleClickEvent} className="bg-[#93C01F] hover:bg-[#7ea919] text-white font-medium w-fit px-4 py-3 rounded-md cursor-pointer">
                Join as a vendor
              </Button>
            </div>
          </div>
        </div> */}

        {/* CTA */}
        <CtaBanner
          title="Ready to Grow Your Business?"
          actionLabel="List your business today"
          onAction={handleClickEvent}
        />
      </div>
    </div>
  );
}

export default function Discover() {
  return (
    <Suspense fallback={<div className="pt-20">Loading...</div>}>
      <DiscoverContent />
    </Suspense>
  );
}

import { isFilled } from "@prismicio/client";
import { landIdUrl } from "$lib/landid";
import type { PropertyDocument } from "../../prismicio-types";

/** The `category` Select's options, exactly as customtypes/property declares
 *  them. Prismic hands back the option STRING, so code that groups listings
 *  compares against these — and property.test.ts fails if the model and this
 *  list ever disagree. The comp draws ONE Land section; the two land values
 *  are the outline's split, kept in the data (operator call, 2026-09-18). */
export const PROPERTY_CATEGORIES = [
  "Improved",
  "Land — SA Metro & Surrounding",
  "Land — Out of San Antonio",
] as const;

/** The `status` Select's options (and each tract's), as the model declares. */
export const PROPERTY_STATUSES = ["Available", "Under Contract", "Sold"] as const;

export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

/** Anything carrying these fields of a listing's `data` — a whole
 *  `PropertyDocument`, or the handful of fields a content relationship embeds
 *  (the homepage's featured band holds listings that way, and they are not
 *  documents). The helpers below read one or two fields each, so they ask for
 *  those fields rather than being re-derived wherever a listing arrives in
 *  another shape. */
type WithPropertyData<K extends keyof PropertyDocument["data"]> = {
  data: Pick<PropertyDocument["data"], K>;
};

/** The `listing_state` Select's options, as the model declares. No default:
 *  empty and "Listed" both mean listed, so the 22 documents that predate the
 *  field need no migration. */
export const LISTING_STATES = ["Listed", "Past project", "Archived"] as const;

type WithListingState = WithPropertyData<"status" | "listing_state">;

/** Hidden everywhere: no card, no pin, no featured slide, no sitemap entry, and
 *  its page 404s. Wins over every other field. */
export function isArchived(property: WithListingState): boolean {
  return property.data.listing_state === "Archived";
}

/** A past project keeps its page — links already shared keep working — but
 *  leaves the index and the sitemap, and its card goes unlinked, with no price,
 *  size or package. A sold listing is one without being marked. */
export function isPastProject(property: WithListingState): boolean {
  return (
    !isArchived(property) &&
    (property.data.listing_state === "Past project" || property.data.status === "Sold")
  );
}

/** On the market: shown in its category's section, linked, indexed. */
export function isListed(property: WithListingState): boolean {
  return !isArchived(property) && !isPastProject(property);
}

/** Status worth announcing. "Available" is the unmarked default, so it gets no
 *  label; an empty Select reads as Available too. */
export function statusLabel(
  property: WithPropertyData<"status">,
): Exclude<PropertyStatus, "Available"> | null {
  const status = property.data.status;
  return status === "Under Contract" || status === "Sold" ? status : null;
}

/** The detail page's top eyebrow (the operator, 2026-12-14: "For Sale, For
 *  Lease, or For Lease or Sale"), from the `transaction_type` Select, which
 *  Prismic labels "Offered for". The model's "Sale or Lease" reads in his
 *  order. Null for an empty field, for an option this table does not know,
 *  and for a past project or a sold listing, which is no longer offered. */
const OFFER_LABELS: Record<string, string> = {
  Sale: "For Sale",
  Lease: "For Lease",
  "Sale or Lease": "For Lease or Sale",
};

export function offerLabel(
  property: WithPropertyData<"transaction_type" | "status" | "listing_state">,
): string | null {
  if (!isListed(property)) return null;
  const offer = property.data.transaction_type;
  return (offer && Object.hasOwn(OFFER_LABELS, offer) && OFFER_LABELS[offer]) || null;
}

/** The editor-entered highlight lines, blanks dropped. */
export function propertyHighlights(property: WithPropertyData<"highlights">): string[] {
  return property.data.highlights.map((h) => h.text?.trim() ?? "").filter(Boolean);
}

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
/** Every acreage and square footage the site prints carries "+/-" after the
 *  number (Erik, 2026-12-11, from the client call: "anytime there is an
 *  acreage or square footage number listed"), as the listing packages do:
 *  "3.0 +/- Acres". The size line an editor types carries it in Prismic. */
const sf = (n: number) => `${number.format(n)} +/- SF`;
const acres = (n: number) => `${number.format(n)} +/- ${n === 1 ? "acre" : "acres"}`;

/** What the site shows wherever a listing has a price (Erik, 2026-12-11:
 *  "all pricing should be changed from dollars to contact broker"). The
 *  figures stay in Prismic; `withoutPrices` keeps them out of the page. */
export const CONTACT_BROKER = "Contact Broker";

export interface PropertyFact {
  label: string;
  value: string;
}

/** The Details tab as label/value rows, in reading order, filled fields only —
 *  an empty field is omitted rather than shown as a dash, because most
 *  listings fill fewer than half of these. "Offered for" is not a row: the
 *  page's eyebrow says it (`offerLabel`; the operator, 2026-12-14). A listing with any price shows
 *  "Price: Contact Broker" and never the figure. `pricing: false` drops the
 *  deal rows, for a past project. */
export function propertyFacts(
  property: PropertyDocument,
  { pricing = true }: { pricing?: boolean } = {},
): PropertyFact[] {
  const d = property.data;
  const deal = (value: string | null) => (pricing ? value : null);
  const priced = Boolean(d.total_price?.trim() || d.price_per_unit?.trim());
  const rows: [string, string | null][] = [
    ["Price", deal(priced ? CONTACT_BROKER : null)],
    ["Building size", isFilled.number(d.size_total_sf) ? sf(d.size_total_sf) : null],
    ["Office", isFilled.number(d.size_office_sf) ? sf(d.size_office_sf) : null],
    ["Retail", isFilled.number(d.size_retail_sf) ? sf(d.size_retail_sf) : null],
    ["Warehouse", isFilled.number(d.size_warehouse_sf) ? sf(d.size_warehouse_sf) : null],
    ["Land", isFilled.number(d.acres) ? acres(d.acres) : null],
    ["Zoning", d.zoning?.trim() || null],
  ];
  return rows
    .filter((r): r is [string, string] => r[1] !== null)
    .map(([label, value]) => ({ label, value }));
}

/** The listing with its two price fields replaced, for the page payload:
 *  SvelteKit serialises a load's data into the HTML, so a figure only hidden
 *  in the markup would still be in "view source". A filled total or unit
 *  price becomes "Contact Broker" in `total_price`; `price_per_unit` is
 *  emptied. The document in Prismic keeps its figures. */
export function withoutPrices<T extends WithPropertyData<"total_price" | "price_per_unit">>(
  property: T,
): T {
  const d = property.data;
  const priced = Boolean(d.total_price?.trim() || d.price_per_unit?.trim());
  return {
    ...property,
    data: { ...d, total_price: priced ? CONTACT_BROKER : d.total_price, price_per_unit: null },
  };
}

export interface PropertyTract {
  name: string;
  acres: string | null;
  status: PropertyStatus;
}

/** Land sold in tracts, each with its own status. A row with no name is
 *  dropped — it cannot be told apart from its neighbours. */
export function propertyTracts(property: PropertyDocument): PropertyTract[] {
  return property.data.tracts
    .filter((t) => t.tract_name?.trim())
    .map((t) => ({
      name: t.tract_name!.trim(),
      acres: isFilled.number(t.tract_acres) ? acres(t.tract_acres) : null,
      status: t.tract_status ?? "Available",
    }));
}

/** The listing page's one bulleted list (Erik, 2026-10-09: the Details
 *  section "added up into the bulleted list"): the highlights, then each fact
 *  as "Label: value", then each tract. A past project keeps its record rule:
 *  no price rows and no tracts. */
export function detailBullets(property: PropertyDocument): string[] {
  const past = isPastProject(property);
  const facts = propertyFacts(property, { pricing: !past }).map((f) => `${f.label}: ${f.value}`);
  const tracts = past
    ? []
    : propertyTracts(property).map(
        (t) => `${t.name}: ${t.acres ? `${t.acres}, ${t.status}` : t.status}`,
      );
  return [...propertyHighlights(property), ...facts, ...tracts];
}

export interface PropertyPackage {
  url: string;
}

export function propertyPackage(property: PropertyDocument): PropertyPackage | null {
  const pdf = property.data.package_pdf;
  if (!isFilled.linkToMedia(pdf)) return null;
  return { url: pdf.url };
}

/** A plain Google Maps link to the pin — no API key, no script, no CSP host.
 *  The interactive map is a separate build (brief Q4–Q6); this is the link a
 *  visitor on a phone actually wants. */
export function mapsUrl(property: PropertyDocument): string | null {
  const loc = property.data.location;
  if (!isFilled.geoPoint(loc)) return null;
  return `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`;
}

/** The listing page's Aerial Map, first that is set:
 *  1. the listing's own `aerial_map_url`, the Land ID share link an editor
 *     pastes in Prismic, so a listing added there needs no Reddoor change to
 *     get its map (P1-93b, maintenance#1880);
 *  2. its Land ID map by uid, `$lib/landid` (Erik, 2026-10-29), which still
 *     covers the listings that predate the field;
 *  3. Google Maps' documented map URL on satellite imagery, centred on the pin
 *     (Erik, 2026-10-09). That form draws no marker; `mapsUrl` keeps the
 *     pinned search link the property map's own links use.
 *  A filled field is normalised by `webUrl`, and skipped when it is not a web
 *  address. */
export function aerialMapUrl(property: PropertyDocument): string | null {
  const field = property.data.aerial_map_url;
  const own = isFilled.link(field) && field.link_type === "Web" ? webUrl(field.url) : null;
  if (own) return own;
  const landId = landIdUrl(property.uid);
  if (landId) return landId;
  const loc = property.data.location;
  if (!isFilled.geoPoint(loc)) return null;
  return `https://www.google.com/maps/@?api=1&map_action=map&center=${loc.latitude},${loc.longitude}&zoom=17&basemap=satellite`;
}

/** An editor's pasted address as an absolute http(s) URL, or null. Invisible
 *  characters a copy from email or a doc carries are dropped and the ends
 *  trimmed, along with the <…> or "…" a plain-text email wraps a link in;
 *  a paste with no scheme ("id.land/maps/…/share") gets `https://`.
 *  It is null, so it never reaches an href, when what is left holds a space,
 *  holds a second address (a double paste), or does not parse to a named
 *  http(s) host ("https://", "https://www.", `javascript:`, a bare IP). */
function webUrl(raw: string): string | null {
  const text = raw
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
    .trim()
    .replace(/^<(.*)>$/, "$1")
    .replace(/^"(.*)"$/, "$1");
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!/^(?=.*[a-z])[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(hostOf(url))) return null;
  if ((url.pathname + url.search + url.hash).includes("://")) return null;
  return url.href;
}

/** A URL's host, lowercase, without the trailing dot a fully qualified name
 *  may carry. */
function hostOf(url: URL): string {
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

/** Where an Aerial Map link goes, for its screen-reader label: "Land ID",
 *  "Google Maps", or, for any other site an editor pastes, its host without
 *  `www.`. Only Maps' own hosts and paths read as Google Maps: Google Earth,
 *  Drive or a general goo.gl link names its host instead. Takes a URL that
 *  `aerialMapUrl` returned, so it always parses. */
export function aerialMapHost(href: string): string {
  const url = new URL(href);
  const host = hostOf(url);
  if (host === "id.land" || host.endsWith(".id.land")) return "Land ID";
  const google = /^(?:www\.|maps\.)?google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/.test(
    host,
  );
  const mapsPath = url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  if ((google && (host.startsWith("maps.") || mapsPath)) || host === "maps.app.goo.gl")
    return "Google Maps";
  if (host === "goo.gl" && mapsPath) return "Google Maps";
  return host.replace(/^www\./, "");
}

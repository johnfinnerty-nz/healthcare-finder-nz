import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { geocodeProviderRecords, isNewZealandCoordinate } from "./lib/provider-geocoder.mjs";
import { withAvailabilityDefaults } from "./lib/provider-availability.mjs";
import { confidenceByField, evidenceItem, sourceEvidenceShape } from "./lib/provider-evidence-scorer.mjs";

const DOCTORPRICER_API = "https://doctorpricer.co.nz/api/practices";
const DOCTORPRICER_HOME = "https://doctorpricer.co.nz/";
const IMPORT_SOURCE = "doctorpricer";
const DEFAULT_RATE_LIMIT_MS = 3500;
const DEFAULT_AGE = 25;
const DEFAULT_CSC = false;
const upstreamUrlOverrides = new Map([
  [
    "https://birkenheadmedical.co.nz/",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/birkenhead-medical-centre/at/4-rawene-road-birkenhead-auckland/"
  ],
  [
    "https://www.birkenheadmedical.co.nz/",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/birkenhead-medical-centre/at/4-rawene-road-birkenhead-auckland/"
  ],
  [
    "https://kawhiahc.co.nz",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/kawhia-health-centre/"
  ],
  [
    "https://kawhiahc.co.nz/",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/kawhia-health-centre/"
  ],
  ["https://ashhursthealthcare.nz/", "https://localhealth.nz/"],
  ["https://groupmedical.nz/", "https://localhealth.nz/contact-us/"],
  [
    "https://alexapi.medtechglobal.com:8443/?id=F1Y021-F",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/stewart-street-surgery/"
  ],
  ["http://waverleyhealth.co.nz", ""],
  [
    "http://www.touch-sub.com/pcst/Rosehill%20Christian%20Medical%20Center.html",
    "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/gp/rosehill-christian-medical-centre/at/2-4-tairere-crescent-rosehill-papakura/"
  ]
]);

export const regionSeeds = [
  { region: "Northland", city: "Whangarei", lat: -35.7251, lng: 174.3237 },
  { region: "Northland", city: "Kaitaia", lat: -35.1125, lng: 173.2628 },
  { region: "Northland", city: "Kerikeri", lat: -35.2283, lng: 173.9474 },
  { region: "Northland", city: "Dargaville", lat: -35.9333, lng: 173.8833 },
  { region: "Auckland", city: "Auckland", lat: -36.8485, lng: 174.7633 },
  { region: "Auckland", city: "Warkworth", lat: -36.4008, lng: 174.6655 },
  { region: "Auckland", city: "Pukekohe", lat: -37.2028, lng: 174.9044 },
  { region: "Auckland", city: "Great Barrier Island", lat: -36.2244, lng: 175.475 },
  { region: "Waikato", city: "Hamilton", lat: -37.787, lng: 175.2793 },
  { region: "Waikato", city: "Thames", lat: -37.1383, lng: 175.5406 },
  { region: "Waikato", city: "Whitianga", lat: -36.8331, lng: 175.6997 },
  { region: "Waikato", city: "Paeroa", lat: -37.3746, lng: 175.6716 },
  { region: "Waikato", city: "Matamata", lat: -37.8096, lng: 175.7728 },
  { region: "Waikato", city: "Cambridge", lat: -37.8906, lng: 175.4692 },
  { region: "Waikato", city: "Tokoroa", lat: -38.2167, lng: 175.8667 },
  { region: "Waikato", city: "Te Kuiti", lat: -38.335, lng: 175.1647 },
  { region: "Waikato", city: "Taumarunui", lat: -38.8833, lng: 175.2617 },
  { region: "Bay of Plenty", city: "Tauranga", lat: -37.6878, lng: 176.1651 },
  { region: "Bay of Plenty", city: "Whakatane", lat: -37.9576, lng: 176.9854 },
  { region: "Bay of Plenty", city: "Opotiki", lat: -38.0092, lng: 177.2872 },
  { region: "Rotorua and Taupo", city: "Rotorua", lat: -38.1368, lng: 176.2497 },
  { region: "Rotorua and Taupo", city: "Taupo", lat: -38.6857, lng: 176.0702 },
  { region: "Rotorua and Taupo", city: "Turangi", lat: -38.9904, lng: 175.8084 },
  { region: "Tairawhiti", city: "Gisborne", lat: -38.6623, lng: 178.0176 },
  { region: "Tairawhiti", city: "Tolaga Bay", lat: -38.3742, lng: 178.3025 },
  { region: "Tairawhiti", city: "Ruatoria", lat: -37.8903, lng: 178.3106 },
  { region: "Hawke's Bay", city: "Napier", lat: -39.4928, lng: 176.912 },
  { region: "Hawke's Bay", city: "Wairoa", lat: -39.0333, lng: 177.3667 },
  { region: "Hawke's Bay", city: "Waipukurau", lat: -39.9953, lng: 176.5558 },
  { region: "Taranaki", city: "New Plymouth", lat: -39.0579, lng: 174.0742 },
  { region: "Taranaki", city: "Hawera", lat: -39.5917, lng: 174.2833 },
  { region: "Manawatu-Whanganui", city: "Palmerston North", lat: -40.3523, lng: 175.6082 },
  { region: "Manawatu-Whanganui", city: "Whanganui", lat: -39.9301, lng: 175.0479 },
  { region: "Manawatu-Whanganui", city: "Marton", lat: -40.0692, lng: 175.3778 },
  { region: "Manawatu-Whanganui", city: "Levin", lat: -40.622, lng: 175.286 },
  { region: "Manawatu-Whanganui", city: "Dannevirke", lat: -40.2092, lng: 176.0989 },
  { region: "Wairarapa", city: "Masterton", lat: -40.9497, lng: 175.6575 },
  { region: "Wellington", city: "Wellington", lat: -41.2865, lng: 174.7762 },
  { region: "Wellington", city: "Paraparaumu", lat: -40.9167, lng: 175.0 },
  { region: "Wellington", city: "Otaki", lat: -40.7581, lng: 175.1516 },
  { region: "Nelson Marlborough Tasman", city: "Nelson", lat: -41.2706, lng: 173.284 },
  { region: "Nelson Marlborough Tasman", city: "Motueka", lat: -41.1128, lng: 173.0125 },
  { region: "Nelson Marlborough Tasman", city: "Murchison", lat: -41.8, lng: 172.3267 },
  { region: "Nelson Marlborough Tasman", city: "Blenheim", lat: -41.5134, lng: 173.9612 },
  { region: "Canterbury", city: "Christchurch", lat: -43.5321, lng: 172.6362 },
  { region: "Canterbury", city: "Kaikoura", lat: -42.4004, lng: 173.6815 },
  { region: "Canterbury", city: "Hanmer Springs", lat: -42.5214, lng: 172.8281 },
  { region: "Canterbury", city: "Cheviot", lat: -42.8136, lng: 173.2756 },
  { region: "Canterbury", city: "Rangiora", lat: -43.3035, lng: 172.5957 },
  { region: "Canterbury", city: "Ashburton", lat: -43.9033, lng: 171.7492 },
  { region: "Canterbury", city: "Chatham Islands", lat: -43.9531, lng: -176.5597 },
  { region: "South Canterbury", city: "Timaru", lat: -44.3967, lng: 171.2536 },
  { region: "South Canterbury", city: "Waimate", lat: -44.7336, lng: 171.0506 },
  { region: "South Canterbury", city: "Twizel", lat: -44.2583, lng: 170.0972 },
  { region: "West Coast", city: "Greymouth", lat: -42.4504, lng: 171.2108 },
  { region: "West Coast", city: "Westport", lat: -41.7526, lng: 171.6037 },
  { region: "West Coast", city: "Karamea", lat: -41.2478, lng: 172.1103 },
  { region: "West Coast", city: "Hokitika", lat: -42.7167, lng: 170.9667 },
  { region: "West Coast", city: "Franz Josef", lat: -43.3886, lng: 170.1819 },
  { region: "West Coast", city: "Haast", lat: -43.8806, lng: 169.0439 },
  { region: "Otago", city: "Dunedin", lat: -45.8788, lng: 170.5028 },
  { region: "Otago", city: "Oamaru", lat: -45.0975, lng: 170.9704 },
  { region: "Otago", city: "Ranfurly", lat: -45.1333, lng: 170.1 },
  { region: "Otago", city: "Wanaka", lat: -44.7032, lng: 169.1321 },
  { region: "Otago", city: "Queenstown", lat: -45.0312, lng: 168.6626 },
  { region: "Otago", city: "Arrowtown", lat: -44.9417, lng: 168.8333 },
  { region: "Otago", city: "Alexandra", lat: -45.2492, lng: 169.3797 },
  { region: "Otago", city: "Balclutha", lat: -46.2356, lng: 169.7406 },
  { region: "Southland", city: "Invercargill", lat: -46.4132, lng: 168.3538 },
  { region: "Southland", city: "Winton", lat: -46.1433, lng: 168.3236 },
  { region: "Southland", city: "Gore", lat: -46.1028, lng: 168.9436 },
  { region: "Southland", city: "Te Anau", lat: -45.4144, lng: 167.7181 }
];

let cliOptions = {
  args: [],
  dryRun: false,
  noGeocode: false,
  replaceSource: false,
  providersPath: "providers.json",
  rateLimitMs: DEFAULT_RATE_LIMIT_MS,
  age: DEFAULT_AGE,
  csc: String(DEFAULT_CSC),
  onlyRegion: "",
  seedList: regionSeeds
};

function numberOption(args, name, fallback) {
  const index = args.indexOf(name);
  if (index === -1 || !args[index + 1]) return fallback;
  const value = Number(args[index + 1]);
  return Number.isFinite(value) ? value : fallback;
}

function stringOption(args, name, fallback) {
  const index = args.indexOf(name);
  return index === -1 || !args[index + 1] ? fallback : args[index + 1];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normaliseWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function cleanText(value) {
  return normaliseWhitespace(
    String(value || "")
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\s+--+\s+/g, " - ")
  );
}

function publicUrl(value) {
  const url = normaliseWhitespace(value);
  if (!url || /^null$/i.test(url)) return "";
  if (upstreamUrlOverrides.has(url)) return upstreamUrlOverrides.get(url);
  if (/(health365\.co\.nz|managemyhealth\.co\.nz|myindici\.co\.nz|itsmyhealth\.nz|centrik\.co\.nz\/portal)/i.test(url)) return "";
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    return new URL(url).href ? url : "";
  } catch {
    return "";
  }
}

function numberOrEmpty(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : "";
}

function kmBetween(aLat, aLng, bLat, bLng) {
  const radius = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLng = (bLng - aLng) * Math.PI / 180;
  const first = Math.sin(dLat / 2) ** 2
    + Math.cos(aLat * Math.PI / 180)
    * Math.cos(bLat * Math.PI / 180)
    * Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(first), Math.sqrt(1 - first));
}

export function nearestSeed(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return regionSeeds
    .map((seed) => ({ ...seed, distance: kmBetween(lat, lng, seed.lat, seed.lng) }))
    .sort((a, b) => a.distance - b.distance)[0] || null;
}

function cityFromAddress(address, fallbackCity, region) {
  const parts = cleanText(address)
    .split(",")
    .map((part) => part.trim().replace(/\b\d{4}\b/g, "").trim())
    .filter(Boolean);
  const regionTokens = new Set([
    region,
    ...regionSeeds.map((seed) => seed.region),
    "New Zealand",
    "Aotearoa",
    "Manawatu-Wanganui",
    "Manawatū-Whanganui",
    "Manawatū-Wanganui",
    "Hawkes Bay",
    "Tasman",
    "Marlborough",
    "OTA",
    "Default"
  ].map((value) => String(value || "").toLowerCase()));

  const candidates = [];
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const part = parts[index];
    if (!part || regionTokens.has(part.toLowerCase())) continue;
    if (/^(level|suite|unit|shop|floor|rd\s*\d+)\b/i.test(part)) continue;
    if (/\b(road|street|avenue|drive|highway|lane|crescent|terrace)\s*$/i.test(part)) continue;
    if (/^\d/.test(part)) continue;
    candidates.push(part);
  }

  if (candidates.length > 1 && region === "Tairawhiti" && candidates[0].toLowerCase() === "gisborne") {
    return candidates[1];
  }

  return candidates[0] || fallbackCity || "";
}

export function hasPublicGpShape(practice) {
  const sanitizedUrl = String(practice.url || practice.website || "")
    .replace(/healthpoint\.co\.nz\/gps-accident-urgent-medical-care\/gp\//gi, "healthpoint.co.nz/gp/");
  const text = [
    practice.name,
    practice.address,
    sanitizedUrl,
    practice.pho
  ].join(" ").toLowerCase();

  if (/(urgent care|accident|after hours|emergency|a\s*&\s*e|white cross|shorecare)/i.test(text)) return false;
  if (/(school|college|student health|student medical|campus health|campus medical|campus clinic|university|polytechnic|polytech|institute of technology|wintec|unitec)/i.test(text) || /\.ac\.nz(?:\/|$)/i.test(String(practice.url || practice.website || ""))) return false;
  if (/(dental|dentist|pharmacy|radiology|physio|physiotherapy|skin clinic|cosmetic)/i.test(text)) return false;

  const pho = cleanText(practice.pho);
  if (pho && pho.toLowerCase() !== "null") return true;

  return /(medical|health|doctor|doctors|family|clinic|practice|gp|hauora|whanau|whānau|community)/i.test(text);
}

function urlDomainForDedupe(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function practiceDedupeKey(practice) {
  const nameKey = slugify(practice.name || "");
  const streetMatch = String(practice.address || "")
    .match(/\b\d+[a-z]?\s+[a-z][a-z'\- ]{0,40}\s+(?:road|rd|street|st|avenue|ave|drive|dr|lane|ln|place|pl|terrace|tce|way|crescent|cres)\b/i);
  const streetKey = streetMatch
    ? slugify(streetMatch[0].replace(/\brd\b/gi, "road").replace(/\bst\b/gi, "street").replace(/\bave\b/gi, "avenue").replace(/\bdr\b/gi, "drive").replace(/\bln\b/gi, "lane").replace(/\bpl\b/gi, "place").replace(/\btce\b/gi, "terrace").replace(/\bcres\b/gi, "crescent"))
    : slugify(practice.address || "");
  const phoneDigits = String(practice.phone || "").replace(/\D/g, "");
  const contactKey = phoneDigits || urlDomainForDedupe(practice.url || practice.website || "");
  return `${nameKey}|${streetKey}|${contactKey}`;
}

function culturalTags(practice, website = publicUrl(practice.url)) {
  const text = [
    cleanText(practice.name).replace(/\bm[aā]ori\s+hill\b/gi, " "),
    website
  ].join(" ").toLowerCase();
  const tags = [];

  if (/\b(hauora|whanau|whānau|marae|iwi|maori|māori|kaupapa|ngāti|ngati|rongoa|rongoā)\b/i.test(text)) tags.push("maori");
  if (/\b(pasifika|pacific|pasefika|tongan|samoan|cook islands|vaka|fono|langimālie|langimalie|etu pasifika|etū pasifika)\b/i.test(text)) tags.push("pasifika");
  if (/\b(asian|chinese|korean|indian|mandarin|cantonese|hong kong|vietnamese|japanese|filipino|thai|hindi|punjabi|gujarati|urdu|tamil|telugu)\b/i.test(text)) tags.push("asian");
  if (/\b(rainbow|lgbt|lgbtq|lgbtqia|takatapui|takatāpui|sexuality|gender diverse|transgender|gay|lesbian|bisexual|intersex)\b/i.test(text)) tags.push("rainbow");
  if (/\b(trauma-informed|trauma informed)\b/i.test(text)) tags.push("trauma-informed");

  return tags;
}

function priceLabel(price) {
  if (price === null || price === undefined || String(price).trim() === "") {
    return "Fees vary by practice. Ask about enrolled-patient fees, Community Services Card rates, low-cost access, and funded mental health support.";
  }
  const number = Number(price);
  if (!Number.isFinite(number) || number <= 0 || number >= 900) {
    return "Fees vary by practice. Ask about enrolled-patient fees, Community Services Card rates, low-cost access, and funded mental health support.";
  }
  const rounded = Math.round(number * 100) / 100;
  return `DoctorPricer reports an adult GP fee around $${rounded}; fees can change, so ask about the current fee, Community Services Card rates, and funded mental health support.`;
}

function firstStepFor(practice) {
  const enrolling = Boolean(practice.active);
  const intro = practice.phone
    ? `Call ${practice.phone}`
    : "Use the practice website";

  if (enrolling) {
    return `${intro} and ask whether they are enrolling new patients, what the first appointment costs, and whether a GP or nurse can help with mental health or medication support.`;
  }

  return `${intro} to ask about a GP or nurse appointment. If you are not enrolled there, ask whether enrolments have reopened or whether they can suggest the nearest practice taking new patients.`;
}

export function mapPractice(practice, seed, fetchedAt, checkedDate = "") {
  const rawLat = numberOrEmpty(practice.lat);
  const rawLon = numberOrEmpty(practice.lng);
  const validCoords = rawLat !== "" && rawLon !== "" && isNewZealandCoordinate(rawLat, rawLon);
  const lat = validCoords ? rawLat : "";
  const lon = validCoords ? rawLon : "";
  const nearest = (validCoords && nearestSeed(lat, lon)) || seed;
  const region = nearest.region;
  const city = cleanText(cityFromAddress(practice.address, nearest.city, region)) || nearest.city;
  const name = cleanText(practice.name);
  const address = cleanText(practice.address);
  const phone = cleanText(practice.phone);
  const website = publicUrl(practice.url);
  const cleanPractice = { ...practice, name, address, phone, url: website };
  const tags = [
    "gp",
    "primary-care",
    "mental-health",
    "medication",
    "depression",
    "anxiety",
    "work",
    "cost",
    practice.active ? "enrolling" : "not-enrolling",
    ...culturalTags(cleanPractice, website)
  ];
  const availabilityChecked = checkedDate || fetchedAt;
  const capturedAt = /^\d{4}-\d{2}-\d{2}$/.test(availabilityChecked)
    ? `${availabilityChecked}T00:00:00.000Z`
    : `${fetchedAt}-01T00:00:00.000Z`;
  const evidence = [
    evidenceItem({ field: "name", value: name, sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: `DoctorPricer practice name: ${name}.`, capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true }),
    evidenceItem({ field: "type", value: "gp", sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: "DoctorPricer public practice listing used for GP discovery and fees.", capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true }),
    evidenceItem({ field: "address", value: address, sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: `DoctorPricer practice address: ${address}.`, capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true }),
    evidenceItem({ field: "phone", value: phone, sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: `DoctorPricer practice phone: ${phone}.`, capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true }),
    evidenceItem({ field: "website", value: website, sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: `DoctorPricer linked website: ${website}.`, capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true }),
    evidenceItem({ field: "cost", value: priceLabel(practice.price), sourceUrl: DOCTORPRICER_HOME, sourceType: "third_party_directory", excerpt: `DoctorPricer adult fee/enrolment data: ${priceLabel(practice.price)}.`, capturedAt, confidence: "medium", extractor: IMPORT_SOURCE, needsManualReview: true })
  ].filter((item) => item.value);

  return withAvailabilityDefaults({
    id: `gp-${slugify(practice.id || `${name}-${practice.address}`)}`,
    name,
    type: "gp",
    region,
    city,
    address,
    phone,
    text: "",
    email: "",
    website,
    lat,
    lon,
    ...(lat !== "" && lon !== "" ? {
      coordinateSource: `DoctorPricer public API ${fetchedAt}`,
      coordinatePrecision: "business listing",
      coordinateConfidence: "medium",
      geocodeNeedsManualReview: true
    } : {}),
    hours: "Ask the practice about appointment, enrolment, and after-hours options.",
    cost: priceLabel(practice.price),
    tags: [...new Set(tags)],
    needScope: [],
    fit: "General practice team that can help with mental health first steps, medication discussion, medical certificates, referrals, and access to funded primary mental health support where available.",
    firstStep: firstStepFor(cleanPractice),
    source: DOCTORPRICER_HOME,
    verified: fetchedAt,
    lastVerified: fetchedAt,
    confidence: "medium",
    sourceQuality: "third-party public GP listing",
    needsManualVerification: true,
    importSource: IMPORT_SOURCE,
    doctorPricer: {
      id: practice.id || "",
      pho: cleanText(practice.pho),
      enrolling: Boolean(practice.active),
      adultFee: practice.price !== null && practice.price !== undefined && String(practice.price).trim() !== "" && Number.isFinite(Number(practice.price)) ? Number(practice.price) : ""
    },
    sourceEvidence: sourceEvidenceShape(evidence),
    confidenceByField: confidenceByField(evidence)
  }, { checkedAt: availabilityChecked });
}

function mergeProvider(previous, incoming) {
  if (!previous) return incoming;
  const merged = { ...previous };

  for (const [key, value] of Object.entries(incoming)) {
    if (previous.importSource === IMPORT_SOURCE && key === "website" && value === "") {
      merged.website = "";
      continue;
    }

    const emptyArray = Array.isArray(value) && value.length === 0 && key !== "needScope";
    const emptyObject = value && typeof value === "object" && !Array.isArray(value) && !Object.keys(value).length;
    if (value === "" || value === undefined || value === null || emptyArray || emptyObject) continue;
    merged[key] = value;
  }

  return merged;
}

async function fetchPracticesForSeed(seed, attempt = 1) {
  const url = new URL(DOCTORPRICER_API);
  url.searchParams.set("lat", seed.lat);
  url.searchParams.set("lng", seed.lng);
  url.searchParams.set("age", cliOptions.age);
  url.searchParams.set("csc", cliOptions.csc);

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: {
      "accept": "application/json",
      "user-agent": "CareFinderAotearoa/1.0 GP refresh (https://github.com/johnfinnerty-nz/healthcare-finder-nz)"
    }
  });

  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || !contentType.includes("application/json")) {
    const waitMs = response.status === 429 ? Math.max(cliOptions.rateLimitMs * 6, 60000) : cliOptions.rateLimitMs * 2;
    if (attempt < 3) {
      console.warn(`DoctorPricer ${seed.region} returned ${response.status}; waiting ${Math.round(waitMs / 1000)}s before retry ${attempt + 1}.`);
      await sleep(waitMs);
      return fetchPracticesForSeed(seed, attempt + 1);
    }

    throw new Error(`DoctorPricer request failed for ${seed.region}: ${response.status} ${response.statusText || ""}`);
  }

  return response.json();
}

export async function runCli(argv = process.argv.slice(2)) {
  const dryRun = argv.includes("--dry-run");
  const noGeocode = argv.includes("--no-geocode");
  const replaceSource = argv.includes("--replace-source");
  const valueFlags = new Set(["--rate-limit-ms", "--age", "--csc", "--region"]);
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (valueFlags.has(arg)) {
      i += 1;
      continue;
    }
    if (arg.startsWith("--")) continue;
    positional.push(arg);
  }
  const providersPath = positional[0] || "providers.json";
  const rateLimitMs = numberOption(argv, "--rate-limit-ms", DEFAULT_RATE_LIMIT_MS);
  const age = numberOption(argv, "--age", DEFAULT_AGE);
  const csc = stringOption(argv, "--csc", String(DEFAULT_CSC));
  const onlyRegion = stringOption(argv, "--region", "");
  const seedList = onlyRegion
    ? regionSeeds.filter((seed) => seed.region.toLowerCase() === onlyRegion.toLowerCase())
    : regionSeeds;

  if (!seedList.length) {
    console.error(`No DoctorPricer seed matched region "${onlyRegion}".`);
    process.exitCode = 1;
    return;
  }

  cliOptions = { args: argv, dryRun, noGeocode, replaceSource, providersPath, rateLimitMs, age, csc, onlyRegion, seedList };

  const existing = fs.existsSync(providersPath) ? JSON.parse(fs.readFileSync(providersPath, "utf8")) : [];
  const providersById = new Map(existing.map((provider) => [provider.id, provider]));
  const existingIdByDedupeKey = new Map();
  for (const provider of existing) {
    if (provider.type !== "gp") continue;
    const dedupeKey = practiceDedupeKey(provider);
    if (dedupeKey && !existingIdByDedupeKey.has(dedupeKey)) {
      existingIdByDedupeKey.set(dedupeKey, provider.id);
    }
  }
  const nowIso = new Date().toISOString();
  const fetchedAt = nowIso.slice(0, 7);
  const checkedDate = nowIso.slice(0, 10);
  const watchlistPath = "data/monitors/provider-availability-watchlist.json";
  const watchlistRaw = fs.existsSync(watchlistPath) ? JSON.parse(fs.readFileSync(watchlistPath, "utf8")) : { items: [] };
  const watchlistItems = Array.isArray(watchlistRaw) ? watchlistRaw : (watchlistRaw.items || []);
  const watchlistIds = new Set();
  const watchlistNames = new Set();
  const watchlistDomains = new Set();
  for (const item of watchlistItems) {
    if (item?.id) watchlistIds.add(item.id);
    if (item?.providerCandidate?.id) watchlistIds.add(item.providerCandidate.id);
    if (item?.type === "gp") {
      if (item.name) watchlistNames.add(slugify(item.name));
      const domain = urlDomainForDedupe(item.url || item.providerCandidate?.website || "");
      if (domain) watchlistDomains.add(domain);
    }
  }
  const seenDoctorPricerIds = new Set();
  const changedIds = new Set();
  const importedKeys = new Set();
  const importedById = new Map();
  let rawCount = 0;
  let filteredOut = 0;
  let added = 0;
  let updated = 0;

  for (const [index, seed] of seedList.entries()) {
    const practices = await fetchPracticesForSeed(seed);
    rawCount += practices.length;
    console.log(`DoctorPricer ${seed.city} (${seed.region}): ${practices.length} records`);

    for (const practice of practices) {
      if (!practice?.name || !hasPublicGpShape(practice)) {
        filteredOut += 1;
        continue;
      }

      const key = practiceDedupeKey(practice);
      if (importedKeys.has(key)) continue;

      const record = mapPractice(practice, seed, fetchedAt, checkedDate);
      if (!record.phone && !record.website) {
        filteredOut += 1;
        continue;
      }
      const recordDomain = urlDomainForDedupe(record.website);
      if (watchlistIds.has(record.id)
        || watchlistNames.has(slugify(record.name))
        || (recordDomain && watchlistDomains.has(recordDomain))) {
        filteredOut += 1;
        continue;
      }
      const matchedExistingId = existingIdByDedupeKey.get(key);
      if (matchedExistingId && !providersById.has(record.id)) {
        record.id = matchedExistingId;
      }
      if (watchlistIds.has(record.id) || importedById.has(record.id)) continue;
      importedKeys.add(key);
      importedById.set(record.id, record);
      seenDoctorPricerIds.add(record.id);
    }

    if (index < seedList.length - 1) await sleep(rateLimitMs);
  }

  for (const record of importedById.values()) {
    if (providersById.has(record.id)) updated += 1;
    else added += 1;

    providersById.set(record.id, mergeProvider(providersById.get(record.id), record));
    changedIds.add(record.id);
  }

  if (replaceSource && seedList.length === regionSeeds.length && importedById.size >= 500) {
    for (const [id, provider] of providersById.entries()) {
      if (provider.importSource === IMPORT_SOURCE && !seenDoctorPricerIds.has(id)) {
        providersById.delete(id);
      }
    }
  }

  const output = [...providersById.values()].sort((a, b) =>
    a.region.localeCompare(b.region) || a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
  );

  const geocodeSummary = noGeocode
    ? null
    : await geocodeProviderRecords(output, {
        providerIds: changedIds,
        failSoft: true
      });

  if (!dryRun) {
    fs.mkdirSync(path.dirname(path.resolve(providersPath)), { recursive: true });
    fs.writeFileSync(providersPath, `${JSON.stringify(output, null, 2)}\n`);
  }

  console.log(`DoctorPricer GP import complete. Raw records ${rawCount}; filtered out ${filteredOut}; unique public GP clinics ${importedById.size}.`);
  console.log(`Added ${added}; updated ${updated};${dryRun ? " dry run, not written;" : ""} output ${path.resolve(providersPath)}.`);
  if (geocodeSummary) {
    for (const line of geocodeSummary.logs) console.log(line);
    console.log(`Geocoding for this import: checked ${geocodeSummary.checked}; updated ${geocodeSummary.updated}; no match ${geocodeSummary.noMatch}; failed ${geocodeSummary.failed}; skipped ${geocodeSummary.skipped}.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runCli();
}

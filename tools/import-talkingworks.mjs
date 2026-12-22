import fs from "node:fs";
import path from "node:path";
import { withAvailabilityDefaults } from "./lib/provider-availability.mjs";
import { isNewZealandCoordinate } from "./lib/provider-geocoder.mjs";

const UA = "CareFinderAotearoa/1.0 (https://github.com/johnfinnerty-nz/healthcare-finder-nz)";
const TW_API = "https://www.talkingworks.co.nz/wp-json/wp/v2/listing";
const COUNSELLORS_CAT_ID = 51;

const argv = process.argv.slice(2);
const outPath = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : "C:\\Users\\johnf\\.gemini\\antigravity\\brain\\ee29c22c-27c5-4553-a7a9-9e95f632ff35\\scratch\\batch-talkingworks.json";
const providersPath = argv.includes("--providers") ? argv[argv.indexOf("--providers") + 1] : "providers.json";
const watchlistPath = argv.includes("--watchlist") ? argv[argv.indexOf("--watchlist") + 1] : "data/monitors/provider-availability-watchlist.json";
const maxListings = argv.includes("--limit") ? Number(argv[argv.indexOf("--limit") + 1]) : 0;

function decodeHtml(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&ndash;/gi, "-")
    .replace(/&mdash;/gi, "-")
    .replace(/&middot;/gi, ".")
    .replace(/&rsquo;|&#8217;|&#039;|&apos;/gi, "'")
    .replace(/&lsquo;|&#8216;/gi, "'")
    .replace(/&ldquo;|&#8220;|&rdquo;|&#8221;|&quot;/gi, "\"")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function cleanText(value) {
  return decodeHtml(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+--+\s+/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normName(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

function phoneDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

function urlDomain(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

const blockedWebsiteHosts = /(?:talkingworks\.co\.nz|facebook\.com|instagram\.com|linkedin\.com|twitter\.com|x\.com|pinterest\.com|reddit\.com|youtube\.com|youtu\.be|tiktok\.com|google\.com|maps\.google|goo\.gl|gmpg\.org|schema\.org|wordpress\.org|w\.org|googletagmanager\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|gravatar\.com|psychologytoday\.com|findsupport\.co\.nz|nzac\.org\.nz|nzccp\.co\.nz|apanz\.org\.nz|healthpoint\.co\.nz|psychologistsboard\.org\.nz|cab\.org\.nz)/i;

const regionSlugMap = new Map([
  ["whangarei-counsellors", "Northland"],
  ["northland-counsellors", "Northland"],
  ["auckland-counsellors-psychologists", "Auckland"],
  ["auckland-cbd-counsellors", "Auckland"],
  ["central-auckland-counsellors", "Auckland"],
  ["northshore-counsellors", "Auckland"],
  ["south-auckland-counsellors", "Auckland"],
  ["west-auckland-counsellors", "Auckland"],
  ["east-auckland-counsellors", "Auckland"],
  ["warkworth-wellsford-counsellors", "Auckland"],
  ["waiheke-island-counsellors", "Auckland"],
  ["pukekohe-counsellors", "Auckland"],
  ["hamilton-counsellors", "Waikato"],
  ["waikato-counsellors", "Waikato"],
  ["cambridge-counsellors", "Waikato"],
  ["coromandel-counsellors", "Waikato"],
  ["tauranga-counsellors", "Bay of Plenty"],
  ["bay-of-plenty-counsellors", "Bay of Plenty"],
  ["rotorua-counsellors", "Rotorua and Taupo"],
  ["taupo-counsellors", "Rotorua and Taupo"],
  ["gisborne-counsellors", "Tairawhiti"],
  ["tairawhiti-counsellors", "Tairawhiti"],
  ["hawkes-bay-counsellors", "Hawke's Bay"],
  ["napier-hastings-counsellors", "Hawke's Bay"],
  ["new-plymouth", "Taranaki"],
  ["taranaki-counsellors", "Taranaki"],
  ["palmerston-north-counsellors", "Manawatu-Whanganui"],
  ["whanganui-counsellors", "Manawatu-Whanganui"],
  ["manawatu-counsellors", "Manawatu-Whanganui"],
  ["kapiti-counsellors", "Wellington"],
  ["wairarapa-counsellors", "Wairarapa"],
  ["wellington-counsellors-and-psychologists", "Wellington"],
  ["wellington-cbd-counsellors", "Wellington"],
  ["lower-hutt-counsellors", "Wellington"],
  ["upper-hutt-counsellors", "Wellington"],
  ["porirua-counsellors", "Wellington"],
  ["nelson-counsellors-and-psychologists", "Nelson Marlborough Tasman"],
  ["marlborough-counsellors", "Nelson Marlborough Tasman"],
  ["blenheim-counsellors", "Nelson Marlborough Tasman"],
  ["christchurch-counsellors", "Canterbury"],
  ["canterbury-counsellors", "Canterbury"],
  ["timaru-counsellors-and-psychologists", "South Canterbury"],
  ["greymouth-and-westport-counsellors", "West Coast"],
  ["otago-counsellors", "Otago"],
  ["dunedin-counsellors", "Otago"],
  ["queenstown-counsellors", "Otago"],
  ["wanaka-counsellors", "Otago"],
  ["southland-counsellors", "Southland"],
  ["invercargill-counsellors", "Southland"],
]);

const regionCentres = [
  { region: "Northland", city: "Whangarei", lat: -35.7251, lon: 174.3237 },
  { region: "Auckland", city: "Auckland", lat: -36.8485, lon: 174.7633 },
  { region: "Waikato", city: "Hamilton", lat: -37.787, lon: 175.2793 },
  { region: "Bay of Plenty", city: "Tauranga", lat: -37.6878, lon: 176.1651 },
  { region: "Rotorua and Taupo", city: "Rotorua", lat: -38.1368, lon: 176.2497 },
  { region: "Rotorua and Taupo", city: "Taupo", lat: -38.6857, lon: 176.0702 },
  { region: "Tairawhiti", city: "Gisborne", lat: -38.6623, lon: 178.0176 },
  { region: "Hawke's Bay", city: "Napier", lat: -39.4928, lon: 176.912 },
  { region: "Taranaki", city: "New Plymouth", lat: -39.0579, lon: 174.0742 },
  { region: "Manawatu-Whanganui", city: "Palmerston North", lat: -40.3523, lon: 175.6082 },
  { region: "Manawatu-Whanganui", city: "Whanganui", lat: -39.9301, lon: 175.0479 },
  { region: "Wairarapa", city: "Masterton", lat: -40.9497, lon: 175.6575 },
  { region: "Wellington", city: "Wellington", lat: -41.2865, lon: 174.7762 },
  { region: "Nelson Marlborough Tasman", city: "Nelson", lat: -41.2706, lon: 173.284 },
  { region: "Nelson Marlborough Tasman", city: "Blenheim", lat: -41.5134, lon: 173.9612 },
  { region: "Canterbury", city: "Christchurch", lat: -43.5321, lon: 172.6362 },
  { region: "South Canterbury", city: "Timaru", lat: -44.3967, lon: 171.2536 },
  { region: "West Coast", city: "Greymouth", lat: -42.4504, lon: 171.2108 },
  { region: "Otago", city: "Dunedin", lat: -45.8788, lon: 170.5028 },
  { region: "Otago", city: "Queenstown", lat: -45.0312, lon: 168.6626 },
  { region: "Southland", city: "Invercargill", lat: -46.4132, lon: 168.3538 },
];

function kmBetween(aLat, aLon, bLat, bLon) {
  const R = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLon = (bLon - aLon) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function nearestRegion(lat, lon) {
  return regionCentres
    .map((c) => ({ ...c, d: kmBetween(lat, lon, c.lat, c.lon) }))
    .sort((a, b) => a.d - b.d)[0];
}

function cityFromLocationTerm(locTerm, fallback) {
  if (!locTerm) return fallback;
  const cleaned = cleanText(locTerm)
    .replace(/\b(?:counsellors?|psychologists?|and|online)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const first = cleaned.split(",")[0]?.trim();
  if (!first) return fallback;
  if (first === first.toUpperCase() && first.length > 3) {
    return first.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return first;
}

function cityFromYoastTitle(yoastTitle) {
  const beforeDash = cleanText(yoastTitle).replace(/\s*-\s*TalkingWorks.*$/i, "");
  const parts = beforeDash.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) return "";
  const last = parts[parts.length - 1].replace(/\s*&\s*$/, "").trim();
  if (!last || /\b(?:online|counsellor|psychologist|psychotherapist|therapist|nz|new zealand|social worker|coach)\b/i.test(last)) return "";
  if (last.length > 35) return "";
  return last;
}

const supportPreferencePatterns = {
  maori: /\b(whanau|whānau|marae|iwi|maori|māori|kaupapa|ngāti|ngati|rongoa|rongoā)\b/i,
  pasifika: /\b(pasifika|pacific|tongan|samoan|cook islands|vaka|fono|langimālie|langimalie|etu pasifika|etū pasifika)\b/i,
  asian: /\b(asian|chinese|korean|indian|mandarin|cantonese|hong kong|vietnamese|japanese|filipino|thai|hindi|punjabi|gujarati|urdu|tamil|telugu)\b/i,
  rainbow: /\b(rainbow|lgbt|lgbtq|lgbtqia|takatapui|takatāpui|sexuality|gender diverse|transgender|gay|lesbian|bisexual|intersex)\b/i,
  "trauma-informed": /\b(trauma-informed|trauma informed)\b/i,
};

const tagMapping = [
  [/anxiety|panic|phobia|worry/, "anxiety"],
  [/depression|low-mood|mood/, "depression"],
  [/trauma-informed/, "trauma-informed"],
  [/trauma|ptsd|abuse|sexual|domestic-violence/, "trauma"],
  [/alcohol|drug|addiction|gambling|substance/, "addiction"],
  [/workplace|burnout|work-stress|career|employment|stress/, "work"],
  [/grief|loss|bereavement/, "grief"],
  [/relationship|couple|marriage|divorce|separation|family/, "relationships"],
  [/\bocd\b|obsessive/, "ocd"],
  [/\badhd\b/, "adhd"],
  [/autism|audhd|neurodiverg/, "autism"],
  [/eating|body-image/, "eating"],
  [/parenting/, "parenting"],
  [/sleep|insomnia/, "sleep"],
  [/anger/, "anger"],
  [/self-esteem|confidence/, "self-esteem"],
  [/adolescent|young-people|youth|teen/, "youth"],
  [/\bchild\b|\bchildren\b/, "child"],
  [/older-adult|senior/, "senior"],
  [/\bacc\b/, "acc"],
];

function classifyType(name, yoastTitle, listTags) {
  const head = `${name} ${yoastTitle}`.toLowerCase();
  // TalkingWorks cat 51 occasionally includes psychiatrists, psychologists, psychotherapists, counsellors
  if (/\bpsychiatrist\b/.test(head)) return "psychiatrist";
  if (/\b(?:clinical|counselling|registered|educational|health|general)\s+psychologist\b/.test(head)
    || /\bpsychologist\b/.test(yoastTitle.toLowerCase())) {
    return "psychologist";
  }
  return "counsellor";
}

function genderFromTitle(name) {
  const lower = cleanText(name).toLowerCase();
  if (/\(\s*she\s*\/\s*her\b|\(\s*she\s*\/\s*they\b/.test(lower)) return "female";
  if (/\(\s*he\s*\/\s*him\b|\(\s*he\s*\/\s*they\b/.test(lower)) return "male";
  return "";
}

function ageGroupsFromTagsAndText(tagSlugs, text) {
  const joined = `${tagSlugs.join(" ")} ${text}`.toLowerCase();
  const out = [];
  if (/\bchildren\b|\bchild\b|\btamariki\b/.test(joined)) out.push("Children");
  if (/\badolescent|\byoung[- ]people\b|\byouth\b|\bteen\b|\brangatahi\b/.test(joined)) out.push("Adolescents");
  if (/\badult|\b18\+/.test(joined) || out.length === 0) out.push("Adults");
  if (/\bolder[- ]adult|\bsenior\b/.test(joined)) out.push("Older adults");
  return [...new Set(out)];
}

async function fetchJson(url, attempt = 1) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) {
    if (attempt < 3) {
      await new Promise((res) => setTimeout(res, 2000 * attempt));
      return fetchJson(url, attempt + 1);
    }
    throw new Error(`HTTP ${r.status} for ${url}`);
  }
  return { data: await r.json(), headers: r.headers };
}

async function fetchText(url, attempt = 1) {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) {
      if (attempt < 2 && r.status >= 500) {
        await new Promise((res) => setTimeout(res, 1500));
        return fetchText(url, attempt + 1);
      }
      return "";
    }
    return await r.text();
  } catch {
    if (attempt < 2) {
      await new Promise((res) => setTimeout(res, 1200));
      return fetchText(url, attempt + 1);
    }
    return "";
  }
}

async function main() {
  const existing = JSON.parse(fs.readFileSync(providersPath, "utf8"));
  const watchlistRaw = fs.existsSync(watchlistPath) ? JSON.parse(fs.readFileSync(watchlistPath, "utf8")) : { items: [] };
  const wlItems = Array.isArray(watchlistRaw) ? watchlistRaw : (watchlistRaw.items || []);

  const existingIds = new Set(existing.map((p) => p.id));
  const existingNames = new Set(existing.map((p) => normName(p.name)));
  const existingDomains = new Set(existing.map((p) => urlDomain(p.website)).filter(Boolean));
  const existingPhones = new Set(existing.map((p) => phoneDigits(p.phone)).filter((d) => d.length >= 7));

  const wlIds = new Set(wlItems.flatMap((i) => [i.id, i.providerCandidate?.id]).filter(Boolean));
  const wlNames = new Set(wlItems.map((i) => normName(i.name)).filter(Boolean));
  const wlDomains = new Set(wlItems.map((i) => urlDomain(i.url || i.providerCandidate?.website)).filter(Boolean));

  // Fetch location taxonomy map
  const locRes = await fetchJson(`${TW_API.replace("/listing", "/location")}?per_page=100`);
  const locById = new Map(locRes.data.map((t) => [t.id, { slug: t.slug, name: cleanText(t.name) }]));
  const tagById = new Map();
  // Skip slow paginated list-tags fetch when class_list already exposes all list-tags-* slugs cleanly.
  const first = await fetchJson(`${TW_API}?listing-category=${COUNSELLORS_CAT_ID}&per_page=100&page=1`);
  const totalPages = Number(first.headers.get("x-wp-totalpages") || 1);
  const allItems = [...first.data];
  for (let p = 2; p <= totalPages; p += 1) {
    const next = await fetchJson(`${TW_API}?listing-category=${COUNSELLORS_CAT_ID}&per_page=100&page=${p}`);
    allItems.push(...next.data);
  }
  const items = maxListings > 0 ? allItems.slice(0, maxListings) : allItems;
  console.log(`TalkingWorks cat=51 fetched: ${allItems.length} listings (processing ${items.length}).`);

  const today = new Date().toISOString();
  const verifiedMonth = today.slice(0, 7);
  const checkedDate = today.slice(0, 10);

  const staged = [];
  const seenIds = new Set();
  const seenNames = new Set();
  const seenDomains = new Set();
  let skippedDup = 0;
  let skippedWatchlist = 0;
  let skippedNoContact = 0;
  let skippedNonProvider = 0;
  let fetchedPages = 0;

  // Concurrent HTML worker pool (rate-polite: 6 concurrent)
  const queue = [...items];
  const concurrency = 6;
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      const classes = Array.isArray(item.class_list) ? item.class_list : [];
      if (classes.some((c) => /listing-category-(?:rooms|job-vacancies|pdevents)/.test(c))) {
        skippedNonProvider += 1;
        continue;
      }
      const rawName = cleanText(item.title?.rendered || "");
      const yoastTitle = cleanText(item.yoast_head_json?.title || "");
      if (!rawName || /(?:room for rent|office for rent|consulting room|job vacancy|workshop|webinar)/i.test(rawName)) {
        skippedNonProvider += 1;
        continue;
      }
      // Exclude university/school/campus clinics
      if (/(?:university|student health|campus clinic|polytech)/i.test(`${rawName} ${yoastTitle}`)) {
        skippedNonProvider += 1;
        continue;
      }

      const nameKey = normName(rawName.replace(/\([^)]*\)/g, "").trim()) || normName(rawName);
      if (wlNames.has(nameKey) || wlNames.has(normName(rawName))) {
        skippedWatchlist += 1;
        continue;
      }
      if (existingNames.has(normName(rawName)) || seenNames.has(normName(rawName))) {
        skippedDup += 1;
        continue;
      }

      const html = await fetchText(item.link);
      fetchedPages += 1;
      if (fetchedPages % 100 === 0) console.log(`Fetched ${fetchedPages}/${items.length} TalkingWorks pages (staged ${staged.length})...`);

      if (!html) {
        skippedNoContact += 1;
        continue;
      }

      const latLan = html.match(/data-lat="([-\d.]+)"[^>]*data-lan="([-\d.]+)"/i);
      const rawLat = latLan ? Number(latLan[1]) : NaN;
      const rawLon = latLan ? Number(latLan[2]) : NaN;
      const validCoords = Number.isFinite(rawLat) && Number.isFinite(rawLon) && isNewZealandCoordinate(rawLat, rawLon);

      const phones = [...new Set([...html.matchAll(/href="tel:([^"]+)"/gi)].map((m) => cleanText(m[1])).filter((p) => phoneDigits(p).length >= 7))];
      const emails = [...new Set([...html.matchAll(/href="mailto:([^"?]+)/gi)].map((m) => cleanText(m[1])).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))];

      let website = "";
      const extWebsite = html.match(/class="[^"]*lp-listing-website[^"]*"[\s\S]{0,260}?href="(https?:\/\/[^"]+)"/i)
        || html.match(/href="(https?:\/\/[^"]+)"[^>]*>[^<]*(?:visit website|website|my website)[^<]*<\/a>/i)
        || [...html.matchAll(/class="[^"]*(?:website|listing-url|web-link)[^"]*"[\s\S]{0,200}?href="(https?:\/\/[^"]+)"/gi)][0];
      if (extWebsite && !blockedWebsiteHosts.test(extWebsite[1])) {
        website = cleanText(extWebsite[1]);
      }

      // Some TalkingWorks listings put website inside the sidebar phone/web <ul> without a special class
      if (!website) {
        const iconWeb = html.match(/fa-(?:globe|link|external-link)[\s\S]{0,200}?href="(https?:\/\/[^"]+)"/i);
        if (iconWeb && !blockedWebsiteHosts.test(iconWeb[1])) website = cleanText(iconWeb[1]);
      }

      if (website && /\.ac\.nz(?:\/|$)/i.test(website)) {
        skippedNonProvider += 1;
        continue;
      }

      const dom = urlDomain(website);
      if (dom && wlDomains.has(dom)) {
        skippedWatchlist += 1;
        continue;
      }
      // Dedupe against existing providers ONLY when exact domain AND similar name or solo practice phone match
      const phone = phones[0] || "";
      const email = emails[0] || "";
      if (!phone && !email && !website) {
        skippedNoContact += 1;
        continue;
      }
      const pDig = phoneDigits(phone);
      if (dom && existingDomains.has(dom)) {
        skippedDup += 1;
        continue;
      }
      if (pDig && pDig.length >= 8 && existingPhones.has(pDig)) {
        skippedDup += 1;
        continue;
      }
      if (dom && seenDomains.has(dom)) {
        skippedDup += 1;
        continue;
      }

      // Determine location & region
      const locTerms = (item.location || []).map((lid) => locById.get(lid)).filter(Boolean);
      const locSlugs = locTerms.map((t) => t.slug);
      let region = "";
      for (const s of locSlugs) {
        if (regionSlugMap.has(s)) {
          region = regionSlugMap.get(s);
          break;
        }
      }
      if (!region && validCoords) {
        region = nearestRegion(rawLat, rawLon).region;
      }
      const isOnlineOnly = classes.includes("features-online-consultations") && !validCoords && !region;
      if (!region) region = isOnlineOnly ? "National" : "National";

      const fallbackCity = validCoords ? nearestRegion(rawLat, rawLon).city : region;
      // Pick the most specific location term (fewest listings or suburb-level)
      const specificLoc = locTerms.find((t) => t.slug !== "auckland-counsellors-psychologists" && t.slug !== "wellington-counsellors-and-psychologists") || locTerms[0];
      let city = cityFromYoastTitle(yoastTitle) || cityFromLocationTerm(specificLoc?.name, fallbackCity) || fallbackCity;
      if (region === "National") city = "Online across New Zealand";

      const classTagSlugs = classes
        .filter((c) => c.startsWith("list-tags-"))
        .map((c) => c.slice("list-tags-".length));
      const tagSlugs = [...new Set(classTagSlugs)];
      const tagNames = tagSlugs.map((s) => s.replace(/-/g, " ").replace(/\b(?:act|dbt|cbt|emdr|ocd|adhd|ptsd)\b/gi, (m) => m.toUpperCase()));
      const contentPlain = cleanText(item.content?.rendered || "");
      const onlineAvailable = classes.includes("features-online-consultations") || /\b(?:online|zoom|telehealth|video)\s+(?:sessions?|consultations?|counselling|therapy)\b/i.test(contentPlain);

      const type = classifyType(rawName, yoastTitle, tagSlugs);
      const idBase = slugify(item.slug || rawName).slice(0, 64);
      const id = `tw-${slugify(region).slice(0, 12)}-${idBase}`;
      if (existingIds.has(id) || wlIds.has(id) || seenIds.has(id)) {
        skippedDup += 1;
        continue;
      }

      const tags = new Set([type, "direct-contact", "fit"]);
      if (onlineAvailable) {
        tags.add("telehealth");
        tags.add("online");
      }
      const joinedTags = tagSlugs.join(" ");
      for (const [pat, tag] of tagMapping) {
        if (pat.test(joinedTags)) tags.add(tag);
      }
      // Strict audit-support-preferences compliance: add opt-in tag if name/website matches!
      const hiConfText = `${rawName} ${website || item.link}`;
      for (const [prefTag, pat] of Object.entries(supportPreferencePatterns)) {
        if (pat.test(hiConfText)) tags.add(prefTag);
      }

      const ageGroups = ageGroupsFromTagsAndText(tagSlugs, "");
      const providerGender = genderFromTitle(rawName);
      const displayName = rawName.replace(/\s*\(\s*(?:she|he|they)\s*\/[^)]*\)\s*/i, "").trim() || rawName;

      // Ensure fit stays strictly grounded in listed title + TalkingWorks tags + online flag
      const specList = tagNames.filter((n) => !/^(?:adults?|adolescents?|children|young people|older adults?)$/i.test(n)).slice(0, 10);
      const roleDesc = type === "psychologist"
        ? "psychologist"
        : type === "psychiatrist"
          ? "psychiatrist"
          : "counsellor or therapist";
      const fitParts = [`TalkingWorks-listed ${roleDesc} in ${city}${region !== "National" ? ` (${region})` : ""}.`];
      if (specList.length) fitParts.push(`Listed areas include ${specList.join(", ")}.`);
      if (onlineAvailable) fitParts.push("Online consultations are listed as available.");
      if (type === "psychiatrist") fitParts.push("Confirm whether a GP referral is required before booking.");

      const record = withAvailabilityDefaults({
        id,
        name: displayName,
        type,
        region,
        city,
        address: "",
        phone,
        text: "",
        email,
        website: website || item.link,
        ...(validCoords ? {
          lat: rawLat,
          lon: rawLon,
          coordinateSource: `TalkingWorks public listing ${verifiedMonth}`,
          coordinatePrecision: "directory listing",
          coordinateConfidence: "medium",
          geocodeNeedsManualReview: true,
        } : {}),
        hours: "Contact provider to confirm current appointment hours and availability.",
        cost: "Private fees apply. Ask about current session fees, ACC, EAP, WINZ, insurance, or sliding-scale options.",
        tags: [...tags],
        needScope: [],
        specialties: specList,
        ageGroups,
        ...(providerGender ? { providerGender, providerGenderSource: item.link } : {}),
        onlineAvailable,
        phoneSupport: Boolean(phone),
        inPerson: validCoords || region !== "National",
        ...(type === "psychiatrist" ? {
          requiresReferral: true,
          referralType: "unknown",
          referralSourceUrl: item.link,
          referralSourceExcerpt: "TalkingWorks listing; confirm whether a GP referral is required before booking.",
          referralConfidence: "low",
          referralLastChecked: verifiedMonth,
          referralNeedsManualReview: true,
        } : {}),
        fit: cleanText(fitParts.join(" ")),
        firstStep: phone
          ? `Call ${phone} or check the TalkingWorks profile to confirm fit, current fees, funding options, and availability.`
          : "Use the listing link or website to contact the practitioner and ask about fit, current fees, and availability.",
        source: item.link,
        verified: verifiedMonth,
        lastVerified: verifiedMonth,
        confidence: "medium",
        sourceQuality: "professional register or directory",
        needsManualVerification: true,
        importSource: "talkingworks",
      }, { checkedAt: checkedDate });

      seenIds.add(id);
      seenNames.add(normName(rawName));
      seenNames.add(normName(displayName));
      if (dom) seenDomains.add(dom);
      staged.push(record);
    }
  });

  await Promise.all(workers);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(staged, null, 2)}\n`);

  const byRegion = {};
  const byType = {};
  for (const r of staged) {
    byRegion[r.region] = (byRegion[r.region] || 0) + 1;
    byType[r.type] = (byType[r.type] || 0) + 1;
  }
  console.log(JSON.stringify({
    totalCat51: allItems.length,
    processed: items.length,
    stagedCount: staged.length,
    skippedDup,
    skippedWatchlist,
    skippedNoContact,
    skippedNonProvider,
    byType,
    byRegion,
    outPath,
  }, null, 2));
}

await main();

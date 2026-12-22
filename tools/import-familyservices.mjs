import fs from "node:fs";
import path from "node:path";
import { withAvailabilityDefaults } from "./lib/provider-availability.mjs";

const UA = "CareFinderAotearoa/1.0 (https://github.com/johnfinnerty-nz/healthcare-finder-nz)";
const FSD_BASE = "https://www.familyservices.govt.nz/directory/";

const argv = process.argv.slice(2);
const outPath = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : "C:\\Users\\johnf\\.gemini\\antigravity\\brain\\ee29c22c-27c5-4553-a7a9-9e95f632ff35\\scratch\\batch-fsd.json";
const providersPath = argv.includes("--providers") ? argv[argv.indexOf("--providers") + 1] : "providers.json";
const watchlistPath = argv.includes("--watchlist") ? argv[argv.indexOf("--watchlist") + 1] : "data/monitors/provider-availability-watchlist.json";
const maxProviders = argv.includes("--limit") ? Number(argv[argv.indexOf("--limit") + 1]) : 0;

// Official MSD Family Services Directory public search category IDs (no CAPTCHA).
const fsdCategories = [
  { id: "719", label: "Mental Health" },
  { id: "1", label: "Addiction" },
  { id: "966", label: "Family Violence" },
  { id: "5510", label: "Youth Services" },
];

const fsdRegions = [
  { id: "2", appRegion: "Auckland", fallbackCity: "Auckland" },
  { id: "3", appRegion: "Bay of Plenty", fallbackCity: "Tauranga" },
  { id: "4", appRegion: "Canterbury", fallbackCity: "Christchurch" },
  { id: "17", appRegion: "Tairawhiti", fallbackCity: "Gisborne" },
  { id: "6", appRegion: "Hawke's Bay", fallbackCity: "Napier" },
  { id: "7", appRegion: "Manawatu-Whanganui", fallbackCity: "Palmerston North" },
  { id: "8", appRegion: "Nelson Marlborough Tasman", fallbackCity: "Blenheim" },
  { id: "9", appRegion: "Nelson Marlborough Tasman", fallbackCity: "Nelson" },
  { id: "10", appRegion: "Northland", fallbackCity: "Whangarei" },
  { id: "11", appRegion: "Otago", fallbackCity: "Dunedin" },
  { id: "12", appRegion: "Southland", fallbackCity: "Invercargill" },
  { id: "13", appRegion: "Taranaki", fallbackCity: "New Plymouth" },
  { id: "14", appRegion: "Nelson Marlborough Tasman", fallbackCity: "Motueka" },
  { id: "15", appRegion: "Waikato", fallbackCity: "Hamilton" },
  { id: "1", appRegion: "Wellington", fallbackCity: "Wellington" },
  { id: "16", appRegion: "West Coast", fallbackCity: "Greymouth" },
];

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
    });
}

function cleanText(value) {
  return decodeHtml(value)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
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

function extractMainSection(html) {
  const h1Idx = html.search(/<h1[^>]*>/i);
  const start = h1Idx >= 0 ? h1Idx : 0;
  let end = html.indexOf("Back to top", start);
  const altEnd = html.indexOf("Site details", start);
  if (altEnd >= 0 && (end < 0 || altEnd < end)) end = altEnd;
  const altEnd2 = html.indexOf("Location on map", start);
  if (altEnd2 >= 0 && (end < 0 || altEnd2 < end)) end = altEnd2;
  return end > start ? html.slice(start, end) : html.slice(start);
}

function extractCleanPhone(sectionHtml, sectionPlain) {
  // Prefer structured tel: links when clean
  const telMatches = [...sectionHtml.matchAll(/href="tel:([^"]+)"/gi)]
    .map((m) => cleanText(m[1]).replace(/[^\d+\s()-]/g, "").trim())
    .filter((p) => {
      const d = phoneDigits(p);
      return d.length >= 7 && d.length <= 12;
    });
  if (telMatches.length) {
    const raw = telMatches[0];
    // Format plain 0800/09/03 numbers cleanly if they came concatenated
    if (/^0800\d{6,7}$/.test(raw)) return `0800 ${raw.slice(4, 7)} ${raw.slice(7)}`;
    if (/^0508\d{6,7}$/.test(raw)) return `0508 ${raw.slice(4, 7)} ${raw.slice(7)}`;
    return raw;
  }
  const phoneField = sectionPlain.match(/Phone:\s*([^]+?)(?:Fax:|Email:|Website:|Last updated|FSD\d|$)/i);
  if (!phoneField) return "";
  const match = phoneField[1].match(/(?:\(0[2-9]\)|\(0800\)|\(0508\)|0[2-9]|0800|0508|\+64)[\s-]?\d{2,4}[\s-]?\d{3,4}(?:[\s-]?\d{1,3})?/);
  if (!match) return "";
  const candidate = cleanText(match[0]).replace(/[()]/g, "").trim();
  const d = phoneDigits(candidate);
  return d.length >= 7 && d.length <= 12 ? candidate : "";
}

const supportPreferencePatterns = {
  maori: /\b(whanau|whānau|marae|iwi|maori|māori|kaupapa|ngāti|ngati|rongoa|rongoā)\b/i,
  pasifika: /\b(pasifika|pacific|tongan|samoan|cook islands|vaka|fono|langimālie|langimalie|etu pasifika|etū pasifika)\b/i,
  asian: /\b(asian|chinese|korean|indian|mandarin|cantonese|hong kong|vietnamese|japanese|filipino|thai|hindi|punjabi|gujarati|urdu|tamil|telugu)\b/i,
  rainbow: /\b(rainbow|lgbt|lgbtq|lgbtqia|takatapui|takatāpui|sexuality|gender diverse|transgender|gay|lesbian|bisexual|intersex)\b/i,
  "trauma-informed": /\b(trauma-informed|trauma informed)\b/i,
};

const sharedGovDomains = /(?:familyservices\.govt\.nz|healthpoint\.co\.nz|healthnz\.govt\.nz|info\.health\.nz|tewhatuora\.govt\.nz|justice\.govt\.nz|msd\.govt\.nz|workandincome\.govt\.nz|orangatamariki\.govt\.nz|police\.govt\.nz|corrections\.govt\.nz|acc\.co\.nz|facebook\.com|instagram\.com|linkedin\.com)/i;

function classifyFsdType(name, sectionBody, catsMatched) {
  const head = name.toLowerCase();
  const text = `${name} ${sectionBody}`.toLowerCase();
  if (/(?:women'?s?\s+centre|women'?s?\s+health\s+collective|wahine.*centre|wāhine.*centre)/i.test(head)) return "womens-centre";
  if (/(?:men'?s?\s+centre|male\s+room|tautoko\s+t[aā]ne|tauawhi.*men|men\s+and\s+trauma|man\s+alive)/i.test(head)) return "mens-centre";
  if (/(?:helpline|lifeline|crisis\s+line|phone\s+line|text\s+line)/i.test(head) && !/(?:clinic|hospital|team|centre|trust|services)/i.test(head)) return "helpline";
  if (catsMatched.has("1") || /(?:alcohol|drug|addiction|aod|gambling|detox|rehab|odyssey|carenz|al-anon|narcotics anonymous|problem gambling)/i.test(head)) return "addiction";
  if (/(?:youth\s+one\s+stop|yoss|youth\s+health|rangatahi|taiohi|youth\s+mental)/i.test(head) || (catsMatched.has("5510") && !catsMatched.has("719") && /(?:counsell|mental health|wellbeing|therapy|health clinic|one stop)/i.test(text))) return "youth";
  if (/(?:dhb|te whatu ora|health new zealand|health nz|camhs|icamhs|icahms|mhsop|mental health team|community mental health|crisis assessment|early intervention|maternal mental|hospital|inpatient|district health)/i.test(text)) return "public-service";
  if (/(?:psychiatrist|psychiatry)/i.test(head)) return "psychiatrist";
  if (/(?:psychologist|psychology)/i.test(head)) return "psychologist";
  if (/(?:counsell|therapy|therapist|psychotherap)/i.test(head)) return "counsellor";
  return "public-service";
}

function isMentalHealthRelevant(name, sectionBody, catsMatched) {
  const text = `${name} ${sectionBody}`.toLowerCase();
  if (/(?:university|polytech|student health|campus health|school guidance|rest home|retirement village|early childhood|kindergarten|playcentre|budgeting only|foodbank only|op shop|animal shelter|citizens advice bureau|driving school|sports club|rugby|netball|football|swimming)/i.test(text)) return false;
  if (/\.ac\.nz(?:\/|$)/i.test(text)) return false;
  if (!catsMatched.has("719") && !catsMatched.has("1")) {
    if (!/(?:mental health|counsell|therapy|psycholog|psychiatr|trauma|abuse|sexual harm|family violence|domestic violence|women'?s refuge|refuge|wellbeing|support group|addiction|alcohol|drug|gambling|youth health|one stop shop|yoss|anxiety|depression|grief|suicid)/i.test(text)) {
      return false;
    }
  }
  return true;
}

function inferSubregion(region, text) {
  const lower = text.toLowerCase();
  if (region === "Rotorua and Taupo" || /\b(?:rotorua|taupo|taupō|turangi|tūrangi)\b/.test(lower)) return "Rotorua and Taupo";
  if (region === "Canterbury" && /\b(?:timaru|waimate|geraldine|temuka|fairlie|twizel|south canterbury|mackenzie)\b/.test(lower)) return "South Canterbury";
  if (region === "Wellington" && /\b(?:masterton|carterton|greytown|featherston|martinborough|wairarapa)\b/.test(lower)) return "Wairarapa";
  return region;
}

function extractCity(address, fallback) {
  const parts = cleanText(address).split(",").map((s) => s.trim().replace(/\b\d{4}\b/g, "").trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const p = parts[i];
    if (!p || /^(?:new zealand|auckland|bay of plenty|canterbury|gisborne|hawke'?s? bay|manawatu-whanganui|marlborough|nelson|northland|otago|southland|taranaki|tasman|waikato|wellington|west coast)$/i.test(p)) continue;
    if (/^(?:po box|private bag|postal address|level|suite|unit|rd\s*\d)/i.test(p)) continue;
    if (/\b(?:road|street|avenue|drive|terrace|highway|lane|crescent|place|way|quay)\b/i.test(p)) continue;
    return p.replace(/\s+City$/i, "").trim();
  }
  return fallback;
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
      await new Promise((res) => setTimeout(res, 1500));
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
  const existingDomains = new Set(existing.map((p) => urlDomain(p.website)).filter((d) => d && !sharedGovDomains.test(d)));
  const existingPhones = new Set(existing.map((p) => phoneDigits(p.phone)).filter((d) => d.length >= 7));

  const wlIds = new Set(wlItems.flatMap((i) => [i.id, i.providerCandidate?.id]).filter(Boolean));
  const wlNames = new Set(wlItems.map((i) => normName(i.name)).filter(Boolean));
  const wlDomains = new Set(wlItems.map((i) => urlDomain(i.url || i.providerCandidate?.website)).filter(Boolean));

  // Scan public search index (no CAPTCHA).
  const discovered = new Map();
  for (const cat of fsdCategories) {
    for (const reg of fsdRegions) {
      for (let page = 1; page <= 12; page += 1) {
        const url = `${FSD_BASE}searchresultspublic.htm?cat1=${cat.id}&searchRegion=${reg.id}&pageNumber=${page}&pageSize=50`;
        const html = await fetchText(url);
        if (!html || /recaptcha|i am not a robot/i.test(html)) break;
        const ids = [...new Set([...html.matchAll(/viewprovider\.htm\?id=(\d+)/gi)].map((m) => m[1]))];
        if (!ids.length) break;
        let newOnPage = 0;
        for (const id of ids) {
          if (!discovered.has(id)) {
            discovered.set(id, { cats: new Set([cat.id]), appRegion: reg.appRegion, fallbackCity: reg.fallbackCity });
            newOnPage += 1;
          } else {
            discovered.get(id).cats.add(cat.id);
          }
        }
        const hasNext = new RegExp(`pageNumber=${page + 1}(?:&|")`, "i").test(html);
        if (!hasNext || (page > 1 && newOnPage === 0)) break;
        await new Promise((r) => setTimeout(r, 120));
      }
    }
    console.log(`FSD index scanned cat=${cat.label} (${cat.id}): total unique IDs so far = ${discovered.size}`);
  }

  const entries = [...discovered.entries()];
  const toProcess = maxProviders > 0 ? entries.slice(0, maxProviders) : entries;
  console.log(`FSD total unique IDs: ${entries.length}. Processing ${toProcess.length}...`);

  const today = new Date().toISOString();
  const verifiedMonth = today.slice(0, 7);
  const checkedDate = today.slice(0, 10);

  const staged = [];
  const seenNames = new Set();
  const seenDomains = new Set();
  let fetched = 0;
  let skippedDup = 0;
  let skippedIrrelevant = 0;
  let skippedWatchlist = 0;
  let skippedNoContact = 0;

  const queue = [...toProcess];
  const workers = Array.from({ length: 6 }, async () => {
    while (queue.length > 0) {
      const [fsdId, meta] = queue.shift();
      const url = `${FSD_BASE}viewprovider.htm?id=${fsdId}`;
      const html = await fetchText(url);
      fetched += 1;
      if (fetched % 200 === 0) console.log(`FSD fetched ${fetched}/${toProcess.length} (staged ${staged.length})...`);
      if (!html) continue;

      const sectionHtml = extractMainSection(html);
      const sectionPlain = cleanText(sectionHtml);

      const titleMatch = sectionHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const rawName = cleanText((titleMatch?.[1] || "").replace(/\|\s*Family Services Directory.*$/i, ""));
      if (!rawName || /^search results|^family services directory/i.test(rawName)) continue;

      if (!isMentalHealthRelevant(rawName, sectionPlain, meta.cats)) {
        skippedIrrelevant += 1;
        continue;
      }

      const nameKey = normName(rawName);
      if (wlNames.has(nameKey)) {
        skippedWatchlist += 1;
        continue;
      }
      if (existingNames.has(nameKey) || seenNames.has(nameKey)) {
        skippedDup += 1;
        continue;
      }

      // Extract physical street address only (exclude PO Box / Postal address)
      const addrMatch = sectionPlain.match(/(?<!Postal\s)Address:\s*([^]+?)(?:Postal address:|Website:|Phone:|Email:|Fax:|Last updated|FSD\d|$)/i);
      const rawAddr = addrMatch ? cleanText(addrMatch[1]).replace(/,$/, "").trim() : "";
      const address = /^(?:po box|private bag|postal address)\b/i.test(rawAddr) ? "" : rawAddr;

      const phone = extractCleanPhone(sectionHtml, sectionPlain);
      const emails = [...new Set([...sectionHtml.matchAll(/mailto:([^"'\s?]+)/gi)].map((m) => cleanText(m[1])).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !/familyservices\.govt\.nz/i.test(e)))];
      const email = emails[0] || "";
      const webMatch = sectionHtml.match(/Website:<\/[^>]+>[\s\S]{0,200}?href="(https?:\/\/[^"]+)"/i)
        || sectionHtml.match(/Website:\s*<[^>]*href="(https?:\/\/[^"]+)"/i)
        || sectionHtml.match(/href="(https?:\/\/[^"]+)"[^>]*>[\s\S]{0,60}external link/i);
      const website = webMatch && !/familyservices\.govt\.nz/i.test(webMatch[1]) ? cleanText(webMatch[1]) : url;

      if (website && /\.ac\.nz(?:\/|$)/i.test(website)) {
        skippedIrrelevant += 1;
        continue;
      }
      const dom = urlDomain(website);
      if (dom && wlDomains.has(dom)) {
        skippedWatchlist += 1;
        continue;
      }
      if (!phone && !email && (!website || website === url)) {
        skippedNoContact += 1;
        continue;
      }
      const pDig = phoneDigits(phone);
      if (dom && !sharedGovDomains.test(dom) && existingDomains.has(dom)) {
        skippedDup += 1;
        continue;
      }
      if (pDig && pDig.length >= 8 && existingPhones.has(pDig)) {
        skippedDup += 1;
        continue;
      }
      if (dom && !sharedGovDomains.test(dom) && seenDomains.has(dom)) {
        skippedDup += 1;
        continue;
      }

      const region = inferSubregion(meta.appRegion, `${rawName} ${address} ${sectionPlain.slice(0, 400)}`);
      const city = extractCity(address || rawAddr, meta.fallbackCity);
      const availMatch = sectionPlain.match(/Availability:\s*([^]+?)(?:Geographic coverage|Services and programmes|Contact details|$)/i);
      const hours = availMatch ? cleanText(availMatch[1]).slice(0, 180) : "Contact the service to confirm hours and current availability.";
      const costText = /\bfree\b|\bno cost\b|\bno charge\b|\bpublicly funded\b/i.test(sectionPlain)
        ? "Listing mentions free or funded support. Contact the service to confirm eligibility and any fees."
        : "Contact the service to confirm eligibility, funding, and any fees.";

      const type = classifyFsdType(rawName, sectionPlain, meta.cats);
      const id = `fsd-${fsdId}-${slugify(rawName).slice(0, 48)}`;
      if (existingIds.has(id) || wlIds.has(id)) {
        skippedDup += 1;
        continue;
      }

      // Build tags strictly from the provider's OWN section (never nav/footer!)
      const tags = new Set([type, "direct-contact", "fit"]);
      if (meta.cats.has("1") || type === "addiction") tags.add("addiction");
      if (meta.cats.has("966") || /\b(?:family violence|domestic violence|sexual harm|sexual abuse|women'?s refuge|trauma|ptsd)\b/i.test(sectionPlain)) tags.add("trauma");
      if (meta.cats.has("5510") || type === "youth") tags.add("youth");
      if (/\b(?:anxiety|panic)\b/i.test(sectionPlain)) tags.add("anxiety");
      if (/\b(?:depression|low mood)\b/i.test(sectionPlain)) tags.add("depression");
      if (/\b(?:grief|bereavement)\b/i.test(sectionPlain)) tags.add("grief");
      if (/\bfree\b|\bno cost\b|\bno charge\b/i.test(sectionPlain)) tags.add("cost");

      // Strict audit-support-preferences compliance: add opt-in tag when name/website matches!
      const hiConfText = `${rawName} ${website}`;
      for (const [prefTag, pat] of Object.entries(supportPreferencePatterns)) {
        if (pat.test(hiConfText)) tags.add(prefTag);
      }

      const ageGroups = [];
      if (/\b(?:child|children|tamariki)\b/i.test(sectionPlain)) ageGroups.push("Children");
      if (/\b(?:youth|adolescent|teen|rangatahi|taiohi|12\s*-\s*24|13\s*-\s*24|0\s*-\s*19)\b/i.test(sectionPlain)) ageGroups.push("Adolescents");
      if (/\b(?:older adult|older people|elderly|senior|kaum[aā]tua)\b/i.test(sectionPlain)) ageGroups.push("Older adults");
      if (type !== "youth" || /\badult/i.test(sectionPlain) || !ageGroups.length) ageGroups.push("Adults");

      const updatedMatch = sectionPlain.match(/Last updated\s+(\d{2})\/(\d{2})\/(\d{4})/i);
      const sourceUpdated = updatedMatch ? `${updatedMatch[3]}-${updatedMatch[2]}-${updatedMatch[1]}` : "";

      const catLabels = [...meta.cats].map((c) => fsdCategories.find((x) => x.id === c)?.label).filter(Boolean);
      const fit = cleanText(`Listed in the NZ Ministry of Social Development Family Services Directory under ${catLabels.join(", ")} in ${city} (${region}). Confirm current services, referral needs, and availability directly.`);

      const record = withAvailabilityDefaults({
        id,
        name: rawName,
        type,
        region,
        city,
        address,
        phone,
        text: "",
        email,
        website,
        hours,
        cost: costText,
        tags: [...tags],
        needScope: [],
        ageGroups: [...new Set(ageGroups)],
        onlineAvailable: false,
        phoneSupport: Boolean(phone),
        inPerson: Boolean(address),
        ...(type === "psychiatrist" ? {
          requiresReferral: true,
          referralType: "unknown",
          referralSourceUrl: url,
          referralSourceExcerpt: "Family Services Directory listing; confirm whether a GP referral is required before booking.",
          referralConfidence: "low",
          referralLastChecked: verifiedMonth,
          referralNeedsManualReview: true,
        } : {}),
        fit,
        firstStep: phone
          ? `Call ${phone} or check the Family Services Directory listing to confirm eligibility, referral pathway, and availability.`
          : "Open the listing link or website to check current contact details, eligibility, and referral steps.",
        source: url,
        sourceUpdated,
        verified: verifiedMonth,
        lastVerified: verifiedMonth,
        confidence: "medium",
        sourceQuality: "government directory",
        needsManualVerification: true,
        importSource: "familyservices",
      }, { checkedAt: checkedDate });

      seenNames.add(nameKey);
      if (dom && !sharedGovDomains.test(dom)) seenDomains.add(dom);
      staged.push(record);
    }
  });

  await Promise.all(workers);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(staged, null, 2)}\n`);

  const byType = {};
  const byRegion = {};
  for (const r of staged) {
    byType[r.type] = (byType[r.type] || 0) + 1;
    byRegion[r.region] = (byRegion[r.region] || 0) + 1;
  }
  console.log(JSON.stringify({
    discoveredTotal: entries.length,
    processed: toProcess.length,
    stagedCount: staged.length,
    skippedDup,
    skippedIrrelevant,
    skippedWatchlist,
    skippedNoContact,
    byType,
    byRegion,
    outPath,
  }, null, 2));
}

await main();

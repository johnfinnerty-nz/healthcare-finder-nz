import fs from "node:fs";
import { geocodeProviderRecords } from "./lib/provider-geocoder.mjs";
import { withAvailabilityDefaults } from "./lib/provider-availability.mjs";
import { withPsychiatristScopeMetadata } from "./lib/provider-scope.mjs";
import { confidenceByField, evidenceItem, sourceEvidenceShape } from "./lib/provider-evidence-scorer.mjs";

const args = process.argv.slice(2);
const noGeocode = args.includes("--no-geocode");
const positional = args.filter((arg) => !arg.startsWith("--"));
const [providersPath = "providers.json"] = positional;
const endpoint = "https://www.yourhealthinmind.org/RANZCPWebServices/PsychProfileService.asmx/SearchProfiles";
const sourceBase = "https://www.yourhealthinmind.org";

const regionMap = new Map([
  ["northland", "Northland"],
  ["whangarei", "Northland"],
  ["whangārei", "Northland"],
  ["auckland", "Auckland"],
  ["hamilton", "Waikato"],
  ["waikato", "Waikato"],
  ["tauranga", "Bay of Plenty"],
  ["bay of plenty", "Bay of Plenty"],
  ["rotorua", "Rotorua and Taupo"],
  ["taupo", "Rotorua and Taupo"],
  ["gisborne", "Tairawhiti"],
  ["tairawhiti", "Tairawhiti"],
  ["hawke", "Hawke's Bay"],
  ["napier", "Hawke's Bay"],
  ["hastings", "Hawke's Bay"],
  ["taranaki", "Taranaki"],
  ["new plymouth", "Taranaki"],
  ["hawera", "Taranaki"],
  ["hāwera", "Taranaki"],
  ["whanganui", "Manawatu-Whanganui"],
  ["palmerston north", "Manawatu-Whanganui"],
  ["wairarapa", "Wairarapa"],
  ["masterton", "Wairarapa"],
  ["wellington", "Wellington"],
  ["kumutoto", "Wellington"],
  ["6023", "Wellington"],
  ["hutt", "Wellington"],
  ["kapiti", "Wellington"],
  ["nelson", "Nelson Marlborough Tasman"],
  ["marlborough", "Nelson Marlborough Tasman"],
  ["blenheim", "Nelson Marlborough Tasman"],
  ["tasman", "Nelson Marlborough Tasman"],
  ["west coast", "West Coast"],
  ["greymouth", "West Coast"],
  ["hokitika", "West Coast"],
  ["westport", "West Coast"],
  ["christchurch", "Canterbury"],
  ["canterbury", "Canterbury"],
  ["timaru", "South Canterbury"],
  ["dunedin", "Otago"],
  ["otago", "Otago"],
  ["invercargill", "Southland"],
  ["southland", "Southland"]
]);

const needTags = [
  ["depression", /depression|mood/i],
  ["anxiety", /anxiety|panic|obsessive-compulsive|ocd/i],
  ["trauma", /trauma|post-traumatic|sexual assault|abuse|emdr/i],
  ["addiction", /addiction|gambling|alcohol|drug/i],
  ["work", /work stress|workplace|employment|burnout|return to work|vocational|occupational|study|money|housing/i]
];

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function regionFromAddress(address) {
  const text = [
    address?.locationName,
    address?.streetAddress1,
    address?.streetAddress2,
    address?.suburb,
    address?.townCity,
    address?.state
  ].filter(Boolean).join(" ").toLowerCase();

  for (const [key, region] of regionMap) {
    if (text.includes(key)) return region;
  }

  return "National";
}

function addressText(address) {
  return [
    address.streetAddress1,
    address.streetAddress2,
    address.streetAddress3,
    address.suburb,
    address.state,
    address.postCode
  ].filter(Boolean).join(", ");
}

function websiteUrl(value) {
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function cleanHtml(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function descriptions(values = []) {
  return values.map((item) => cleanHtml(item.description)).filter(Boolean);
}

function isUnavailable(profile) {
  return /not taking new patients/i.test(profile.appointmentWaitTIme || "");
}

function tagsFor(profile, address) {
  const text = [
    profile.summary,
    profile.displayCredentials,
    profile.accreditedTier1Faculty,
    ...descriptions(profile.psychExpertises),
    ...descriptions(profile.psychServices),
    ...descriptions(profile.psychExperiencesWith),
    ...descriptions(profile.psychLanguages)
  ].join(" ");

  const tags = new Set(["psychiatrist", "medical-specialist", "fit"]);
  if (profile.offersOnlineServices) tags.add("telehealth");
  const highConfCulturalText = [
    profile.name,
    address.website
  ].join(" ");
  if (/\b(whanau|whānau|marae|iwi|maori|māori|kaupapa|ngāti|ngati|rongoa|rongoā)\b/i.test(highConfCulturalText)) tags.add("maori");
  if (/\b(pasifika|pacific|pasefika|tongan|samoan|cook islands|vaka|fono|langimālie|langimalie|etu pasifika|etū pasifika)\b/i.test(highConfCulturalText)) tags.add("pasifika");
  if (/\b(asian|chinese|korean|indian|mandarin|cantonese|hong kong|vietnamese|japanese|filipino|thai|hindi|punjabi|gujarati|urdu|tamil|telugu)\b/i.test(highConfCulturalText)) tags.add("asian");
  if (/\b(rainbow|lgbt|lgbtq|lgbtqia|takatapui|takatāpui|sexuality|gender diverse|transgender|gay|lesbian|bisexual|intersex)\b/i.test(highConfCulturalText)) tags.add("rainbow");
  if (/ACC/i.test(text)) tags.add("cost");
  for (const [tag, pattern] of needTags) {
    if (pattern.test(text)) tags.add(tag);
  }
  if (address.email || address.phone) tags.add("direct-contact");
  return [...tags];
}

function firstContactAddress(profile) {
  return (profile.psychAddresses || []).find((address) =>
    address?.country === "NZ" && (address.phone || address.email || address.website)
  ) || (profile.psychAddresses || []).find((address) => address?.country === "NZ") || {};
}

async function fetchPage(page) {
  const query = {
    country: "NZ",
    psychSurname: null,
    locationText: null,
    locationName: null,
    state: null,
    seed: 12345,
    latitude: null,
    longitude: null,
    useCurrentLocation: false,
    onlineConsultations: false,
    radius: 10,
    expertiseIn: [],
    servicesOffered: [],
    experienceWith: [],
    treatsAges: [],
    languages: [],
    selectedResultId: null,
    page,
    searchLoading: false,
    validationErrors: {}
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ searchQuery: JSON.stringify(query) })
  });

  if (!response.ok) {
    throw new Error(`RANZCP search failed: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  return JSON.parse(payload.d);
}

function toRecord(profile) {
  const address = firstContactAddress(profile);
  const expertise = descriptions(profile.psychExpertises);
  const services = descriptions(profile.psychServices);
  const ages = descriptions(profile.psychAgeGroupsTreated);
  const patientGroups = descriptions(profile.psychExperiencesWith);
  const languages = descriptions(profile.psychLanguages);
  const region = regionFromAddress(address);
  const profileUrl = `${sourceBase}${profile.profileUrl}`;
  const wait = profile.appointmentWaitTIme ? ` Appointment wait: ${profile.appointmentWaitTIme}.` : "";
  const focus = expertise.length ? ` Special interests include ${expertise.slice(0, 8).join(", ")}.` : "";
  const serviceText = services.length ? ` Services include ${services.slice(0, 6).join(", ")}.` : "";
  const ageText = ages.length ? ` Works with ${ages.join(", ")}.` : "";
  const patientGroupText = patientGroups.length ? ` Patient groups listed include ${patientGroups.slice(0, 8).join(", ")}.` : "";
  const verifiedMonth = new Date().toISOString().slice(0, 7);
  const capturedAt = `${verifiedMonth}-01T00:00:00.000Z`;
  const evidence = [];
  const addEvidence = (field, value, excerpt, confidence = "medium") => {
    if (!value) return;
    evidence.push(evidenceItem({
      field,
      value,
      sourceUrl: profileUrl,
      sourceType: "official_register",
      excerpt,
      capturedAt,
      confidence,
      extractor: "import-ranzcp-psychiatrists",
      needsManualReview: field !== "referralType"
    }));
  };
  addEvidence("name", profile.name, `RANZCP profile name: ${profile.name}`, "high");
  addEvidence("address", addressText(address), `RANZCP profile address: ${addressText(address)}`);
  addEvidence("phone", address.phone, `RANZCP profile phone: ${address.phone}`);
  addEvidence("email", address.email, `RANZCP profile email: ${address.email}`);
  addEvidence("website", profileUrl, "Your Health in Mind public psychiatrist profile.", "high");
  addEvidence("type", "psychiatrist", "Your Health in Mind is a public RANZCP psychiatrist directory.", "high");
  addEvidence("referralType", "gp", "Your Health in Mind profile says people must first see their GP for a referral.", "high");
  for (const item of expertise) addEvidence("advertisedSpecialties", item, `Special interests include ${item}.`);
  for (const item of services) addEvidence("services", item, `Services include ${item}.`);
  for (const item of ages) addEvidence("ageGroups", item, `Works with ${item}.`);
  for (const item of patientGroups) addEvidence("patientGroups", item, `Patient groups listed include ${item}.`);

  return withPsychiatristScopeMetadata(withAvailabilityDefaults({
    id: `ranzcp-${slugify(profile.ranzcP_ID || profile.id || profile.name)}`,
    name: profile.name,
    type: "psychiatrist",
    region,
    city: address.suburb || address.state || "",
    address: addressText(address),
    phone: address.phone || "",
    text: "",
    email: address.email || "",
    website: profileUrl,
    lat: address.latitude ?? "",
    lon: address.longitude ?? "",
    ...(Number.isFinite(Number(address.latitude)) && Number.isFinite(Number(address.longitude)) && address.latitude !== null && address.longitude !== null && address.latitude !== undefined && address.longitude !== undefined ? {
      coordinateSource: `RANZCP Your Health in Mind profile ${verifiedMonth}`,
      coordinatePrecision: "professional directory listing",
      coordinateConfidence: "medium",
      geocodeNeedsManualReview: true
    } : {}),
    hours: wait.trim() || "Ask provider about current availability",
    cost: "Private specialist fees usually apply. Ask about referral needs, insurance, ACC, or any funded options.",
    tags: tagsFor(profile, address),
    needScope: [],
    specialties: expertise,
    services,
    ageGroups: ages,
    patientGroups,
    languages,
    appointmentWait: profile.appointmentWaitTIme || "",
    fit: `RANZCP Your Health in Mind psychiatrist listing.${focus}${serviceText}${patientGroupText}${ageText}`.trim(),
    firstStep: "Book with your GP and ask for a psychiatry referral. Bring this psychiatrist's details, symptoms, medication history, previous diagnoses, and any safety concerns.",
    source: profileUrl,
    verified: verifiedMonth,
    lastVerified: verifiedMonth,
    confidence: "medium",
    sourceQuality: "professional register or directory",
    needsManualVerification: true,
    requiresReferral: true,
    referralType: "gp",
    referralSourceUrl: profileUrl,
    referralSourceExcerpt: "Your Health in Mind profile says people must first see their GP for a referral.",
    referralConfidence: "high",
    referralLastChecked: verifiedMonth,
    referralNeedsManualReview: false,
    sourceUpdated: profile.lastUpdatedDate ? profile.lastUpdatedDate.slice(0, 10) : "",
    sourceEvidence: sourceEvidenceShape(evidence),
    confidenceByField: confidenceByField(evidence)
  }, { checkedAt: verifiedMonth }));
}

const existing = JSON.parse(fs.readFileSync(providersPath, "utf8"));
const providersById = new Map(existing.map((provider) => [provider.id, provider]));
const firstPage = await fetchPage(1);
const pageSize = firstPage.results.length || 10;
const totalPages = Math.ceil(firstPage.resultTotal / pageSize);
const profiles = [...firstPage.results];

for (let page = 2; page <= totalPages; page += 1) {
  const result = await fetchPage(page);
  profiles.push(...result.results);
}

const unavailable = profiles.filter(isUnavailable);
const imported = profiles
  .filter((profile) => !isUnavailable(profile))
  .map(toRecord)
  .filter((record) => record.name && (record.phone || record.email || record.website));

const changedIds = new Set();
let added = 0;
let updated = 0;

function mergeProvider(previous, incoming) {
  if (!previous) return incoming;
  const merged = { ...previous };
  for (const [key, value] of Object.entries(incoming)) {
    const emptyArray = Array.isArray(value) && value.length === 0 && key !== "needScope";
    if (value === "" || value === undefined || value === null || emptyArray) continue;
    merged[key] = value;
  }
  return merged;
}

for (const provider of imported) {
  if (providersById.has(provider.id)) updated += 1;
  else added += 1;
  providersById.set(provider.id, mergeProvider(providersById.get(provider.id), provider));
  changedIds.add(provider.id);
}

const output = [...providersById.values()].sort((a, b) =>
  a.region.localeCompare(b.region) || a.name.localeCompare(b.name)
);

const geocodeSummary = noGeocode
  ? null
  : await geocodeProviderRecords(output, {
      providerIds: changedIds,
      failSoft: true
    });

fs.writeFileSync(providersPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Imported RANZCP psychiatrist records into ${providersPath}. Added ${added}; updated ${updated}. Skipped unavailable: ${unavailable.length}.`);
if (geocodeSummary) {
  for (const line of geocodeSummary.logs) console.log(line);
  console.log(`Geocoding for this import: checked ${geocodeSummary.checked}; updated ${geocodeSummary.updated}; no match ${geocodeSummary.noMatch}; failed ${geocodeSummary.failed}; skipped ${geocodeSummary.skipped}.`);
}

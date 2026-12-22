import fs from "node:fs";
import {
  availabilityEvidenceText,
  availabilityStatuses,
  detectAvailabilityFromText,
  isCrisisProvider,
  isDirectoryLike,
  restrictiveStatuses
} from "./lib/provider-availability.mjs";
import {
  isPsychiatryRecord,
  normaliseReferralConfidence,
  normaliseReferralType,
  referralEvidenceText
} from "./lib/provider-referrals.mjs";
import {
  allowedPsychiatristBaselineScope,
  baselinePsychiatristScopeNote,
  baselinePsychiatristScopeSource
} from "./lib/provider-scope.mjs";
import { isNewZealandCoordinate } from "./lib/provider-geocoder.mjs";

const rawArgs = process.argv.slice(2);
let providersPath = "providers.json";
let strictFreshness = false;
let asOfMonth = "";

for (let index = 0; index < rawArgs.length; index += 1) {
  const arg = rawArgs[index];
  if (arg === "--strict-freshness") {
    strictFreshness = true;
  } else if (arg === "--as-of") {
    asOfMonth = rawArgs[++index] || "";
  } else if (arg.startsWith("--as-of=")) {
    asOfMonth = arg.slice("--as-of=".length);
  } else if (arg.startsWith("--")) {
    throw new Error(`Unknown option: ${arg}`);
  } else {
    providersPath = arg;
  }
}

if (asOfMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(asOfMonth)) {
  throw new Error(`Invalid --as-of value "${asOfMonth}". Expected YYYY-MM.`);
}

const providers = JSON.parse(fs.readFileSync(providersPath, "utf8"));

const allowedTypes = new Set([
  "gp",
  "counsellor",
  "psychologist",
  "psychiatrist",
  "helpline",
  "mens-centre",
  "womens-centre",
  "youth",
  "addiction",
  "directory",
  "public-service"
]);

const allowedRegions = new Set([
  "Northland",
  "Auckland",
  "Waikato",
  "Bay of Plenty",
  "Rotorua and Taupo",
  "Tairawhiti",
  "Hawke's Bay",
  "Taranaki",
  "Manawatu-Whanganui",
  "Wairarapa",
  "Wellington",
  "Nelson Marlborough Tasman",
  "Canterbury",
  "South Canterbury",
  "West Coast",
  "Otago",
  "Southland",
  "National"
]);

const requiredFields = [
  "id",
  "name",
  "type",
  "region",
  "city",
  "cost",
  "tags",
  "fit",
  "firstStep",
  "source",
  "verified",
  "lastVerified",
  "confidence",
  "sourceQuality",
  "availabilityStatus",
  "availabilityCheckedAt",
  "availabilitySource"
];

const allowedConfidence = new Set(["high", "medium", "low"]);
const allowedNeedScope = new Set(["depression", "anxiety", "trauma", "addiction", "work"]);
const broadNeedTags = new Set(["depression", "anxiety", "work", "stress", "relationships", "grief", "addiction"]);
const coreMentalHealthTags = new Set(["depression", "anxiety", "trauma", "addiction", "relationships", "grief"]);
const psychiatristBaselineCore = [
  "depression/mood disorders",
  "anxiety disorders",
  "bipolar disorder",
  "psychosis/schizophrenia",
  "trauma/PTSD",
  "medication review/diagnosis/risk assessment"
];

const unavailablePattern = /\b(not taking new (clients|patients)|not accepting (new )?(clients|patients|referrals)|books are closed|closed to new (clients|patients)|unable to accept new (clients|patients|referrals))\b/i;
const regionCoordCentres = {
  Northland: [[-35.7251, 174.3237], [-35.1125, 173.2628]],
  Auckland: [[-36.8485, 174.7633], [-36.4008, 174.6655]],
  Waikato: [[-37.787, 175.2793], [-36.8331, 175.6997], [-38.8833, 175.2617]],
  "Bay of Plenty": [[-37.6878, 176.1651], [-37.9576, 176.9854]],
  "Rotorua and Taupo": [[-38.1368, 176.2497], [-38.6857, 176.0702]],
  Tairawhiti: [[-38.6623, 178.0176], [-37.8903, 178.3106]],
  "Hawke's Bay": [[-39.4928, 176.912], [-39.0333, 177.3667]],
  Taranaki: [[-39.0579, 174.0742], [-39.5917, 174.2833]],
  "Manawatu-Whanganui": [[-40.3523, 175.6082], [-39.9301, 175.0479]],
  Wairarapa: [[-40.9497, 175.6575]],
  Wellington: [[-41.2865, 174.7762], [-40.9167, 175.0]],
  "Nelson Marlborough Tasman": [[-41.2706, 173.284], [-41.5134, 173.9612]],
  Canterbury: [[-43.5321, 172.6362], [-42.4004, 173.6815], [-43.9033, 171.7492]],
  "South Canterbury": [[-44.3967, 171.2536]],
  "West Coast": [[-42.4504, 171.2108], [-41.7526, 171.6037], [-43.8806, 169.0439]],
  Otago: [[-45.8788, 170.5028], [-45.0312, 168.6626], [-44.7032, 169.1321]],
  Southland: [[-46.4132, 168.3538], [-45.4144, 167.7181]]
};
const privateTypesForCrisisPhoneCheck = new Set(["counsellor", "psychologist", "psychiatrist", "gp"]);
const errors = [];
const warnings = [];
const ids = new Map();

function normalisePrimaryPhone(phone) {
  const first = String(phone || "").split(/\b(?:or|ext|extension|option|x)\b|[,/;]/i)[0];
  return first.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
}

function coordDistanceKm(aLat, aLon, bLat, bLon) {
  const R = 6371;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLon = (bLon - aLon) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2
    + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

const crisisPhones = new Map();
if (Array.isArray(providers)) {
  for (const p of providers) {
    if (p && Array.isArray(p.tags) && p.tags.includes("crisis")) {
      const np = normalisePrimaryPhone(p.phone);
      if (np.length >= 6) crisisPhones.set(np, p.id || p.name || "crisis-service");
    }
  }
}

function hasValue(value) {
  return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== "";
}

function hasUsableContact(provider) {
  return Boolean(provider.phone || provider.text || provider.email || provider.website);
}

function isUrl(value) {
  return /^https?:\/\//i.test(String(value || ""));
}

function urlPath(value) {
  try {
    return new URL(value).pathname.toLowerCase();
  } catch {
    return "";
  }
}

function referenceMonthTotal() {
  if (asOfMonth) {
    const [year, month] = asOfMonth.split("-").map(Number);
    return year * 12 + month;
  }
  const now = new Date();
  const localTotal = now.getFullYear() * 12 + (now.getMonth() + 1);
  const utcTotal = now.getUTCFullYear() * 12 + (now.getUTCMonth() + 1);
  return Math.max(localTotal, utcTotal);
}

const currentMonthTotal = referenceMonthTotal();

function isValidYearMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value || "");
}

function monthAge(value) {
  if (!isValidYearMonth(value)) return Infinity;
  const [year, month] = value.split("-").map(Number);
  return currentMonthTotal - (year * 12 + month);
}

function checkVerifiedMonth(provider, fieldName) {
  const value = provider[fieldName];
  if (!isValidYearMonth(value)) {
    recordIssue(errors, provider, `${fieldName} must be formatted YYYY-MM (${value || "missing"})`);
    return;
  }
  const age = monthAge(value);
  if (age < 0) {
    recordIssue(errors, provider, `${fieldName} month cannot be in the future (${value})`);
  } else if (age > 6) {
    recordIssue(strictFreshness ? errors : warnings, provider, `${fieldName} month is older than 6 months (${value})`);
  }
}

function isMonthOrDate(value) {
  return /^\d{4}-\d{2}(-\d{2})?$/.test(value || "");
}

function recordIssue(bucket, provider, message) {
  bucket.push(`${provider.id || "(missing id)"}: ${message}`);
}

if (!Array.isArray(providers)) {
  errors.push("providers.json must contain an array");
} else {
  for (const provider of providers) {
    for (const field of requiredFields) {
      if (!hasValue(provider[field])) recordIssue(errors, provider, `missing required field "${field}"`);
    }

    if (provider.id) {
      if (ids.has(provider.id)) recordIssue(errors, provider, `duplicate id; first seen at ${ids.get(provider.id)}`);
      ids.set(provider.id, provider.name || "(unnamed)");
    }

    if (!allowedTypes.has(provider.type)) recordIssue(errors, provider, `invalid type "${provider.type}"`);
    if (!allowedRegions.has(provider.region)) recordIssue(errors, provider, `invalid region "${provider.region}"`);
    if (!Array.isArray(provider.tags)) recordIssue(errors, provider, "tags must be an array");
    if (!Object.hasOwn(provider, "needScope")) {
      recordIssue(errors, provider, 'missing required field "needScope"');
    } else {
      if (!Array.isArray(provider.needScope)) {
        recordIssue(errors, provider, "needScope must be an array");
      } else {
        for (const need of provider.needScope) {
          if (!allowedNeedScope.has(need)) recordIssue(errors, provider, `invalid needScope "${need}"`);
        }
      }
    }
    if (provider.source && !isUrl(provider.source)) recordIssue(errors, provider, "source must be an http(s) URL");
    if (provider.website && !isUrl(provider.website)) recordIssue(errors, provider, "website must be an http(s) URL");
    if (provider.bookingUrl && !isUrl(provider.bookingUrl)) recordIssue(errors, provider, "bookingUrl must be an http(s) URL");
    if (provider.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(provider.email)) recordIssue(errors, provider, `invalid email "${provider.email}"`);
    checkVerifiedMonth(provider, "verified");
    checkVerifiedMonth(provider, "lastVerified");
    if (provider.confidence && !allowedConfidence.has(provider.confidence)) recordIssue(errors, provider, `invalid confidence "${provider.confidence}"`);
    if (typeof provider.needsManualVerification !== "boolean") recordIssue(errors, provider, "needsManualVerification must be true or false");
    if (Object.hasOwn(provider, "advertisedSpecialties") && !Array.isArray(provider.advertisedSpecialties)) recordIssue(errors, provider, "advertisedSpecialties must be an array when present");
    if (Object.hasOwn(provider, "advertisedSpecialtyEvidence") && !Array.isArray(provider.advertisedSpecialtyEvidence)) recordIssue(errors, provider, "advertisedSpecialtyEvidence must be an array when present");
    if (provider.type !== "psychiatrist" && Array.isArray(provider.baselineScope) && provider.baselineScope.length) {
      recordIssue(errors, provider, "baselineScope is only allowed for named psychiatrist records");
    }
    if (!availabilityStatuses.has(provider.availabilityStatus)) recordIssue(errors, provider, `invalid availabilityStatus "${provider.availabilityStatus}"`);
    if (!isMonthOrDate(provider.availabilityCheckedAt)) recordIssue(errors, provider, "availabilityCheckedAt must be YYYY-MM or YYYY-MM-DD");
    if (provider.availabilitySource && !isUrl(provider.availabilitySource)) recordIssue(errors, provider, "availabilitySource must be an http(s) URL");
    if (typeof provider.availabilityNeedsManualReview !== "boolean") recordIssue(errors, provider, "availabilityNeedsManualReview must be true or false");

    if (isPsychiatryRecord(provider)) {
      if (typeof provider.requiresReferral !== "boolean") recordIssue(errors, provider, "psychiatry records need requiresReferral true or false");
      if (!normaliseReferralType(provider.referralType)) recordIssue(errors, provider, "psychiatry records need referralType gp, self, specialist, or unknown");
      if (!hasValue(provider.referralSourceUrl) || !isUrl(provider.referralSourceUrl)) recordIssue(errors, provider, "psychiatry records need referralSourceUrl");
      if (!hasValue(provider.referralSourceExcerpt)) recordIssue(errors, provider, "psychiatry records need referralSourceExcerpt");
      if (!normaliseReferralConfidence(provider.referralConfidence)) recordIssue(errors, provider, "psychiatry records need referralConfidence high, medium, or low");
      if (!isMonthOrDate(provider.referralLastChecked)) recordIssue(errors, provider, "psychiatry records need referralLastChecked YYYY-MM or YYYY-MM-DD");
      if (typeof provider.referralNeedsManualReview !== "boolean") recordIssue(errors, provider, "psychiatry records need referralNeedsManualReview true or false");
      if (provider.requiresReferral === true && !["gp", "specialist"].includes(provider.referralType)) recordIssue(errors, provider, "requiresReferral true must use referralType gp or specialist");
      if (provider.referralType === "self" && provider.requiresReferral === true) recordIssue(errors, provider, "self-referral records must not have requiresReferral true");
      const referralText = referralEvidenceText(provider);
      if (/\bmust\s+first\s+see\s+(?:your\s+)?gp\b|\bgp\s+referral\s+(?:is\s+)?(?:required|needed)\b/i.test(referralText) && provider.referralType === "self") {
        recordIssue(errors, provider, "referral evidence mentions GP referral but record is self-referral");
      }
    }

    if (provider.type === "psychiatrist") {
      if (!Array.isArray(provider.baselineScope) || !provider.baselineScope.length) {
        recordIssue(errors, provider, "psychiatrist records need baselineScope metadata");
      } else {
        for (const scope of provider.baselineScope) {
          if (!allowedPsychiatristBaselineScope.has(scope)) recordIssue(errors, provider, `invalid psychiatrist baselineScope "${scope}"`);
        }
        for (const coreScope of psychiatristBaselineCore) {
          if (!provider.baselineScope.includes(coreScope)) recordIssue(errors, provider, `psychiatrist baselineScope missing core item "${coreScope}"`);
        }
      }
      if (provider.baselineScopeSource !== baselinePsychiatristScopeSource) recordIssue(errors, provider, "psychiatrist baselineScopeSource must be the approved psychiatry scope source");
      if (provider.baselineScopeNote !== baselinePsychiatristScopeNote) recordIssue(errors, provider, "psychiatrist baselineScopeNote must use the standard non-specialty disclaimer");
      if (!Array.isArray(provider.advertisedSpecialties)) recordIssue(errors, provider, "psychiatrist records need advertisedSpecialties array");
      if (!Array.isArray(provider.advertisedSpecialtyEvidence)) {
        recordIssue(errors, provider, "psychiatrist records need advertisedSpecialtyEvidence array");
      } else if (provider.advertisedSpecialties?.length && !provider.advertisedSpecialtyEvidence.length) {
        recordIssue(errors, provider, "advertisedSpecialties require source evidence");
      }
      if (provider.advertisedSpecialtyEvidence?.some((item) => item && item.sourceUrl && !isUrl(item.sourceUrl))) {
        recordIssue(errors, provider, "advertisedSpecialtyEvidence sourceUrl must be an http(s) URL when present");
      }
      if (!hasValue(provider.specialtyTagsSource)) recordIssue(errors, provider, "psychiatrist records need specialtyTagsSource");
    }

    const detectedAvailability = detectAvailabilityFromText(availabilityEvidenceText(provider));
    if (provider.availabilityStatus === "accepting" && detectedAvailability.status !== "accepting" && !provider.availabilityEvidence) {
      recordIssue(errors, provider, "availabilityStatus accepting requires explicit accepting-new-clients evidence");
    }
    if (restrictiveStatuses.has(detectedAvailability.status) && !restrictiveStatuses.has(provider.availabilityStatus)) {
      recordIssue(errors, provider, `availability source fields look restrictive (${detectedAvailability.status}) but record is ${provider.availabilityStatus}`);
    }
    if (isDirectoryLike(provider) && provider.availabilityStatus === "accepting") {
      recordIssue(errors, provider, "directory records must not be marked as accepting direct provider availability");
    }
    if (isCrisisProvider(provider) && provider.availabilityStatus === "accepting") {
      recordIssue(errors, provider, "crisis providers must not be marked as routine accepting providers");
    }

    if (provider.type !== "directory" && !hasUsableContact(provider)) {
      recordIssue(errors, provider, "direct-service records need at least one public contact method");
    }

    if (provider.type === "directory" && !provider.website) {
      recordIssue(errors, provider, "directory records need a website");
    }

    if ((provider.type === "directory" || provider.tags?.includes("directory")) && provider.tags?.includes("direct-contact")) {
      recordIssue(errors, provider, "directory records must not be tagged direct-contact");
    }

    if (provider.tags?.includes("crisis") && !["public-service", "helpline", "directory"].includes(provider.type)) {
      recordIssue(errors, provider, "crisis-tagged records must be public-service, helpline, or directory");
    }

    if (provider.crisisOnly === true && !provider.tags?.includes("crisis")) {
      recordIssue(errors, provider, "crisisOnly records must include the crisis tag");
    }

    if (provider.crisisOnly === true && ["gp", "counsellor", "psychologist", "psychiatrist"].includes(provider.type)) {
      recordIssue(errors, provider, "crisisOnly records must not be routine provider types");
    }

    const availabilityText = [provider.name, provider.fit, provider.firstStep, provider.hours].join(" ");
    if (unavailablePattern.test(availabilityText)) {
      recordIssue(errors, provider, "appears unavailable to new clients; move to provider availability watchlist");
    }

    const scopeText = [
      provider.type,
      provider.fit,
      provider.firstStep,
      ...(provider.tags || []),
      ...(provider.specialties || [])
    ].join(" ");
    if (urlPath(provider.source).includes("/sexual-harm/")
      && /\b(neuropsychology|psychological services|mental injury)\b/i.test(scopeText)) {
      recordIssue(errors, provider, "sexual-harm source appears over-scoped; remove unsupported broad psychology/neuropsychology wording");
    }

    const sexualHarmOnly = provider.tags?.includes("sexual-harm")
      && !provider.tags.some((tag) => broadNeedTags.has(tag));
    if (sexualHarmOnly && !provider.needScope?.includes("trauma")) {
      recordIssue(errors, provider, "sexual-harm-only services must include needScope [\"trauma\"] so unrelated concerns do not rank them");
    }

    const rehabWorkOnly = provider.type === "psychologist"
      && provider.tags?.includes("rehabilitation")
      && ["acc", "concussion", "pain", "return-to-work", "vocational"].some((tag) => provider.tags?.includes(tag))
      && !provider.tags.some((tag) => coreMentalHealthTags.has(tag));
    if (rehabWorkOnly && !provider.needScope?.includes("work")) {
      recordIssue(errors, provider, "rehabilitation-only psychology services must include needScope [\"work\"] so they do not rank for unrelated low-mood or anxiety flows");
    }

    const hasLat = provider.lat !== undefined && provider.lat !== "";
    const hasLon = provider.lon !== undefined && provider.lon !== "";
    if (hasLat !== hasLon) recordIssue(errors, provider, "lat and lon must be supplied together");
    if (hasLat && hasLon) {
      const lat = Number(provider.lat);
      const lon = Number(provider.lon);
      if (!isNewZealandCoordinate(lat, lon)) {
        recordIssue(errors, provider, `coordinates look outside New Zealand (${provider.lat}, ${provider.lon})`);
      } else if (lon > 0 && regionCoordCentres[provider.region]) {
        const minKm = Math.min(...regionCoordCentres[provider.region].map(([cLat, cLon]) => coordDistanceKm(lat, lon, cLat, cLon)));
        if (minKm > 320) {
          recordIssue(errors, provider, `coordinates (${lat}, ${lon}) are ${Math.round(minKm)} km from declared region "${provider.region}"`);
        }
      }
    }

    if (privateTypesForCrisisPhoneCheck.has(provider.type) && !(provider.tags || []).includes("crisis")) {
      const np = normalisePrimaryPhone(provider.phone);
      if (np.length >= 6 && crisisPhones.has(np)) {
        recordIssue(errors, provider, `non-crisis provider phone (${provider.phone}) collides with crisis service ${crisisPhones.get(np)}`);
      }
    }
  }
}

for (const warning of warnings.slice(0, 30)) console.log(`WARN ${warning}`);
if (warnings.length > 30) console.log(`WARN ...and ${warnings.length - 30} more data-quality warnings`);
for (const error of errors) console.log(`ERROR ${error}`);

console.log(`Validated ${Array.isArray(providers) ? providers.length : 0} providers. Errors: ${errors.length}. Warnings: ${warnings.length}.`);
process.exitCode = errors.length ? 1 : 0;

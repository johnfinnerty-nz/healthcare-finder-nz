const form = document.querySelector("#intakeForm");
const profileLine = document.querySelector("#profileLine");
const resultList = document.querySelector("#resultList");
const contactMessage = document.querySelector("#contactMessage");
const contactName = document.querySelector("#contactName");
const contactReply = document.querySelector("#contactReply");
const contactAsk = document.querySelector("#contactAsk");
const contactComfort = document.querySelector("#contactComfort");
const contactPreference = document.querySelector("#contactPreference");
const copyMessage = document.querySelector("#copyMessage");
const copyStatus = document.querySelector("#copyStatus");
const emailMessage = document.querySelector("#emailMessage");
const callTarget = document.querySelector("#callTarget");
const textTarget = document.querySelector("#textTarget");
const websiteTarget = document.querySelector("#websiteTarget");
const contactAvailability = document.querySelector("#contactAvailability");
const addressInput = document.querySelector("#address");
const addressSuggestions = document.querySelector("#addressSuggestions");
const addressStatus = document.querySelector("#addressStatus");
const providerSearch = document.querySelector("#providerSearch");
const providerType = document.querySelector("#providerType");
const providerCost = document.querySelector("#providerCost");
const providerCount = document.querySelector("#providerCount");
const providerUpdatedDate = document.querySelector("#providerUpdatedDate");
const providerList = document.querySelector("#providerList");
const showMoreProviders = document.querySelector("#showMoreProviders");
const selectedProvider = document.querySelector("#selectedProvider");
const providerFinder = document.querySelector(".provider-finder");
const contactLayout = document.querySelector(".contact-layout");
const canterburyOnlyContact = document.querySelector(".canterbury-only-contact");
const canterburyWomensContact = document.querySelector(".canterbury-womens-contact");
const formProgressBar = document.querySelector("#formProgressBar");
const formProgressText = document.querySelector("#formProgressText");

let providers = [];
let selectedProviderId = "";
let contactProviderId = "";
let providerVisibleCount = 5;
let userCoords = null;
let matchedRegion = "";
let matchedLocality = "";
let providerLoadError = "";
let providerDirectoryFallbackActive = false;
let addressSuggestionMatches = [];
let activeAddressSuggestionIndex = -1;
let addressLookupController = null;
let addressLookupToken = 0;
let addressApplyInFlight = false;
let lastInputWasAge = false;
let wasIntakeComplete = false;
let pendingCarePathScroll = false;
let carePathScrollScheduled = false;
const providerBatchSize = 5;
const telehealthDistanceThresholdKm = 100;
const localInPersonDistanceCapKm = 30;
const availabilityStatuses = new Set([
  "accepting",
  "waitlist",
  "not_accepting",
  "referrals_paused",
  "unknown",
  "not_published"
]);
const restrictiveAvailabilityStatuses = new Set(["not_accepting", "referrals_paused"]);
const psychiatristReferralTypes = new Set(["gp", "self", "specialist", "unknown"]);
const psychiatristReferralConfidences = new Set(["high", "medium", "low"]);
const distanceCappedLocalTypes = new Set(["gp", "counsellor", "psychologist", "psychiatrist", "mens-centre", "womens-centre"]);
const availabilityCadenceDays = {
  accepting: 1,
  waitlist: 30,
  not_accepting: 1,
  referrals_paused: 1,
  unknown: 90,
  not_published: 90
};

const links = {
  healthNz: "https://www.healthnz.govt.nz/health-topics/mental-health/where-to-get-help",
  winz: "https://www.workandincome.govt.nz/eligibility/health-and-disability/counselling.html",
  accessChoice: "https://www.wellbeingsupport.health.nz/about-access-and-choice",
  healthpoint: "https://www.healthpoint.co.nz/mental-health-addictions/",
  canMen: "https://www.canmen.org.nz/",
  chchWomen: "https://www.womenscentre.co.nz/",
  acc: "https://www.acc.co.nz/for-providers/provider-contracts-and-services/sensitive-claims-service"
};

const needLabels = {
  depression: "depression or low mood",
  anxiety: "anxiety, panic, or overwhelm",
  trauma: "trauma or sexual harm",
  addiction: "alcohol, drug, or gambling harm",
  work: "work, study, money, or housing stress",
  grief: "grief, loss, or relationship difficulties",
  assessment: "ADHD, autism, or assessment questions"
};

const scopedNeedLabels = {
  trauma: "trauma or sexual harm",
  addiction: "alcohol, drug, or gambling harm",
  work: "work, study, money, or housing stress"
};

const broadNeedTags = ["depression", "anxiety", "work", "stress", "relationships", "grief", "addiction"];

const barrierLabels = {
  cost: "cost",
  wait: "long waits",
  transport: "transport",
  privacy: "privacy or shame",
  culture: "finding culturally safe support"
};

const preferenceLabels = {
  maori: "Maori provider or kaupapa Maori support",
  pasifika: "Pasifika provider or service",
  asian: "Asian provider or service",
  rainbow: "Rainbow / LGBTQIA+ affirming support",
  "trauma-informed": "trauma-informed support",
  telehealth: "phone or video appointments",
  "female-provider": "a female provider",
  "male-provider": "a male provider"
};

const regionAliases = {
  northland: "Northland",
  auckland: "Auckland",
  waikato: "Waikato",
  "bay of plenty": "Bay of Plenty",
  "rotorua and taupo": "Rotorua and Taupo",
  rotorua: "Rotorua and Taupo",
  taupo: "Rotorua and Taupo",
  gisborne: "Tairawhiti",
  tairawhiti: "Tairawhiti",
  "hawke's bay": "Hawke's Bay",
  hawkes: "Hawke's Bay",
  taranaki: "Taranaki",
  "manawatu-whanganui": "Manawatu-Whanganui",
  manawatu: "Manawatu-Whanganui",
  whanganui: "Manawatu-Whanganui",
  wairarapa: "Wairarapa",
  wellington: "Wellington",
  hutt: "Wellington",
  kapiti: "Wellington",
  tasman: "Nelson Marlborough Tasman",
  nelson: "Nelson Marlborough Tasman",
  marlborough: "Nelson Marlborough Tasman",
  "west coast": "West Coast",
  canterbury: "Canterbury",
  christchurch: "Canterbury",
  "south canterbury": "South Canterbury",
  timaru: "South Canterbury",
  otago: "Otago",
  dunedin: "Otago",
  southland: "Southland",
  invercargill: "Southland",
  "far north": "Northland",
  kaipara: "Northland",
  whangarei: "Northland",
  franklin: "Auckland",
  rodney: "Auckland",
  waitakere: "Auckland",
  manukau: "Auckland",
  "north shore": "Auckland",
  papakura: "Auckland",
  hauraki: "Waikato",
  "thames-coromandel": "Waikato",
  coromandel: "Waikato",
  waipa: "Waikato",
  "matamata-piako": "Waikato",
  "south waikato": "Waikato",
  waitomo: "Waikato",
  otorohanga: "Waikato",
  ruapehu: "Manawatu-Whanganui",
  "western bay of plenty": "Bay of Plenty",
  whakatane: "Bay of Plenty",
  kawerau: "Bay of Plenty",
  opotiki: "Bay of Plenty",
  wairoa: "Hawke's Bay",
  "central hawke's bay": "Hawke's Bay",
  "south taranaki": "Taranaki",
  stratford: "Taranaki",
  horowhenua: "Manawatu-Whanganui",
  tararua: "Manawatu-Whanganui",
  rangitikei: "Manawatu-Whanganui",
  "kapiti coast": "Wellington",
  "upper hutt": "Wellington",
  "south wairarapa": "Wairarapa",
  "carterton": "Wairarapa",
  buller: "West Coast",
  grey: "West Coast",
  westland: "West Coast",
  kaikoura: "Canterbury",
  hurunui: "Canterbury",
  waimakariri: "Canterbury",
  selwyn: "Canterbury",
  ashburton: "Canterbury",
  mackenzie: "South Canterbury",
  waimate: "South Canterbury",
  waitaki: "Otago",
  "central otago": "Otago",
  "queenstown-lakes": "Otago",
  clutha: "Otago",
  gore: "Southland",
  warkworth: "Auckland",
  helensville: "Auckland",
  "hibiscus coast": "Auckland",
  orewa: "Auckland",
  whangaparaoa: "Auckland",
  newmarket: "Auckland",
  "mount roskill": "Auckland",
  whitianga: "Waikato",
  huntly: "Waikato",
  morrinsville: "Waikato",
  "te kuiti": "Waikato",
  taumarunui: "Waikato",
  papamoa: "Bay of Plenty",
  "te puke": "Bay of Plenty",
  turangi: "Rotorua and Taupo",
  waipukurau: "Hawke's Bay",
  marton: "Manawatu-Whanganui",
  dannevirke: "Manawatu-Whanganui",
  petone: "Wellington",
  johnsonville: "Wellington",
  lincoln: "Canterbury",
  mosgiel: "Otago",
  "te anau": "Southland",
  fiordland: "Southland"
};

const regionCentres = [
  { region: "Northland", lat: -35.725, lon: 174.323 },
  { region: "Auckland", lat: -36.848, lon: 174.763 },
  { region: "Waikato", lat: -37.787, lon: 175.279 },
  { region: "Bay of Plenty", lat: -37.687, lon: 176.166 },
  { region: "Rotorua and Taupo", lat: -38.136, lon: 176.249 },
  { region: "Tairawhiti", lat: -38.662, lon: 178.018 },
  { region: "Hawke's Bay", lat: -39.492, lon: 176.912 },
  { region: "Taranaki", lat: -39.057, lon: 174.079 },
  { region: "Manawatu-Whanganui", lat: -40.353, lon: 175.608 },
  { region: "Wairarapa", lat: -40.951, lon: 175.658 },
  { region: "Wellington", lat: -41.286, lon: 174.776 },
  { region: "Nelson Marlborough Tasman", lat: -41.513, lon: 173.962 },
  { region: "West Coast", lat: -42.451, lon: 171.211 },
  { region: "Canterbury", lat: -43.532, lon: 172.636 },
  { region: "South Canterbury", lat: -44.397, lon: 171.255 },
  { region: "Otago", lat: -45.879, lon: 170.501 },
  { region: "Southland", lat: -46.413, lon: 168.353 }
];

const fallbackAddressPlaces = [
  { name: "Auckland Central", city: "Auckland", region: "Auckland", lat: -36.8485, lon: 174.7633 },
  { name: "Albany", city: "Auckland", region: "Auckland", lat: -36.7285, lon: 174.7013 },
  { name: "Henderson", city: "Auckland", region: "Auckland", lat: -36.8772, lon: 174.6302 },
  { name: "Manukau", city: "Auckland", region: "Auckland", lat: -36.9928, lon: 174.8793 },
  { name: "New Lynn", city: "Auckland", region: "Auckland", lat: -36.9089, lon: 174.6858 },
  { name: "Hamilton", city: "Hamilton", region: "Waikato", lat: -37.787, lon: 175.2793 },
  { name: "Tauranga", city: "Tauranga", region: "Bay of Plenty", lat: -37.6878, lon: 176.1651 },
  { name: "Rotorua", city: "Rotorua", region: "Rotorua and Taupo", lat: -38.1368, lon: 176.2497 },
  { name: "Taupo", city: "Taupo", region: "Rotorua and Taupo", lat: -38.6857, lon: 176.0702 },
  { name: "Gisborne", city: "Gisborne", region: "Tairawhiti", lat: -38.6623, lon: 178.0176 },
  { name: "Napier", city: "Napier", region: "Hawke's Bay", lat: -39.4928, lon: 176.912 },
  { name: "Hastings", city: "Hastings", region: "Hawke's Bay", lat: -39.6381, lon: 176.8492 },
  { name: "New Plymouth", city: "New Plymouth", region: "Taranaki", lat: -39.0556, lon: 174.0752 },
  { name: "Palmerston North", city: "Palmerston North", region: "Manawatu-Whanganui", lat: -40.3523, lon: 175.6082 },
  { name: "Whanganui", city: "Whanganui", region: "Manawatu-Whanganui", lat: -39.9301, lon: 175.0479 },
  { name: "Masterton", city: "Masterton", region: "Wairarapa", lat: -40.9511, lon: 175.6574 },
  { name: "Wellington Central", city: "Wellington", region: "Wellington", lat: -41.2865, lon: 174.7762 },
  { name: "Lower Hutt", city: "Lower Hutt", region: "Wellington", lat: -41.2125, lon: 174.9003 },
  { name: "Porirua", city: "Porirua", region: "Wellington", lat: -41.1243, lon: 174.8393 },
  { name: "Nelson", city: "Nelson", region: "Nelson Marlborough Tasman", lat: -41.2706, lon: 173.284 },
  { name: "Golden Bay / Takaka", city: "Takaka", region: "Nelson Marlborough Tasman", lat: -40.8564, lon: 172.8069 },
  { name: "Blenheim", city: "Blenheim", region: "Nelson Marlborough Tasman", lat: -41.5134, lon: 173.9612 },
  { name: "Greymouth", city: "Greymouth", region: "West Coast", lat: -42.4504, lon: 171.2108 },
  { name: "Christchurch Central", city: "Christchurch", region: "Canterbury", lat: -43.5321, lon: 172.6362 },
  { name: "Linwood", city: "Christchurch", region: "Canterbury", lat: -43.5329, lon: 172.6724 },
  { name: "Riccarton", city: "Christchurch", region: "Canterbury", lat: -43.5309, lon: 172.5986 },
  { name: "Papanui", city: "Christchurch", region: "Canterbury", lat: -43.4955, lon: 172.6076 },
  { name: "New Brighton", city: "Christchurch", region: "Canterbury", lat: -43.5067, lon: 172.7292 },
  { name: "Rangiora", city: "Rangiora", region: "Canterbury", lat: -43.3035, lon: 172.5957 },
  { name: "Rolleston", city: "Rolleston", region: "Canterbury", lat: -43.5962, lon: 172.3832 },
  { name: "Timaru", city: "Timaru", region: "South Canterbury", lat: -44.397, lon: 171.255 },
  { name: "Dunedin Central", city: "Dunedin", region: "Otago", lat: -45.8795, lon: 170.5006 },
  { name: "Queenstown", city: "Queenstown", region: "Otago", lat: -45.0312, lon: 168.6626 },
  { name: "Invercargill", city: "Invercargill", region: "Southland", lat: -46.4132, lon: 168.3538 },
  { name: "Whangarei", city: "Whangarei", region: "Northland", lat: -35.7251, lon: 174.3237 },
  { name: "Kaitaia", city: "Kaitaia", region: "Northland", lat: -35.1125, lon: 173.2628 },
  { name: "Kerikeri", city: "Kerikeri", region: "Northland", lat: -35.2283, lon: 173.9474 },
  { name: "Kaikohe", city: "Kaikohe", region: "Northland", lat: -35.4075, lon: 173.7997 },
  { name: "Dargaville", city: "Dargaville", region: "Northland", lat: -35.9333, lon: 173.8833 },
  { name: "Mangere", city: "Auckland", region: "Auckland", lat: -36.9699, lon: 174.7916 },
  { name: "Pukekohe", city: "Pukekohe", region: "Auckland", lat: -37.2028, lon: 174.9044 },
  { name: "Papakura", city: "Auckland", region: "Auckland", lat: -37.0658, lon: 174.9439 },
  { name: "Takapuna", city: "Auckland", region: "Auckland", lat: -36.7878, lon: 174.7731 },
  { name: "Waitakere", city: "Auckland", region: "Auckland", lat: -36.8495, lon: 174.5446 },
  { name: "Botany", city: "Auckland", region: "Auckland", lat: -36.9317, lon: 174.9132 },
  { name: "Cambridge", city: "Cambridge", region: "Waikato", lat: -37.8906, lon: 175.4692 },
  { name: "Te Awamutu", city: "Te Awamutu", region: "Waikato", lat: -38.0108, lon: 175.3247 },
  { name: "Thames", city: "Thames", region: "Waikato", lat: -37.1383, lon: 175.5406 },
  { name: "Paeroa", city: "Paeroa", region: "Waikato", lat: -37.3746, lon: 175.6716 },
  { name: "Waihi", city: "Waihi", region: "Waikato", lat: -37.3905, lon: 175.8403 },
  { name: "Tokoroa", city: "Tokoroa", region: "Waikato", lat: -38.2167, lon: 175.8667 },
  { name: "Matamata", city: "Matamata", region: "Waikato", lat: -37.8096, lon: 175.7728 },
  { name: "Mount Maunganui", city: "Tauranga", region: "Bay of Plenty", lat: -37.6419, lon: 176.1856 },
  { name: "Whakatane", city: "Whakatane", region: "Bay of Plenty", lat: -37.9576, lon: 176.9854 },
  { name: "Kawerau", city: "Kawerau", region: "Bay of Plenty", lat: -38.0928, lon: 176.7016 },
  { name: "Wairoa", city: "Wairoa", region: "Hawke's Bay", lat: -39.0333, lon: 177.3667 },
  { name: "Havelock North", city: "Hastings", region: "Hawke's Bay", lat: -39.6694, lon: 176.8797 },
  { name: "Hawera", city: "Hawera", region: "Taranaki", lat: -39.5917, lon: 174.2833 },
  { name: "Stratford", city: "Stratford", region: "Taranaki", lat: -39.3422, lon: 174.2837 },
  { name: "Levin", city: "Levin", region: "Manawatu-Whanganui", lat: -40.622, lon: 175.286 },
  { name: "Feilding", city: "Feilding", region: "Manawatu-Whanganui", lat: -40.2248, lon: 175.5656 },
  { name: "Otaki", city: "Otaki", region: "Wellington", lat: -40.7581, lon: 175.1516 },
  { name: "Paraparaumu", city: "Paraparaumu", region: "Wellington", lat: -40.9167, lon: 175.0 },
  { name: "Kapiti Coast", city: "Paraparaumu", region: "Wellington", lat: -40.9167, lon: 175.0 },
  { name: "Waikanae", city: "Waikanae", region: "Wellington", lat: -40.875, lon: 175.0639 },
  { name: "Upper Hutt", city: "Upper Hutt", region: "Wellington", lat: -41.1244, lon: 175.0708 },
  { name: "Carterton", city: "Carterton", region: "Wairarapa", lat: -41.023, lon: 175.527 },
  { name: "Featherston", city: "Featherston", region: "Wairarapa", lat: -41.1167, lon: 175.3333 },
  { name: "Richmond", city: "Richmond", region: "Nelson Marlborough Tasman", lat: -41.3383, lon: 173.1844 },
  { name: "Motueka", city: "Motueka", region: "Nelson Marlborough Tasman", lat: -41.1128, lon: 173.0125 },
  { name: "Picton", city: "Picton", region: "Nelson Marlborough Tasman", lat: -41.2903, lon: 174.0007 },
  { name: "Westport", city: "Westport", region: "West Coast", lat: -41.7526, lon: 171.6037 },
  { name: "Hokitika", city: "Hokitika", region: "West Coast", lat: -42.7167, lon: 170.9667 },
  { name: "Kaikoura", city: "Kaikoura", region: "Canterbury", lat: -42.4004, lon: 173.6815 },
  { name: "Kaiapoi", city: "Kaiapoi", region: "Canterbury", lat: -43.3811, lon: 172.6589 },
  { name: "Ashburton", city: "Ashburton", region: "Canterbury", lat: -43.9033, lon: 171.7492 },
  { name: "Waimate", city: "Waimate", region: "South Canterbury", lat: -44.7336, lon: 171.0506 },
  { name: "Oamaru", city: "Oamaru", region: "Otago", lat: -45.0975, lon: 170.9704 },
  { name: "Wanaka", city: "Wanaka", region: "Otago", lat: -44.7032, lon: 169.1321 },
  { name: "Alexandra", city: "Alexandra", region: "Otago", lat: -45.2492, lon: 169.3797 },
  { name: "Cromwell", city: "Cromwell", region: "Otago", lat: -45.0383, lon: 169.2003 },
  { name: "Balclutha", city: "Balclutha", region: "Otago", lat: -46.2356, lon: 169.7406 },
  { name: "Gore", city: "Gore", region: "Southland", lat: -46.1028, lon: 168.9436 },
  { name: "Warkworth", city: "Warkworth", region: "Auckland", lat: -36.4008, lon: 174.6655 },
  { name: "Helensville", city: "Helensville", region: "Auckland", lat: -36.6797, lon: 174.4494 },
  { name: "Hibiscus Coast", city: "Auckland", region: "Auckland", lat: -36.588, lon: 174.693 },
  { name: "Newmarket", city: "Auckland", region: "Auckland", lat: -36.8698, lon: 174.7788 },
  { name: "Mount Roskill", city: "Auckland", region: "Auckland", lat: -36.9069, lon: 174.742 },
  { name: "Whitianga", city: "Whitianga", region: "Waikato", lat: -36.8331, lon: 175.6997 },
  { name: "Huntly", city: "Huntly", region: "Waikato", lat: -37.5586, lon: 175.1594 },
  { name: "Morrinsville", city: "Morrinsville", region: "Waikato", lat: -37.655, lon: 175.5256 },
  { name: "Te Kuiti", city: "Te Kuiti", region: "Waikato", lat: -38.335, lon: 175.1647 },
  { name: "Taumarunui", city: "Taumarunui", region: "Waikato", lat: -38.8833, lon: 175.2617 },
  { name: "Papamoa", city: "Tauranga", region: "Bay of Plenty", lat: -37.7022, lon: 176.2839 },
  { name: "Te Puke", city: "Te Puke", region: "Bay of Plenty", lat: -37.7833, lon: 176.3167 },
  { name: "Opotiki", city: "Opotiki", region: "Bay of Plenty", lat: -38.0092, lon: 177.2872 },
  { name: "Turangi", city: "Turangi", region: "Rotorua and Taupo", lat: -38.9904, lon: 175.8084 },
  { name: "Waipukurau", city: "Waipukurau", region: "Hawke's Bay", lat: -39.9953, lon: 176.5558 },
  { name: "Marton", city: "Marton", region: "Manawatu-Whanganui", lat: -40.0692, lon: 175.3783 },
  { name: "Dannevirke", city: "Dannevirke", region: "Manawatu-Whanganui", lat: -40.2092, lon: 176.0989 },
  { name: "Petone", city: "Lower Hutt", region: "Wellington", lat: -41.2256, lon: 174.8789 },
  { name: "Johnsonville", city: "Wellington", region: "Wellington", lat: -41.2244, lon: 174.8058 },
  { name: "Lincoln", city: "Lincoln", region: "Canterbury", lat: -43.6403, lon: 172.4856 },
  { name: "Mosgiel", city: "Mosgiel", region: "Otago", lat: -45.875, lon: 170.3486 },
  { name: "Te Anau", city: "Te Anau", region: "Southland", lat: -45.4144, lon: 167.7181 }
];

const optInPreferenceTags = ["maori", "pasifika", "asian", "rainbow"];
const supportPreferenceTags = [...optInPreferenceTags, "trauma-informed"];
const providerGenderPreferenceTags = {
  "female-provider": "female",
  "male-provider": "male"
};
const matchablePreferenceTags = [
  ...supportPreferenceTags,
  ...Object.values(providerGenderPreferenceTags)
];

function checkedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((item) => item.value);
}

function enforceExclusiveProviderGenderPreference(changedInput) {
  if (!changedInput || changedInput.name !== "preference" || !changedInput.checked) return;
  const opposite = {
    "female-provider": "male-provider",
    "male-provider": "female-provider"
  }[changedInput.value];
  if (!opposite) return;
  const oppositeInput = document.querySelector(`input[name="preference"][value="${opposite}"]`);
  if (oppositeInput) oppositeInput.checked = false;
}

function intakeStatus() {
  const age = Number(document.querySelector("#age").value || 0);
  const address = addressInput.value.trim();
  const hasResolvedAddress = Boolean(matchedRegion || userCoords);
  const identity = document.querySelector("#identity").value;
  const needs = checkedValues("need");
  const preferences = checkedValues("preference");
  const telehealthPreferred = preferences.includes("telehealth");
  const preference = contactPreference.value;
  const missing = [];
  let completed = 0;

  if (age >= 1 && age <= 120) completed += 1;
  else missing.push("age");
  if (telehealthPreferred || (address && hasResolvedAddress)) completed += 1;
  else missing.push("street address or suburb");
  if (identity) completed += 1;
  else missing.push("gender");
  if (needs.length) completed += 1;
  else missing.push("what is happening");
  if (preference) completed += 1;
  else missing.push("who you want to talk to");

  return { complete: missing.length === 0, completed, total: 5, missing };
}

function renderProgress(status) {
  const percent = Math.round((status.completed / status.total) * 100);
  formProgressBar.style.width = `${percent}%`;
  formProgressText.textContent = status.complete
    ? "Guide questions complete"
    : `${status.completed} of ${status.total} guide questions complete`;
}

function syncAddressRequirement() {
  const telehealthPreferred = checkedValues("preference").includes("telehealth");
  const addressEmpty = !addressInput.value.trim() && !matchedRegion && !userCoords;

  addressInput.required = !telehealthPreferred;
  addressInput.setAttribute("aria-required", telehealthPreferred ? "false" : "true");

  if (telehealthPreferred && addressEmpty) {
    addressStatus.textContent = "Address is optional when you choose telehealth.";
  } else if (!telehealthPreferred && addressEmpty) {
    addressStatus.textContent = "Start typing a New Zealand address or suburb.";
  }
}

function sentenceList(items) {
  if (items.length === 0) return "general wellbeing support";
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function labelledList(items, labels) {
  return sentenceList(items.map((item) => labels[item] || item));
}

function preferenceTagFor(preference) {
  return providerGenderPreferenceTags[preference] || preference;
}

function selectedSupportPreferences(preferences = checkedValues("preference")) {
  return preferences
    .map(preferenceTagFor)
    .filter((preference) => matchablePreferenceTags.includes(preference));
}

function selectedProviderGenderPreference(preferences = checkedValues("preference")) {
  const wantsFemale = preferences.includes("female-provider");
  const wantsMale = preferences.includes("male-provider");
  if (wantsFemale === wantsMale) return "";
  return wantsFemale ? "female" : "male";
}

function providerGenderFor(providerOrTags = {}) {
  const tags = Array.isArray(providerOrTags) ? providerOrTags : providerOrTags.tags || [];
  const explicit = Array.isArray(providerOrTags) ? "" : String(providerOrTags.providerGender || "").toLowerCase();
  if (explicit === "female" || explicit === "male") return explicit;

  const hasFemaleTag = tags.includes("female");
  const hasMaleTag = tags.includes("male");
  if (hasFemaleTag && !hasMaleTag) return "female";
  if (hasMaleTag && !hasFemaleTag) return "male";
  return "";
}

function providerMatchesSelectedGender(providerOrTags, preferences = checkedValues("preference")) {
  const selectedGender = selectedProviderGenderPreference(preferences);
  return !selectedGender || providerGenderFor(providerOrTags) === selectedGender;
}

function supportPreferenceMatches(providerOrTags, preferences = checkedValues("preference")) {
  const tags = Array.isArray(providerOrTags) ? providerOrTags : providerOrTags.tags || [];
  const selected = selectedSupportPreferences(preferences);
  const providerGender = providerGenderFor(providerOrTags);

  return selected.filter((preference) => {
    if (preference === "female" || preference === "male") return providerGender === preference;
    return tags.includes(preference);
  });
}

function hasProviderGenderConflict(providerOrTags, preferences = checkedValues("preference")) {
  const selectedGender = selectedProviderGenderPreference(preferences);
  const providerGender = providerGenderFor(providerOrTags);
  return Boolean(selectedGender && providerGender && providerGender !== selectedGender);
}

function addPath(paths, item) {
  if (!paths.some((path) => path.title === item.title)) paths.push(item);
}

function normalisePhone(phone) {
  const firstSegment = String(phone || "")
    .split(/\b(?:or|ext|extension|option|x)\b|[,/;]/i)[0]
    .trim();
  const digits = firstSegment
    .replace(/[^\d+]/g, "")
    .replace(/(?!^)\+/g, "");
  if (!digits) return "";
  const bareLen = digits.replace(/\D/g, "").length;
  if (bareLen <= 4 && /^(?:111|1737|234|4334|4357|8286|5626|173)$/.test(digits)) return digits;
  if (bareLen >= 7 && bareLen <= 13) return digits;
  return "";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const searchSynonymGroups = [
  ["adhd", "attention deficit", "neurodivergent", "neurodiversity", "executive function"],
  ["autism", "autistic", "asd", "neurodivergent", "neurodiversity"],
  ["postnatal", "perinatal", "postpartum", "maternal", "antenatal"],
  ["grief", "bereavement", "loss", "mourning"],
  ["relationship", "relationships", "couples", "marriage", "breakup", "separation", "divorce", "family", "whanau"],
  ["eating", "anorexia", "bulimia", "binge", "disordered eating"],
  ["trauma", "ptsd", "sensitive claims", "sexual harm", "sexual abuse", "sexual assault", "emdr"],
  ["domestic violence", "family violence", "family harm", "coercive control", "intimate partner", "abuse", "womens refuge", "women's refuge", "trauma"],
  ["addiction", "alcohol", "drinking", "drug", "drugs", "meth", "cannabis", "vaping", "nicotine", "gambling", "pokies", "substance"],
  ["free", "funded", "public", "low-cost", "low cost", "sliding scale", "subsidy", "winz"],
  ["telehealth", "online", "video", "zoom", "phone"],
  ["maori", "kaupapa", "tangata whenua", "tikanga"],
  ["pasifika", "pacific", "samoan", "tongan", "niuean", "cook island", "fijian"],
  ["asian", "chinese", "mandarin", "cantonese", "hindi", "korean", "japanese", "filipino"],
  ["rainbow", "lgbt", "lgbtq", "lgbtqia", "queer", "trans", "transgender", "takatapui", "nonbinary", "non-binary"],
  ["youth", "rangatahi", "teen", "teenager", "adolescent", "young adult"],
  ["child", "children", "tamariki", "kid", "kids"],
  ["womens centre", "women's centre", "womens health collective", "women's health collective", "wahine"],
  ["mens centre", "men's centre", "tane"]
];

function queryImpliesOptInPreferences(query) {
  const folded = foldText(query);
  if (!folded) return [];
  const implied = [];
  if (/\b(maori|kaupapa|tikanga|tangata whenua)\b/.test(folded)) implied.push("maori");
  if (/\b(pasifika|pacific|samoan|tongan|niuean|cook island|fijian)\b/.test(folded)) implied.push("pasifika");
  if (/\b(asian|chinese|mandarin|cantonese|hindi|korean|japanese|filipino)\b/.test(folded)) implied.push("asian");
  if (/\b(rainbow|lgbt|lgbtq|lgbtqia|queer|trans|transgender|takatapui|nonbinary|non-binary)\b/.test(folded)) implied.push("rainbow");
  return implied;
}

const searchHaystackCache = new Map();
const foldedCostCache = new Map();
const foldedCostAndTagsCache = new Map();
const providerKeyObjectCache = new WeakMap();

function providerCacheKey(provider) {
  if (provider && typeof provider === "object") {
    const existing = providerKeyObjectCache.get(provider);
    if (existing !== undefined) return existing;
    const key = `${provider.id || ""}|${provider.name || ""}|${(provider.tags || []).length}|${(provider.specialties || []).length}|${(provider.ageGroups || []).length}|${(provider.cost || "").length}|${(provider.fit || "").length}`;
    providerKeyObjectCache.set(provider, key);
    return key;
  }
  return "";
}

function providerFoldedCost(provider) {
  const key = providerCacheKey(provider);
  const cached = foldedCostCache.get(key);
  if (cached !== undefined) return cached;
  const computed = foldText(provider.cost || "");
  if (foldedCostCache.size > 25000) foldedCostCache.clear();
  foldedCostCache.set(key, computed);
  return computed;
}

function providerFoldedCostAndTags(provider) {
  const key = providerCacheKey(provider);
  const cached = foldedCostAndTagsCache.get(key);
  if (cached !== undefined) return cached;
  const computed = foldText(`${provider.cost || ""} ${(provider.tags || []).join(" ")}`);
  if (foldedCostAndTagsCache.size > 25000) foldedCostAndTagsCache.clear();
  foldedCostAndTagsCache.set(key, computed);
  return computed;
}

function providerSearchHaystack(provider) {
  const key = providerCacheKey(provider);
  const cached = searchHaystackCache.get(key);
  if (cached !== undefined) return cached;
  const computed = foldText([
    provider.name,
    provider.clinicianName,
    provider.practiceName,
    provider.type,
    provider.region,
    provider.city,
    provider.address,
    provider.cost,
    provider.fit,
    provider.firstStep,
    ...(provider.specialties || []),
    ...sourceBackedAdvertisedSpecialties(provider),
    ...(provider.services || []),
    ...(provider.ageGroups || []),
    ...(provider.patientGroups || []),
    ...(provider.languages || []),
    ...(provider.tags || [])
  ].join(" "));
  if (searchHaystackCache.size > 25000) searchHaystackCache.clear();
  searchHaystackCache.set(key, computed);
  return computed;
}

function escapeRegExp(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSearchPattern(token, { requireTrailingBoundary = false } = {}) {
  const flexible = escapeRegExp(token).replace(/[\s-]+/g, "[\\s-]+");
  return new RegExp(`\\b${flexible}${requireTrailingBoundary ? "s?\\b" : ""}`);
}

function tokenNeedsTrailingBoundary(token) {
  return token.length <= 4 || /^(?:men|mens|men's|male)\b/.test(token);
}

function entryHasWordPrefix(entry, prefix) {
  return buildSearchPattern(prefix, { requireTrailingBoundary: tokenNeedsTrailingBoundary(prefix) }).test(entry);
}

const compiledSynonymGroups = searchSynonymGroups.map((group) => ({
  entries: group,
  patterns: group.map((entry) => buildSearchPattern(entry, { requireTrailingBoundary: true }))
}));

function termMatchesHaystack(term, haystack) {
  if (buildSearchPattern(term, { requireTrailingBoundary: tokenNeedsTrailingBoundary(term) }).test(haystack)) return true;
  for (let i = 0; i < compiledSynonymGroups.length; i += 1) {
    const { entries, patterns } = compiledSynonymGroups[i];
    if (entries.some((entry) => entry === term || (term.length >= 4 && entryHasWordPrefix(entry, term)))) {
      if (patterns.some((pattern) => pattern.test(haystack))) return true;
    }
  }
  return false;
}

const compiledQueryCache = new Map();

function compileSearchQuery(query) {
  const cached = compiledQueryCache.get(query);
  if (cached !== undefined) return cached;
  const folded = foldText(query).trim();
  if (!folded) {
    const empty = { empty: true, folded: "", foldedPattern: null, multiGroups: [], termMatchers: [] };
    compiledQueryCache.set(query, empty);
    return empty;
  }
  const foldedPattern = buildSearchPattern(folded, {
    requireTrailingBoundary: tokenNeedsTrailingBoundary(folded)
  });
  const multiGroups = compiledSynonymGroups.filter((group) => group.entries.includes(folded));
  const terms = folded.split(/\s+/).filter(Boolean);
  const termMatchers = terms.map((term) => ({
    term,
    pattern: buildSearchPattern(term, { requireTrailingBoundary: tokenNeedsTrailingBoundary(term) }),
    groups: compiledSynonymGroups.filter((group) =>
      group.entries.some((entry) => entry === term || (term.length >= 4 && entryHasWordPrefix(entry, term)))
    )
  }));
  const compiled = { empty: false, folded, foldedPattern, multiGroups, termMatchers };
  if (compiledQueryCache.size > 256) compiledQueryCache.clear();
  compiledQueryCache.set(query, compiled);
  return compiled;
}

function queryMatchesProvider(query, haystack) {
  if (!query) return true;
  const compiled = compileSearchQuery(query);
  if (compiled.empty) return true;
  if (compiled.foldedPattern.test(haystack)) return true;
  for (let i = 0; i < compiled.multiGroups.length; i += 1) {
    if (compiled.multiGroups[i].patterns.some((pattern) => pattern.test(haystack))) return true;
  }
  const matchers = compiled.termMatchers;
  if (!matchers.length) return false;
  for (let i = 0; i < matchers.length; i += 1) {
    const { pattern, groups } = matchers[i];
    if (pattern.test(haystack)) continue;
    let matchedSynonym = false;
    for (let j = 0; j < groups.length; j += 1) {
      if (groups[j].patterns.some((synPattern) => synPattern.test(haystack))) {
        matchedSynonym = true;
        break;
      }
    }
    if (!matchedSynonym) return false;
  }
  return true;
}

const costFlagsCache = new Map();

function providerCostFlags(provider) {
  const key = providerCacheKey(provider);
  const cached = costFlagsCache.get(key);
  if (cached !== undefined) return cached;
  const tags = provider.tags || [];
  const cost = providerFoldedCost(provider);
  const costAndTags = providerFoldedCostAndTags(provider);

  const computeFree = (hasTrauma) => {
    if (tags.includes("free") || tags.includes("low-cost")) return true;
    if (["helpline", "public-service", "youth", "mens-centre", "womens-centre"].includes(provider.type)
      && !/private fees?\s+(?:apply|vary|may apply)|not publicly funded|no funded/.test(cost)) {
      return true;
    }
    if (hasTrauma && (tags.includes("sensitive-claims") || /acc sensitive claims.*fully funded|fully funded.*sensitive claims/.test(cost))) {
      return true;
    }
    const costNoIntro = cost.replace(/\bfree\s+\d+[- ]?minute\s+(?:chat|consult(?:ation)?|call|intro(?:duction)?|screening|meet(?:\s+and\s+greet)?)\b/g, "");
    const costNoConditionalAcc = hasTrauma
      ? costNoIntro
      : costNoIntro.replace(/\bacc sensitive claims[^.;]*(?:fully funded|free|funded)[^.;]*/g, "");
    const standardFeeBoilerplate = /standard gp (?:consultation )?fees?\s+apply|private fees?\s+(?:vary|may apply|apply)|not publicly funded|no funded|private pay only/.test(costNoConditionalAcc);
    if (standardFeeBoilerplate
      && !/\b(?:free service|free clinic|free counselling|free support|at no cost|no cost|zero cost|\$0|fully funded|publicly funded)\b/.test(costNoConditionalAcc)) {
      return false;
    }
    const costNoAsk = costNoConditionalAcc.replace(/\bask about[^.;]*(?:free|low-cost|funded)[^.;]*/g, "");
    return /\bfree\b|\bno cost\b|\bpublicly funded\b|\bfully funded\b|\bfunded by\b/.test(costNoAsk)
      || (tags.includes("funded") && !/private fee|standard gp (?:consultation )?fee/.test(costNoConditionalAcc));
  };

  const explicitWinzOrLowCost = /\b(?:winz|work and income|disability allowance|sliding[- ]scale|low[- ]cost|concession|subsid(?:y|ised|ized)|community services card|\bcsc\b)\b/.test(costAndTags);

  const flags = {
    freeBase: computeFree(false),
    freeWithTrauma: computeFree(true),
    nonPrivateDir: !/private fees?\s+(?:vary|may apply|apply)|not publicly funded|no funded|private pay only/.test(costAndTags),
    winzMatch: explicitWinzOrLowCost || tags.includes("directory") || provider.type === "directory"
  };
  if (costFlagsCache.size > 25000) costFlagsCache.clear();
  costFlagsCache.set(key, flags);
  return flags;
}

function isFreeOrPubliclyFundedProvider(provider, needs = checkedValues("need")) {
  const flags = providerCostFlags(provider);
  return needs.includes("trauma") ? flags.freeWithTrauma : flags.freeBase;
}

function safeClassToken(value, fallback = "unknown") {
  const token = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return token || fallback;
}

function safeMailAddress(value) {
  const email = String(value || "").trim();
  if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)) return "";
  return email;
}

function monthLabel(value) {
  if (!/^\d{4}-\d{2}$/.test(value || "")) return "";
  const [year, month] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString("en-NZ", { month: "long", year: "numeric", timeZone: "UTC" });
}

function providerDatabaseDateLabel() {
  const verifiedMonths = providers
    .map((provider) => provider.lastVerified || provider.verified)
    .filter((value) => /^\d{4}-\d{2}$/.test(value || ""))
    .sort();
  return monthLabel(verifiedMonths.at(-1));
}

function renderProviderUpdatedDate() {
  if (!providerUpdatedDate) return;
  const label = providerDatabaseDateLabel();
  providerUpdatedDate.textContent = label
    ? `Provider database last updated: ${label}. Please confirm availability, cost, and eligibility with the provider.`
    : "Provider database update date unavailable. Please confirm details with the provider.";
}

function providerAvailabilityStatus(provider) {
  return availabilityStatuses.has(provider.availabilityStatus)
    ? provider.availabilityStatus
    : "not_published";
}

function parseAvailabilityDate(value) {
  const text = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return new Date(`${text}T00:00:00Z`);
  if (/^\d{4}-\d{2}$/.test(text)) return new Date(`${text}-01T00:00:00Z`);
  return null;
}

function availabilityDateLabel(value) {
  const date = parseAvailabilityDate(value);
  if (!date) return "";
  return date.toLocaleDateString("en-NZ", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
}

const availabilityTimestampCache = new Map();

function availabilityDateTimestamp(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const cached = availabilityTimestampCache.get(text);
  if (cached !== undefined) return cached;
  const date = parseAvailabilityDate(text);
  const timestamp = date ? date.getTime() : null;
  if (availabilityTimestampCache.size > 500) availabilityTimestampCache.clear();
  availabilityTimestampCache.set(text, timestamp);
  return timestamp;
}

function providerAvailabilityStale(provider) {
  const status = providerAvailabilityStatus(provider);
  const cadence = availabilityCadenceDays[status];
  if (!cadence) return false;
  const timestamp = availabilityDateTimestamp(provider.availabilityCheckedAt);
  if (timestamp === null) return false;
  const days = Math.floor((Date.now() - timestamp) / 86400000);
  return days > cadence;
}

function providerExplicitlyAccepting(provider) {
  return providerAvailabilityStatus(provider) === "accepting"
    && Boolean(String(provider.availabilityEvidence || "").trim())
    && !providerAvailabilityStale(provider);
}

function isUnavailableForFirstRecommendations(provider) {
  return restrictiveAvailabilityStatuses.has(providerAvailabilityStatus(provider));
}

function providerIsPubliclyEligible(provider) {
  return provider.verificationStatus !== "suppressed";
}

function providerVerificationScore(provider) {
  return {
    verified: 2,
    limited: 0,
    monitoring: -1,
    unverifiable: -12,
    suppressed: -1000
  }[provider.verificationStatus] || 0;
}

function providerAvailabilitySortTier(provider) {
  const status = providerAvailabilityStatus(provider);
  if (providerExplicitlyAccepting(provider)) return 3;
  if (status === "unknown" || status === "not_published") return 2;
  if (status === "waitlist") return 1;
  return isUnavailableForFirstRecommendations(provider) ? 0 : 2;
}

function providerAvailabilityScore(provider) {
  const status = providerAvailabilityStatus(provider);
  if (providerExplicitlyAccepting(provider)) return 2;
  if (status === "waitlist") return -10;
  if (isUnavailableForFirstRecommendations(provider)) return -120;
  return 0;
}

function providerAvailabilityNote(provider, { compact = false } = {}) {
  const status = providerAvailabilityStatus(provider);
  const checkedLabel = availabilityDateLabel(provider.availabilityCheckedAt);
  const stale = providerAvailabilityStale(provider);
  const showStalePrefix = stale && !["unknown", "not_published"].includes(status);
  const suffix = checkedLabel
    ? ` Last checked ${checkedLabel}; confirm before relying on it.`
    : " Confirm before relying on it.";
  const stalePrefix = showStalePrefix ? "Availability needs rechecking: " : "";

  const labels = {
    accepting: "Listed as accepting new clients.",
    waitlist: "May have a waitlist.",
    not_accepting: "Listed as not accepting new clients.",
    referrals_paused: "Referrals appear to be paused.",
    unknown: "Availability is not clearly published.",
    not_published: "Availability is not clearly published."
  };

  if (compact) return `${stalePrefix}${labels[status] || "Availability should be confirmed."}${suffix}`;
  return `${stalePrefix}${labels[status] || "Availability should be confirmed."}${suffix}`;
}

function isPsychiatryProvider(provider) {
  return provider.type === "psychiatrist" || provider.tags?.includes("psychiatry-service");
}

function providerReferralType(provider) {
  return psychiatristReferralTypes.has(provider.referralType) ? provider.referralType : "unknown";
}

function providerReferralConfidence(provider) {
  return psychiatristReferralConfidences.has(provider.referralConfidence) ? provider.referralConfidence : "low";
}

function providerRequiresGpReferral(provider) {
  return isPsychiatryProvider(provider)
    && (provider.requiresReferral === true || providerReferralType(provider) === "gp");
}

function providerReferralSortTier(provider) {
  if (!isPsychiatryProvider(provider)) return 2;
  const type = providerReferralType(provider);
  if (type === "self") return 3;
  if (type === "unknown") return 2;
  return type === "gp" || type === "specialist" ? 1 : 2;
}

function providerReferralScore(provider) {
  if (selectedContactType() !== "psychiatrist" || !isPsychiatryProvider(provider)) return 0;
  const type = providerReferralType(provider);
  if (type === "self") return 8;
  if (type === "unknown") return -2;
  if (type === "gp" || type === "specialist") return -6;
  return 0;
}

function providerReferralNote(provider) {
  if (!isPsychiatryProvider(provider)) return "";
  const type = providerReferralType(provider);
  if (type === "self") return "Self-referral appears available. Please confirm current booking requirements.";
  if (type === "gp") return "GP referral required. A GP appointment is the practical first step.";
  if (type === "specialist") return "Specialist referral may be required. Please check the referral pathway first.";
  return "Referral requirements unclear - please check with the provider or your GP.";
}

function safeHref(value, { allowHash = false } = {}) {
  const href = String(value || "").trim();
  if (allowHash && /^#[\w-]+$/.test(href)) return href;
  if (/^https?:\/\//i.test(href)) return href;
  return "";
}

function externalLinkAttrs(href) {
  return /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
}

function isChristchurchMensSupportRelevant(location = matchedRegion) {
  return location === "Canterbury";
}

function isChristchurchWomensSupportRelevant(location = matchedRegion) {
  return location === "Canterbury";
}

function hasRegionalMensCentre(location = matchedRegion, needs = checkedValues("need")) {
  const age = Number(document.querySelector("#age")?.value || 0);
  return Boolean(location) && providers.some((provider) =>
    providerIsPubliclyEligible(provider)
    && provider.type === "mens-centre"
    && provider.region === location
    && providerMatchesSelectedNeeds(provider, needs)
    && providerMatchesAgeValue(provider, age)
  );
}

function hasRegionalWomensCentre(location = matchedRegion, needs = checkedValues("need")) {
  const age = Number(document.querySelector("#age")?.value || 0);
  return Boolean(location) && providers.some((provider) =>
    providerIsPubliclyEligible(provider)
    && provider.type === "womens-centre"
    && provider.region === location
    && providerMatchesSelectedNeeds(provider, needs)
    && providerMatchesAgeValue(provider, age)
  );
}

function providerMatchesCentreCohort(provider, identity = document.querySelector("#identity")?.value || "", options = {}) {
  const explicitType = options.explicitType || "all";
  const query = String(options.query || "").trim();
  if (explicitType === provider.type || query) return true;
  if (provider.type === "mens-centre" && identity === "female") return false;
  if (provider.type === "womens-centre") {
    if (identity === "male") return false;
    if (provider.tags?.includes("women-only") && identity && !["female", "unspecified"].includes(identity)) {
      return false;
    }
  }
  return true;
}

const profileTextCache = new Map();

function profileText(provider) {
  const key = providerCacheKey(provider);
  const cached = profileTextCache.get(key);
  if (cached !== undefined) return cached;
  const computed = [
    provider.name,
    provider.type,
    provider.region,
    provider.city,
    provider.cost,
    provider.fit,
    provider.firstStep,
    provider.appointmentWait,
    ...(provider.specialties || []),
    ...(provider.services || []),
    ...(provider.ageGroups || []),
    ...(provider.patientGroups || []),
    ...(provider.languages || []),
    ...(provider.tags || [])
  ].join(" ").toLowerCase();
  if (profileTextCache.size > 25000) profileTextCache.clear();
  profileTextCache.set(key, computed);
  return computed;
}

function specialtySupportedByText(specialty, text) {
  const value = String(specialty || "").replace(/\s+/g, " ").trim().toLowerCase();
  if (!value) return false;
  if (text.includes(value)) return true;
  const words = value
    .split(/[^a-z0-9]+/i)
    .filter((word) => word.length >= 4 && !["disorder", "disorders", "support", "therapy", "assessment"].includes(word));
  return words.length > 0 && words.some((word) => text.includes(word));
}

function advertisedSpecialtyEvidenceText(provider) {
  return (provider.advertisedSpecialtyEvidence || [])
    .map((item) => {
      if (typeof item === "string") return item;
      return [
        item?.specialty,
        item?.value,
        item?.excerpt,
        item?.field,
        item?.sourceUrl
      ].filter(Boolean).join(" ");
    })
    .join(" ")
    .toLowerCase();
}

function sourceBackedAdvertisedSpecialties(provider) {
  const listed = Array.isArray(provider.advertisedSpecialties) ? provider.advertisedSpecialties : [];
  if (!listed.length) return [];
  const evidence = advertisedSpecialtyEvidenceText(provider);
  if (!evidence) return [];
  return listed.filter((specialty) => specialtySupportedByText(specialty, evidence));
}

const advertisedSpecialtyCache = new Map();

function advertisedSpecialtyText(provider) {
  const key = providerCacheKey(provider);
  const cached = advertisedSpecialtyCache.get(key);
  if (cached !== undefined) return cached;
  const listed = Array.isArray(provider.advertisedSpecialties) && provider.advertisedSpecialties.length
    ? sourceBackedAdvertisedSpecialties(provider)
    : Array.isArray(provider.specialties)
      ? provider.specialties
      : [];

  const values = [
    ...listed,
    ...(provider.services || []),
    ...(provider.patientGroups || [])
  ];

  if (provider.type !== "psychiatrist") {
    values.push(provider.fit || "", provider.firstStep || "", ...(provider.tags || []));
  } else {
    const fit = provider.fit || "";
    const match = fit.match(/(?:specialt(?:y|ies)|special interests?|listed interests?) (?:including|include|are)?\s+(.+?)(?:\.|$)/i);
    if (match) values.push(match[1]);
  }

  const computed = values.join(" ").toLowerCase();
  if (advertisedSpecialtyCache.size > 25000) advertisedSpecialtyCache.clear();
  advertisedSpecialtyCache.set(key, computed);
  return computed;
}

const advertisedSpecialtyTermsByNeed = {
  depression: ["depression", "low mood", "mood"],
  anxiety: ["anxiety", "panic", "overwhelm", "obsessive-compulsive", "ocd"],
  trauma: ["trauma", "sexual harm", "sexual abuse", "sensitive claims", "emdr", "dissociative"],
  addiction: ["addiction", "alcohol", "drug", "gambling"],
  work: ["work", "stress", "study", "money", "housing", "burnout"],
  grief: ["grief", "bereavement", "loss", "relationship", "couples", "marriage", "family", "whanau", "separation"],
  assessment: ["adhd", "autism", "asd", "neurodiver", "diagnostic assessment", "cognitive assessment", "psychological assessment", "assessment"]
};

const psychiatristBaselineTermsByNeed = {
  depression: ["depression", "mood", "bipolar", "medication", "diagnosis", "risk"],
  anxiety: ["anxiety", "medication", "diagnosis", "risk"],
  trauma: ["trauma", "ptsd", "medication", "diagnosis", "risk"],
  addiction: ["addiction", "substance", "medication", "diagnosis", "risk"],
  work: ["diagnosis", "risk"],
  grief: ["mood", "depression", "diagnosis"],
  assessment: ["adhd", "autism", "diagnosis", "assessment", "medication"]
};

const advertisedSpecialtyMatchCache = new Map();
const psychiatristBaselineMatchCache = new Map();

function hasAdvertisedSpecialtyMatch(provider, need) {
  const knownTerms = advertisedSpecialtyTermsByNeed[need];
  if (!knownTerms) {
    return advertisedSpecialtyText(provider).includes(need);
  }
  const key = providerCacheKey(provider);
  let flags = advertisedSpecialtyMatchCache.get(key);
  if (flags === undefined) {
    const text = advertisedSpecialtyText(provider);
    flags = {
      depression: advertisedSpecialtyTermsByNeed.depression.some((term) => text.includes(term)),
      anxiety: advertisedSpecialtyTermsByNeed.anxiety.some((term) => text.includes(term)),
      trauma: advertisedSpecialtyTermsByNeed.trauma.some((term) => text.includes(term)),
      addiction: advertisedSpecialtyTermsByNeed.addiction.some((term) => text.includes(term)),
      work: advertisedSpecialtyTermsByNeed.work.some((term) => text.includes(term)),
      grief: advertisedSpecialtyTermsByNeed.grief.some((term) => text.includes(term)),
      assessment: advertisedSpecialtyTermsByNeed.assessment.some((term) => text.includes(term))
    };
    if (advertisedSpecialtyMatchCache.size > 25000) advertisedSpecialtyMatchCache.clear();
    advertisedSpecialtyMatchCache.set(key, flags);
  }
  return flags[need];
}

function hasPsychiatristBaselineMatch(provider, need) {
  if (provider.type !== "psychiatrist") return false;
  const knownTerms = psychiatristBaselineTermsByNeed[need];
  if (!knownTerms) {
    return (provider.baselineScope || []).join(" ").toLowerCase().includes(need);
  }
  const key = providerCacheKey(provider);
  let flags = psychiatristBaselineMatchCache.get(key);
  if (flags === undefined) {
    const scope = (provider.baselineScope || []).join(" ").toLowerCase();
    flags = {
      depression: psychiatristBaselineTermsByNeed.depression.some((term) => scope.includes(term)),
      anxiety: psychiatristBaselineTermsByNeed.anxiety.some((term) => scope.includes(term)),
      trauma: psychiatristBaselineTermsByNeed.trauma.some((term) => scope.includes(term)),
      addiction: psychiatristBaselineTermsByNeed.addiction.some((term) => scope.includes(term)),
      work: psychiatristBaselineTermsByNeed.work.some((term) => scope.includes(term)),
      grief: psychiatristBaselineTermsByNeed.grief.some((term) => scope.includes(term)),
      assessment: psychiatristBaselineTermsByNeed.assessment.some((term) => scope.includes(term))
    };
    if (psychiatristBaselineMatchCache.size > 25000) psychiatristBaselineMatchCache.clear();
    psychiatristBaselineMatchCache.set(key, flags);
  }
  return flags[need];
}

function providerSourcePath(provider) {
  try {
    return new URL(provider.source || provider.website || "").pathname.toLowerCase();
  } catch {
    return "";
  }
}

const needScopeCache = new Map();

function providerNeedScope(provider) {
  if (Array.isArray(provider.needScope) && provider.needScope.length) {
    return [...new Set(provider.needScope.filter((need) => scopedNeedLabels[need]))];
  }

  const key = providerCacheKey(provider);
  const cached = needScopeCache.get(key);
  if (cached !== undefined) return cached;

  const tags = provider.tags || [];
  const text = profileText(provider);
  const scopes = [];
  const hasBroadNeed = broadNeedTags.some((tag) => tags.includes(tag));
  const sexualHarmOnly = !hasBroadNeed
    && (tags.includes("sexual-harm")
      || tags.includes("sensitive-claims")
      || providerSourcePath(provider).includes("/sexual-harm/")
      || /rape|sexual abuse|sexual harm|sensitive claims/i.test(text));
  const addictionOnly = (provider.type === "addiction"
      || (provider.type === "helpline" && tags.includes("addiction"))
      || tags.includes("gambling"))
    && !["depression", "anxiety", "trauma", "work"].some((tag) => tags.includes(tag));
  const rehabWorkOnly = provider.type === "psychologist"
    && tags.includes("rehabilitation")
    && ["acc", "concussion", "pain", "return-to-work", "vocational"].some((tag) => tags.includes(tag))
    && !["depression", "anxiety", "trauma", "addiction", "relationships", "grief"].some((tag) => tags.includes(tag));

  if (sexualHarmOnly) scopes.push("trauma");
  if (addictionOnly) scopes.push("addiction");
  if (rehabWorkOnly) scopes.push("work");
  const computed = [...new Set(scopes)];
  if (needScopeCache.size > 25000) needScopeCache.clear();
  needScopeCache.set(key, computed);
  return computed;
}

function providerMatchesSelectedNeeds(provider, needs = checkedValues("need")) {
  const scope = providerNeedScope(provider);
  return !scope.length || !needs.length || scope.some((need) => needs.includes(need));
}

function providerNeedScopeLabel(provider) {
  const scope = providerNeedScope(provider);
  return scope.map((need) => scopedNeedLabels[need]).filter(Boolean).join(" or ");
}

function providerSpecialties(provider) {
  if (Array.isArray(provider.advertisedSpecialties) && provider.advertisedSpecialties.length) {
    const sourceBacked = sourceBackedAdvertisedSpecialties(provider);
    if (sourceBacked.length) return sourceBacked.slice(0, 6).join(", ");
    if (provider.type === "psychiatrist") return "";
  }

  if (Array.isArray(provider.specialties) && provider.specialties.length) {
    return provider.specialties.slice(0, 6).join(", ");
  }

  const fit = provider.fit || "";
  const match = fit.match(/(?:specialt(?:y|ies)|special interests?) (?:including|include)\s+(.+?)(?:\.|$)/i);
  if (match) return match[1];

  if (provider.type === "psychiatrist") return "";

  const specialtyTags = (provider.tags || [])
    .filter((tag) => ![
      provider.type,
      "fit",
      "clinical-psychologist",
      "primary-care",
      "telehealth",
      "online",
      "national",
      "directory",
      "cost",
      "free",
      "funded",
      "maori",
      "pasifika",
      "asian",
      "rainbow",
      "lgbtqia",
      "trauma-informed",
      "male",
      "female"
    ].includes(tag))
    .map((tag) => tag.replace(/-/g, " "));

  return specialtyTags.slice(0, 6).join(", ");
}

function providerSpecialtyLabel(provider) {
  return provider.type === "psychiatrist" ? "Listed interests" : "Specialties";
}

function psychiatristBaselineNote(provider) {
  if (provider.type !== "psychiatrist") return "";
  if (!Array.isArray(provider.baselineScope) || !provider.baselineScope.length) return "";
  return "As a psychiatrist, they may be able to assess and treat a broad range of mental health conditions. Listed interests are separate from this baseline medical-specialist scope.";
}

function providerPatientGroups(provider) {
  if (Array.isArray(provider.patientGroups) && provider.patientGroups.length) {
    return provider.patientGroups.slice(0, 6).join(", ");
  }

  const match = (provider.fit || "").match(/Patient groups listed include\s+(.+?)(?:\.|$)/i);
  return match ? match[1] : "";
}

function isDirectoryLike(provider) {
  return provider.type === "directory" || provider.tags?.includes("directory");
}

function isDirectContact(provider) {
  return !isDirectoryLike(provider) && Boolean(provider.phone || provider.text || provider.email || provider.website);
}

function providerMatchesSelectedType(provider, type, directoryFallback = false) {
  const directory = isDirectoryLike(provider);
  const tags = provider.tags || [];

  if (type === "all") return true;
  if (type === "directory") return directory;

  if (directory) {
    if (!directoryFallback) return false;
    return tags.includes(type)
      || (type === "counsellor" && tags.includes("therapy"))
      || ((type === "mens-centre" || type === "womens-centre") && (tags.includes("family") || tags.includes("counsellor") || tags.includes("therapy")))
      || (type === "helpline" && (tags.includes("helpline") || tags.includes("family")));
  }

  return provider.type === type
    || (type === "counsellor" && (provider.type === "mens-centre" || provider.type === "womens-centre"))
    || (type === "psychiatrist" && tags.includes("psychiatry-service"))
    || (type === "addiction" && tags.includes("addiction"));
}

function selectedContactType() {
  const preference = contactPreference.value;
  if (preference === "therapist") return "counsellor";
  if (preference === "unsure") return "all";
  return preference;
}

const ageProfileCache = new Map();

function providerAgeProfile(provider) {
  const key = providerCacheKey(provider);
  const cached = ageProfileCache.get(key);
  if (cached !== undefined) return cached;

  const ageGroups = Array.isArray(provider.ageGroups) ? provider.ageGroups : [];
  const patientGroups = Array.isArray(provider.patientGroups) ? provider.patientGroups : [];
  const tags = provider.tags || [];
  const combinedText = foldText([...ageGroups, ...patientGroups].join(" "));
  const fitText = foldText(`${combinedText} ${provider.fit || ""} ${provider.firstStep || ""}`);
  const nameText = foldText(provider.name || "");

  const allAges = /\ball ages\b/.test(combinedText);
  const hasGeneralAdultGroup = /\badults?\b|\bpakeke\b/.test(
    combinedText.replace(/\b(?:older|young)\s+adults?\b/g, "")
  );
  const hasChildGroup = /\b(?:child|children|tamariki|infant)\b/.test(combinedText);
  const hasAdolescentGroup = /\b(?:adolescent|teen|rangatahi|youth|young adult)\b/.test(combinedText);
  const hasOlderGroup = /\b(?:older adults?|older people|older persons?|kaumatua|senior)\b|65\+|60\+/.test(combinedText)
    || tags.includes("older-adult")
    || /\bolder (?:people|persons|adults)\b|\bmhsop\b/.test(nameText);

  const isOlderOnly = hasOlderGroup && !hasGeneralAdultGroup && !hasChildGroup && !hasAdolescentGroup
    && !tags.includes("adult") && !tags.includes("youth") && !tags.includes("children");
  const minOlder = isOlderOnly ? (/60\+|aged?\s*60/.test(fitText) ? 60 : 65) : 0;

  const isYouthOnlyService = provider.type === "youth"
    || /\byouth one stop\b|\byoss\b|\bcamhs\b|\bicamhs\b|\bcafs\b/.test(nameText)
    || (!hasGeneralAdultGroup && !hasOlderGroup && /\byoung people\b|\byouth\b|\badolescent/.test(combinedText));

  let explicitRange = null;
  let explicitMinAge = null;
  let explicitMaxAge = null;
  if (!hasGeneralAdultGroup && !hasOlderGroup) {
    const rangeMatch = `${combinedText} ${fitText}`.match(/\b(?:aged?|ages|for)?\s*(\d{1,2})\s*(?:to|-)\s*(\d{1,2})\s*(?:years?|yr|year olds?)\b/);
    if (rangeMatch && (isYouthOnlyService || !ageGroups.length)) {
      const minAge = Number(rangeMatch[1]);
      const maxAge = Number(rangeMatch[2]);
      if (minAge < maxAge && maxAge <= 30) {
        explicitRange = [minAge, maxAge];
      }
    }
    if (!explicitRange) {
      const maxMatch = `${combinedText} ${fitText}`.match(/\b(?:up to|under)\s+(?:age\s+)?(\d{1,2})\b|\b(\d{1,2})\s+and\s+under\b/);
      if (maxMatch && isYouthOnlyService) {
        const cap = Number(maxMatch[1] || maxMatch[2]);
        if (cap > 0 && cap <= 30) explicitMaxAge = cap;
      }
    }
    if (!explicitRange && explicitMaxAge === null) {
      const minMatch = combinedText.match(/\b(?:aged?|ages)\s*(\d{1,2})\s*(?:and above|and over|\+)/);
      if (minMatch) explicitMinAge = Number(minMatch[1]);
    }
  }

  const emptyGroups = !ageGroups.length && !patientGroups.length;
  const allowsChild = /child|children|tamariki|under\s*13|0\s*-\s*12|5\s*years/.test(combinedText);
  const allowsAdolescent = /adolescent|teen|rangatahi|youth|young adult|\b13\b|\b14\b|\b15\b|\b16\b|\b17\b/.test(combinedText);
  const allowsAdult = hasGeneralAdultGroup || /\badult|\b18\b|\b18\+|\b60\b/.test(combinedText);
  const allowsOlder = hasOlderGroup || /\b65\b|60\+/.test(combinedText);
  const hasSpecificAge = allowsChild || allowsAdolescent || allowsAdult || allowsOlder;

  const profile = {
    allAges,
    isOlderOnly,
    minOlder,
    hasGeneralAdultGroup,
    hasOlderGroup,
    hasChildGroup,
    hasAdolescentGroup,
    isYouthOnlyService,
    explicitRange,
    explicitMinAge,
    explicitMaxAge,
    emptyGroups,
    allowsChild,
    allowsAdolescent,
    allowsAdult,
    allowsOlder,
    hasSpecificAge
  };
  if (ageProfileCache.size > 25000) ageProfileCache.clear();
  ageProfileCache.set(key, profile);
  return profile;
}

function providerMatchesAgeValue(provider, age) {
  if (!age) return true;
  const profile = providerAgeProfile(provider);
  if (profile.allAges) return true;

  // Older-adult-only services must not match younger adults.
  if (profile.isOlderOnly) return age >= profile.minOlder;

  // Enforce explicit numeric age bands on youth or single-band services.
  if (!profile.hasGeneralAdultGroup && !profile.hasOlderGroup) {
    if (profile.explicitRange) {
      return age >= profile.explicitRange[0] && age <= profile.explicitRange[1];
    }
    if (profile.explicitMaxAge !== null) {
      return age <= profile.explicitMaxAge;
    }
    if (profile.explicitMinAge !== null) return age >= profile.explicitMinAge;
    if (profile.isYouthOnlyService) {
      if (profile.hasChildGroup && !profile.hasAdolescentGroup) return age < 13;
      if (age > 25) return false;
      if (profile.hasChildGroup && age < 13) return true;
      return age <= 25;
    }
  }

  if (profile.emptyGroups) return true;
  if (!profile.hasSpecificAge) return true;
  if (age < 13) return profile.allowsChild;
  if (age < 18) return profile.allowsAdolescent || profile.allowsChild;
  if (age < 25) return profile.allowsAdult || profile.allowsAdolescent;
  if (age < 65) return profile.allowsAdult;
  return profile.allowsOlder || profile.allowsAdult;
}

function providerMatchesAge(provider) {
  const age = Number(document.querySelector("#age").value || 0);
  return providerMatchesAgeValue(provider, age);
}

const specificNeedSet = new Set(["trauma", "addiction", "assessment", "grief"]);

function optInPreferenceAllowed(provider, allowedPreferences) {
  const tags = provider.tags;
  if (!tags || !tags.length) return true;
  let hasOptIn = false;
  for (let i = 0; i < tags.length; i += 1) {
    const tag = tags[i];
    if (optInPreferenceTags.includes(tag)) {
      hasOptIn = true;
      if (allowedPreferences.includes(tag)) return true;
    }
  }
  return !hasOptIn;
}

function currentProfileContext() {
  const preferences = checkedValues("preference");
  return {
    location: matchedRegion || "",
    identity: document.querySelector("#identity")?.value || "",
    age: Number(document.querySelector("#age").value || 0),
    needs: checkedValues("need"),
    barriers: checkedValues("barrier"),
    preferences,
    preferenceType: selectedContactType(),
    wantsTelehealth: preferences.includes("telehealth"),
    selectedSupportPrefs: selectedSupportPreferences(preferences)
  };
}

function providerMatchesProfileWithContext(provider, ctx, { ignoreNeedScopePenalty = false } = {}) {
  const { location, identity, age, needs, barriers, preferences, preferenceType, wantsTelehealth, selectedSupportPrefs } = ctx;
  const tags = provider.tags || [];
  const distance = distanceToProvider(provider);
  const telehealth = isTelehealthProvider(provider);
  const needScopedMatch = ignoreNeedScopePenalty || providerMatchesSelectedNeeds(provider, needs);

  let score = providerAvailabilityScore(provider)
    + (preferenceType === "psychiatrist" ? providerReferralScore(provider) : 0)
    + providerVerificationScore(provider);
  if (!needScopedMatch) score -= 80;
  if (hasNationalServiceReach(provider)) score += wantsTelehealth ? 4 : (barriers.includes("transport") ? 2 : 0);
  if (!wantsTelehealth && provider.region === location) score += 5;
  if (!wantsTelehealth && distance !== null) {
    if (distance <= 5) score += telehealth ? 2 : 8;
    else if (distance <= 15) score += telehealth ? 1 : 6;
    else if (distance <= 40) score += telehealth ? 0 : 4;
    else if (distance <= 100) score += telehealth ? -1 : 1;
    else if (!telehealth) score -= 4;
  }
  if (preferenceType !== "all" && provider.type === preferenceType) score += 6;
  if (identity === "male" && (provider.type === "mens-centre" || tags.includes("male"))) score += provider.type === "mens-centre" ? 4 : 2;
  if (identity === "female" && (provider.type === "womens-centre" || tags.includes("female") || tags.includes("women"))) score += provider.type === "womens-centre" ? 4 : 2;
  for (let i = 0; i < needs.length; i += 1) {
    const need = needs[i];
    const isSpecific = specificNeedSet.has(need);
    if (tags.includes(need)) score += provider.type === "psychiatrist" ? 2 : (isSpecific ? 6 : 4);
    if (hasAdvertisedSpecialtyMatch(provider, need)) {
      score += provider.type === "psychiatrist" ? 8 : (isSpecific ? 7 : 6);
    } else if (hasPsychiatristBaselineMatch(provider, need)) {
      score += 1;
    }
  }
  if (provider.type === "helpline" && tags.includes("addiction")) {
    if (tags.includes("alcohol") && tags.includes("drug")) score += 3;
    if (tags.includes("meth")) score -= 2;
  }
  if (age > 0 && age <= 24) {
    if (provider.type === "youth") score += 10;
    if (tags.includes("youth") || tags.includes("rangatahi")) score += 4;
  } else if (age >= 65) {
    if (tags.includes("older-adult") || tags.includes("kaumatua") || providerAgeProfile(provider).allowsOlder) {
      if (tags.includes("older-adult") || tags.includes("kaumatua") || /older adults/i.test((provider.ageGroups || []).join(" "))) {
        score += 6;
      }
    }
  }
  for (let i = 0; i < barriers.length; i += 1) {
    if (tags.includes(barriers[i])) score += 1;
  }
  if (barriers.includes("cost") && isFreeOrPubliclyFundedProvider(provider, needs)) {
    score += 6;
  }
  if (telehealth) {
    if (wantsTelehealth) score += 30;
    else score += barriers.includes("transport") ? -2 : -14;
  } else if (wantsTelehealth) {
    score -= 18;
  }
  const matchedSupportPreferences = supportPreferenceMatches(provider, preferences);
  if (selectedSupportPrefs.length) {
    score += matchedSupportPreferences.length * 12;
    if (!matchedSupportPreferences.length) score -= 4;
  }
  if (hasProviderGenderConflict(provider, preferences)) score -= 30;
  for (let i = 0; i < preferences.length; i += 1) {
    const preferenceTag = preferenceTagFor(preferences[i]);
    if (!matchablePreferenceTags.includes(preferenceTag) && tags.includes(preferenceTag)) score += 2;
  }
  if (provider.email) score += 2;
  if (provider.phone || provider.text) score += 2;
  if (provider.website) score += 1;
  return score;
}

function providerMatchesProfile(provider) {
  return providerMatchesProfileWithContext(provider, currentProfileContext());
}

function providerSortValueWithContext(provider, ctx) {
  const { needs, preferences, location, wantsTelehealth } = ctx;
  let advertisedMatches = 0;
  let baselineMatches = 0;
  for (let i = 0; i < needs.length; i += 1) {
    const need = needs[i];
    if (hasAdvertisedSpecialtyMatch(provider, need)) advertisedMatches += 1;
    else if (hasPsychiatristBaselineMatch(provider, need)) baselineMatches += 1;
  }
  const directContacts = (provider.email ? 1 : 0) + (provider.phone ? 1 : 0) + (provider.text ? 1 : 0);
  const distance = wantsTelehealth ? Infinity : distanceToProvider(provider);
  const telehealth = isTelehealthProvider(provider);
  return {
    preferenceMatches: supportPreferenceMatches(provider, preferences).length,
    availabilityTier: providerAvailabilitySortTier(provider),
    referralTier: providerReferralSortTier(provider),
    telehealthMatch: wantsTelehealth && telehealth ? 1 : 0,
    specialtyMatches: advertisedMatches * 3 + baselineMatches,
    directContacts,
    isLocal: !wantsTelehealth && provider.region === location ? 1 : 0,
    isTelehealth: telehealth ? 1 : 0,
    distance: distance === null ? Infinity : distance
  };
}

function providerSortValue(provider) {
  return providerSortValueWithContext(provider, currentProfileContext());
}

function compareSortValues(a, b, aSort, bSort) {
  return bSort.preferenceMatches - aSort.preferenceMatches
    || bSort.availabilityTier - aSort.availabilityTier
    || bSort.referralTier - aSort.referralTier
    || bSort.telehealthMatch - aSort.telehealthMatch
    || bSort.specialtyMatches - aSort.specialtyMatches
    || bSort.isLocal - aSort.isLocal
    || aSort.isTelehealth - bSort.isTelehealth
    || aSort.distance - bSort.distance
    || bSort.directContacts - aSort.directContacts
    || a.name.localeCompare(b.name);
}

function compareProviders(a, b) {
  if (Boolean(a.outOfAreaMatch) !== Boolean(b.outOfAreaMatch)) return a.outOfAreaMatch ? 1 : -1;
  if (b.score !== a.score) return b.score - a.score;
  return compareSortValues(a, b, providerSortValue(a), providerSortValue(b));
}

function sortScoredProviders(list, ctx) {
  if (list.length <= 1) return list;
  const sortCache = new WeakMap();
  const getSort = (item) => {
    let value = sortCache.get(item);
    if (!value) {
      value = providerSortValueWithContext(item, ctx);
      sortCache.set(item, value);
    }
    return value;
  };
  return list.sort((a, b) => {
    if (Boolean(a.outOfAreaMatch) !== Boolean(b.outOfAreaMatch)) return a.outOfAreaMatch ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    return compareSortValues(a, b, getSort(a), getSort(b));
  });
}

function cloneScoredProvider(provider, score, extra) {
  const clone = extra ? { ...provider, score, ...extra } : { ...provider, score };
  const key = providerCacheKey(provider);
  if (key) providerKeyObjectCache.set(clone, key);
  const coords = providerCoordsCache.get(provider);
  if (coords !== undefined) providerCoordsCache.set(clone, coords);
  return clone;
}

function ruralRegionalFallbackCandidates(type, maxKm = 90) {
  if (!userCoords || !["gp", "counsellor", "psychologist", "psychiatrist"].includes(type)) return [];
  const ctx = currentProfileContext();
  const { needs, preferences, location, identity, age } = ctx;
  const eligible = (limitKm, requireSameRegion = false) => providers
    .filter((provider) => {
      if (!providerIsPubliclyEligible(provider)) return false;
      if (!providerMatchesSelectedType(provider, type)) return false;
      if (requireSameRegion && location && provider.region !== location) return false;
      if (provider.tags?.includes("crisis")) return false;
      if (isDirectoryLike(provider) || !isDirectContact(provider)) return false;
      if (isUnavailableForFirstRecommendations(provider)) return false;
      const distance = distanceToProvider(provider);
      if (distance === null || distance <= localInPersonDistanceCapKm || distance > limitKm) return false;
      if (!optInPreferenceAllowed(provider, preferences)) return false;
      if (hasProviderGenderConflict(provider, preferences)) return false;
      if (!providerMatchesCentreCohort(provider, identity, { explicitType: type })) return false;
      if (!providerMatchesAgeValue(provider, age)) return false;
      return providerMatchesSelectedNeeds(provider, needs);
    })
    .map((provider) => cloneScoredProvider(
      provider,
      providerMatchesProfileWithContext(provider, ctx),
      { ruralExtendedDistance: true }
    ))
    .sort((a, b) => distanceToProvider(a) - distanceToProvider(b))
    .slice(0, 3);

  const nearby = eligible(maxKm, false);
  return nearby.length ? nearby : eligible(260, true);
}

function filteredProviders() {
  const query = providerSearch.value.trim();
  const type = providerType.value;
  const cost = providerCost.value;
  const ctx = currentProfileContext();
  const { location, identity, age, needs, preferences } = ctx;
  const effectivePreferences = query
    ? [...new Set([...preferences, ...queryImpliesOptInPreferences(query)])]
    : preferences;

  const matchesFor = ({ directoriesOnly = false, directoryFallback = false } = {}) => {
    const filtered = providers.filter((provider) => {
      if (!providerIsPubliclyEligible(provider)) return false;
      if (!providerMatchesSelectedType(provider, type, directoryFallback)) return false;
      const directory = isDirectoryLike(provider);
      const contactOk = directoriesOnly
        ? directory && Boolean(provider.website)
        : !directory && isDirectContact(provider);
      if (!contactOk) return false;
      if (provider.tags?.includes("crisis")) return false;
      if (!providerMatchesSelectedRegion(provider, location, preferences, query)) return false;
      if (!optInPreferenceAllowed(provider, effectivePreferences)) return false;
      if (hasProviderGenderConflict(provider, preferences)) return false;
      if (!providerMatchesCentreCohort(provider, identity, { explicitType: type, query })) return false;
      if (!providerMatchesAgeValue(provider, age)) return false;
      if (!query && !providerMatchesSelectedNeeds(provider, needs)) return false;

      if (cost !== "any") {
        const flags = providerCostFlags(provider);
        const isFree = needs.includes("trauma") ? flags.freeWithTrauma : flags.freeBase;
        const nonPrivateDirectory = directoriesOnly && flags.nonPrivateDir;
        const costOk = (cost === "free" && (isFree || nonPrivateDirectory))
          || (cost === "winz" && (isFree || flags.winzMatch || nonPrivateDirectory));
        if (!costOk) return false;
      }

      if (query && !queryMatchesProvider(query, providerSearchHaystack(provider))) return false;
      return true;
    });

    const scored = filtered.map((provider) => {
      const inSelectedArea = query ? providerMatchesSelectedRegion(provider, location, preferences, "") : true;
      const queryBonus = query ? (inSelectedArea ? 25 : -15) : 0;
      return cloneScoredProvider(
        provider,
        providerMatchesProfileWithContext(provider, ctx, { ignoreNeedScopePenalty: Boolean(query) }) + queryBonus,
        { outOfAreaMatch: Boolean(query) && !inSelectedArea && !hasNationalServiceReach(provider) && !isTelehealthProvider(provider) }
      );
    });

    return sortScoredProviders(scored, ctx);
  };

  providerDirectoryFallbackActive = false;

  if (type === "directory") return matchesFor({ directoriesOnly: true, directoryFallback: true });

  const directMatches = matchesFor();
  if (directMatches.length) return directMatches;

  if (!query && userCoords && ["gp", "counsellor", "psychologist", "psychiatrist"].includes(type)) {
    const ruralMatches = ruralRegionalFallbackCandidates(type).filter((provider) => {
      if (cost === "free") return isFreeOrPubliclyFundedProvider(provider, needs);
      if (cost === "winz") return isFreeOrPubliclyFundedProvider(provider, needs) || providerCostFlags(provider).winzMatch;
      return true;
    });
    if (ruralMatches.length) return ruralMatches;
  }

  const directoryMatches = matchesFor({ directoriesOnly: true, directoryFallback: true });
  providerDirectoryFallbackActive = directoryMatches.length > 0;
  return directoryMatches;
}

function recommendationCandidates(type = "all", options = {}) {
  const ctx = currentProfileContext();
  const { location, identity, age, needs, preferences } = ctx;
  const includeUnavailable = Boolean(options.includeUnavailable);

  const filtered = providers.filter((provider) => {
    if (!providerIsPubliclyEligible(provider)) return false;
    const typeOk = type === "all"
      || provider.type === type
      || (type === "counsellor" && (provider.type === "mens-centre" || provider.type === "womens-centre"))
      || (type === "psychiatrist" && provider.tags?.includes("psychiatry-service"))
      || (type === "addiction" && provider.tags?.includes("addiction"));
    if (!typeOk) return false;
    if (!isDirectContact(provider)) return false;
    if (provider.tags?.includes("crisis")) return false;
    if (!includeUnavailable && isUnavailableForFirstRecommendations(provider)) return false;
    if (!providerMatchesSelectedRegion(provider, location, preferences)) return false;
    if (!optInPreferenceAllowed(provider, preferences)) return false;
    if (hasProviderGenderConflict(provider, preferences)) return false;
    if (!providerMatchesCentreCohort(provider, identity, { explicitType: type })) return false;
    if (!providerMatchesAgeValue(provider, age)) return false;
    return providerMatchesSelectedNeeds(provider, needs);
  });

  const scored = filtered.map((provider) =>
    cloneScoredProvider(provider, providerMatchesProfileWithContext(provider, ctx))
  );

  return sortScoredProviders(scored, ctx);
}

function providerTypeLabel(type) {
  return {
    gp: "GP / medical practice",
    counsellor: "Counsellor",
    psychologist: "Psychologist",
    psychiatrist: "Psychiatrist",
    helpline: "Helpline",
    "mens-centre": "Men's centre",
    "womens-centre": "Women's centre",
    youth: "Youth",
    addiction: "Addiction",
    directory: "Navigator",
    "public-service": "Public service"
  }[type] || type;
}

function providerTypeClass(type) {
  return String(type || "provider").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
}

function providerTypeIconAsset(type) {
  const icons = {
    gp: "assets/provider-icons/doctor.png",
    counsellor: "assets/provider-icons/counsellor-therapist.png",
    psychologist: "assets/provider-icons/psychologist.png",
    psychiatrist: "assets/provider-icons/psychiatrist.png",
    helpline: "assets/provider-icons/helpline.svg",
    "mens-centre": "assets/provider-icons/mens-centre.svg",
    "womens-centre": "assets/provider-icons/womens-centre.svg",
    youth: "assets/provider-icons/youth.svg",
    addiction: "assets/provider-icons/addiction.svg",
    directory: "assets/provider-icons/directory.svg",
    "public-service": "assets/provider-icons/public-mental-health.svg"
  };
  return icons[type] || "assets/provider-icons/counsellor-therapist.png";
}

function providerTypeBadge(provider) {
  const label = escapeHtml(providerTypeLabel(provider.type));
  const typeClass = safeClassToken(providerTypeClass(provider.type));
  const iconPath = escapeHtml(providerTypeIconAsset(provider.type));
  return `
    <span class="provider-type-badge provider-type-badge--${typeClass}" aria-label="${label}" title="${label}">
      <img src="${iconPath}" alt="" aria-hidden="true" loading="lazy" decoding="async" width="32" height="32">
      <span>${label}</span>
    </span>
  `;
}

function providerPrimaryName(provider) {
  return provider.clinicianName || provider.name;
}

function providerPracticeName(provider) {
  if (!provider.clinicianName) return "";
  const practice = provider.practiceName || provider.name;
  return practice && practice !== provider.clinicianName ? practice : "";
}

function providerDisplayLabel(provider) {
  const practice = providerPracticeName(provider);
  return practice ? `${providerPrimaryName(provider)} at ${practice}` : providerPrimaryName(provider);
}

function providerNameMarkup(provider) {
  const practice = providerPracticeName(provider);
  return `
    <h3>${escapeHtml(providerPrimaryName(provider))}</h3>
    ${practice ? `<p class="provider-practice">${escapeHtml(practice)}</p>` : ""}
  `;
}

function renderProviders() {
  if (!providers.length) {
    providerCount.textContent = providerLoadError || "Loading local provider database...";
    providerList.innerHTML = providerLoadError
      ? `
        <article class="provider-card provider-card--empty">
          <div>
            <h3>Provider database unavailable</h3>
            <p>The local provider list could not be loaded. Refresh the page, or use 1737 if you need to talk with someone now.</p>
            <p class="provider-detail"><strong>Immediate safety:</strong> call 111 if someone may be unsafe right now.</p>
          </div>
        </article>
      `
      : "";
    showMoreProviders.hidden = true;
    return;
  }

  const matches = filteredProviders();
  if (!matches.some((provider) => provider.id === selectedProviderId)) {
    selectedProviderId = matches[0]?.id || "";
  }
  if (contactProviderId && !matches.some((provider) => provider.id === contactProviderId)) {
    contactProviderId = "";
  }
  const visibleMatches = matches.slice(0, providerVisibleCount);
  providerCount.textContent = providerDirectoryFallbackActive
    ? `No direct contact options match these filters, so showing ${visibleMatches.length} of ${matches.length} directory options with websites.`
    : `Showing ${visibleMatches.length} of ${matches.length} contact options from the local database. Best matches are shown first.`;
  providerList.innerHTML = visibleMatches
    .map((provider) => {
      const isSelected = provider.id === selectedProviderId;
      const isContactSelected = isSelected && contactProviderId === provider.id;
      const directory = isDirectoryLike(provider);
      const helpline = provider.type === "helpline";
      const specialty = providerSpecialties(provider);
      const specialtyLabel = providerSpecialtyLabel(provider);
      const baselineNote = psychiatristBaselineNote(provider);
      const patientGroups = providerPatientGroups(provider);
      const distance = distanceToProvider(provider);
      const distanceLabel = providerDistanceLabel(provider, distance);
      const website = safeHref(provider.website);
      const booking = safeHref(provider.bookingUrl);
      const providerId = escapeHtml(provider.id);
      const providerRegion = escapeHtml(provider.region);
      const providerCity = escapeHtml(provider.city);
      const providerFit = escapeHtml(provider.fit);
      const providerFirstStep = escapeHtml(provider.firstStep);
      const providerCost = escapeHtml(provider.cost);
      const providerSpecialty = escapeHtml(specialty);
      const escapedSpecialtyLabel = escapeHtml(specialtyLabel);
      const providerBaselineNote = escapeHtml(baselineNote);
      const providerPatientGroup = escapeHtml(patientGroups);
      const providerDistance = escapeHtml(distanceLabel);
      const availabilityStatus = providerAvailabilityStatus(provider);
      const unavailable = isUnavailableForFirstRecommendations(provider);
      const availabilityNote = providerAvailabilityNote(provider, { compact: true });
      const referralNote = providerReferralNote(provider);
      const gpReferral = providerRequiresGpReferral(provider);
      const contact = [
        !directory && provider.phone ? `Phone ${escapeHtml(provider.phone)}` : "",
        !directory && provider.text ? `Text ${escapeHtml(provider.text)}` : "",
        !directory && provider.email ? escapeHtml(provider.email) : "",
        directory && website ? "Website directory" : ""
      ].filter(Boolean).join(" | ");
      const primaryAction = directory
        ? website
          ? `<a class="button button--primary" href="${escapeHtml(website)}"${externalLinkAttrs(website)}>Open directory</a>`
          : ""
        : helpline
          ? provider.phone
            ? `<a class="button button--primary" href="tel:${normalisePhone(provider.phone)}">Call</a>`
            : provider.text
              ? `<a class="button button--primary" href="sms:${normalisePhone(provider.text)}">Text</a>`
              : website
                ? `<a class="button button--primary" href="${escapeHtml(website)}"${externalLinkAttrs(website)}>Website</a>`
                : ""
        : unavailable
          ? provider.email
            ? `<button class="button button--primary select-provider" type="button" data-provider-id="${providerId}" aria-pressed="${isContactSelected ? "true" : "false"}">
                ${isContactSelected ? "Selected for message" : "Check availability first"}
              </button>`
            : provider.phone
              ? `<a class="button button--primary" href="tel:${normalisePhone(provider.phone)}">Call to check availability</a>`
              : website
                ? `<a class="button button--primary" href="${escapeHtml(website)}"${externalLinkAttrs(website)}>Check availability</a>`
                : ""
        : `<button class="button button--primary select-provider" type="button" data-provider-id="${providerId}" aria-pressed="${isContactSelected ? "true" : "false"}">
              ${isContactSelected ? "Selected for message" : gpReferral ? "Plan GP referral" : "Use this contact"}
            </button>`;
      const secondaryActions = directory
        ? ""
        : helpline
          ? `
            ${provider.phone && provider.text ? `<a class="button button--quiet" href="sms:${normalisePhone(provider.text)}">Text</a>` : ""}
            ${website ? `<a class="button button--quiet" href="${escapeHtml(website)}"${externalLinkAttrs(website)}>Website</a>` : ""}
          `
          : `
            ${provider.phone ? `<a class="button button--quiet" href="tel:${normalisePhone(provider.phone)}">Call</a>` : ""}
            ${provider.text ? `<a class="button button--quiet" href="sms:${normalisePhone(provider.text)}">Text</a>` : ""}
            ${booking ? `<a class="button button--quiet" href="${escapeHtml(booking)}"${externalLinkAttrs(booking)}>Book online</a>` : ""}
            ${website ? `<a class="button button--quiet" href="${escapeHtml(website)}"${externalLinkAttrs(website)}>${booking ? "Profile" : "Website"}</a>` : ""}
          `;

      return `
        <article class="provider-card provider-card--availability-${safeClassToken(availabilityStatus)} ${isSelected ? "selected" : ""}">
          <div class="provider-card__header">
            <div>
              ${providerNameMarkup(provider)}
              <p class="provider-meta${provider.outOfAreaMatch || provider.ruralExtendedDistance ? " provider-meta--out-of-area" : ""}">${providerRegion}${provider.city ? ` | ${providerCity}` : ""}${distanceLabel ? ` | ${providerDistance}` : ""}${provider.outOfAreaMatch ? " | Outside your selected area" : provider.ruralExtendedDistance ? " | Nearest listed outside 30 km" : ""}</p>
            </div>
            ${providerTypeBadge(provider)}
          </div>
          <div class="provider-card__body">
            <p>${providerFit}</p>
            ${specialty ? `<p class="provider-detail"><strong>${escapedSpecialtyLabel}:</strong> ${providerSpecialty}</p>` : ""}
            ${providerBaselineNote ? `<p class="provider-detail"><strong>Psychiatrist scope:</strong> ${providerBaselineNote}</p>` : ""}
            ${patientGroups ? `<p class="provider-detail"><strong>Patient groups:</strong> ${providerPatientGroup}</p>` : ""}
            <p class="provider-detail"><strong>First step:</strong> ${providerFirstStep}</p>
            ${referralNote ? `<p class="provider-detail referral-note"><strong>Referral:</strong> ${escapeHtml(referralNote)}</p>` : ""}
            <p class="provider-detail"><strong>Cost:</strong> ${providerCost}</p>
            <p class="provider-detail availability-note availability-note--${safeClassToken(availabilityStatus)}"><strong>Availability:</strong> ${escapeHtml(availabilityNote)}</p>
            ${contact ? `<p class="provider-detail"><strong>Contact:</strong> ${contact}</p>` : ""}
          </div>
          <div class="provider-actions">
            ${primaryAction}
            ${secondaryActions}
          </div>
        </article>
      `;
    })
    .join("");

  if (!visibleMatches.length) {
    const typeLabel = providerType.options[providerType.selectedIndex]?.textContent?.toLowerCase() || "contacts";
    const healthpointUrl = providerType.value === "gp"
      ? "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/"
      : links.healthpoint;
    providerList.innerHTML = `
      <article class="provider-card provider-card--empty">
        <div>
          <h3>No direct ${escapeHtml(typeLabel)} loaded for this area yet</h3>
          <p>We do not have a direct contact that matches these filters yet. Try another contact type, a nearby suburb, or remove the search text.</p>
          <p class="provider-detail"><strong>Still useful:</strong> choose one of the suggested first steps above, or use 1737 if you need to talk to someone now.</p>
          <div class="empty-actions">
            <button class="button button--quiet enable-telehealth-fallback" type="button">Include telehealth options</button>
            <a class="button button--quiet" href="${escapeHtml(healthpointUrl)}" target="_blank" rel="noopener noreferrer">Search Healthpoint</a>
          </div>
        </div>
      </article>
    `;
  }

  showMoreProviders.hidden = providerVisibleCount >= matches.length;
}

function clearProviderCaches() {
  searchHaystackCache.clear();
  foldedCostCache.clear();
  foldedCostAndTagsCache.clear();
  compiledQueryCache.clear();
  costFlagsCache.clear();
  availabilityTimestampCache.clear();
  profileTextCache.clear();
  advertisedSpecialtyCache.clear();
  advertisedSpecialtyMatchCache.clear();
  psychiatristBaselineMatchCache.clear();
  needScopeCache.clear();
  ageProfileCache.clear();
}

async function loadProviders() {
  try {
    providerLoadError = "";
    const response = await fetch("providers.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Provider database failed to load");
    providers = await response.json();
    clearProviderCaches();
    renderProviderUpdatedDate();
    const firstMatch = filteredProviders()[0];
    if (firstMatch) selectedProviderId = firstMatch.id;
    contactProviderId = "";
    render();
  } catch {
    providerLoadError = "Could not load the local provider database.";
    renderProviderUpdatedDate();
    renderProviders();
    renderContact();
  }
}

function distanceKm(a, b) {
  const toRad = (value) => value * Math.PI / 180;
  const radius = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const haversine = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

const providerCoordsCache = new WeakMap();

function providerCoords(provider) {
  if (provider && typeof provider === "object") {
    const cached = providerCoordsCache.get(provider);
    if (cached !== undefined) return cached;
    const lat = Number(provider.lat ?? provider.latitude);
    const lon = Number(provider.lon ?? provider.lng ?? provider.longitude);
    const coords = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
    providerCoordsCache.set(provider, coords);
    return coords;
  }
  return null;
}

function distanceToProvider(provider) {
  if (!userCoords) return null;
  const coords = providerCoords(provider);
  return coords ? distanceKm(userCoords, coords) : null;
}

function isTelehealthProvider(provider) {
  const tags = provider.tags || [];
  if (tags.includes("telehealth") || tags.includes("online")) return true;
  if (provider.onlineAvailable === true) return true;
  if (provider.type === "helpline") return true;
  if (provider.phoneSupport === true && (provider.region === "National" || ["helpline", "addiction", "youth"].includes(provider.type))) return true;
  return provider.region === "National"
    && ["addiction", "youth"].includes(provider.type)
    && Boolean(provider.phone || provider.text || tags.includes("online"));
}

function hasNationalServiceReach(provider) {
  if (provider.region !== "National") return false;
  if (isTelehealthProvider(provider)) return true;
  if (isDirectoryLike(provider)) return true;
  if (provider.type === "helpline") return true;

  return ["addiction", "public-service", "youth"].includes(provider.type)
    && Boolean(provider.phone || provider.text || provider.email || provider.website);
}

function providerMatchesSelectedRegion(provider, location, preferences = [], query = "") {
  if (query) return true;
  if (hasNationalServiceReach(provider)) return true;
  if (preferences.includes("telehealth") && isTelehealthProvider(provider)) return true;
  if (userCoords && distanceCappedLocalTypes.has(provider.type)) {
    const distance = distanceToProvider(provider);
    if (distance !== null) return distance <= localInPersonDistanceCapKm;
    return provider.region === location;
  }
  return provider.region === location;
}

function providerDistanceLabel(provider, distance = distanceToProvider(provider)) {
  if (isTelehealthProvider(provider) && (checkedValues("preference").includes("telehealth") || distance === null || distance > telehealthDistanceThresholdKm)) return "Telehealth provider";
  if (distance === null) return "";
  return `${distance.toFixed(1)} km away`;
}

function nearestRegionFromCoords(lat, lon) {
  return regionCentres
    .map((centre) => ({ ...centre, distance: distanceKm({ lat, lon }, centre) }))
    .sort((a, b) => a.distance - b.distance)[0]?.region || "";
}

async function reverseGeocodeRegion(lat, lon) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1200);

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", lat);
    url.searchParams.set("lon", lon);
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("zoom", "10");
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "Accept": "application/json" }
    });
    if (!response.ok) return "";
    const data = await response.json();
    const address = data.address || {};
    const candidates = [
      address.state,
      address.region,
      address.county,
      address.city,
      address.town,
      address.suburb
    ].filter(Boolean);
    for (const value of candidates) {
      const direct = regionAliases[foldText(value)];
      if (direct) return direct;
      const inferred = inferRegionFromText(value);
      if (inferred) return inferred;
    }
    return "";
  } catch {
    return "";
  } finally {
    clearTimeout(timeout);
  }
}

const compiledRegionAliasMatchers = Object.entries(regionAliases)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([alias, region]) => [
    new RegExp(`\\b${foldText(alias).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"),
    region
  ]);

function inferRegionFromText(value) {
  const text = foldText(value);
  const match = compiledRegionAliasMatchers.find(([pattern]) => pattern.test(text));
  return match?.[1] || "";
}

function regionFromAddressMatch(match) {
  const address = match?.address || {};
  const values = [
    address.state,
    address.region,
    address.county,
    address.city,
    address.town,
    address.village,
    address.suburb,
    match?.display_name
  ].filter(Boolean);

  for (const value of values) {
    const direct = regionAliases[foldText(value)];
    if (direct) return direct;
    const inferred = inferRegionFromText(value);
    if (inferred) return inferred;
  }

  return "";
}

function localityFromAddressMatch(match) {
  const address = match?.address || {};
  const raw = String(address.city || address.town || address.village || address.suburb || address.city_district || "").trim();
  if (!raw) return "";
  return raw.replace(/\s+City$/i, "").trim();
}

function addressSummary(match) {
  return String(match?.display_name || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 4)
    .join(", ");
}

function isNzAddressMatch(match) {
  const address = match?.address || {};
  return address.country_code === "nz" || /\bnew zealand\b/i.test(match?.display_name || "");
}

function addressSuggestionDetail(match) {
  const address = match?.address || {};
  return [
    address.suburb,
    address.city || address.town || address.village,
    address.state || address.region,
    "New Zealand"
  ].filter(Boolean)
    .filter((value, index, list) => list.indexOf(value) === index)
    .join(", ");
}

function fallbackMatchFromPlace(place) {
  return {
    display_name: `${place.name}, ${place.city}, ${place.region}, New Zealand`,
    lat: place.lat,
    lon: place.lon,
    address: {
      country_code: "nz",
      suburb: place.name === place.city ? "" : place.name,
      city: place.city,
      state: place.region,
      country: "New Zealand"
    }
  };
}

const precomputedLocalAddressEntries = [
  ...fallbackAddressPlaces.map(fallbackMatchFromPlace),
  ...regionCentres.map((centre) => fallbackMatchFromPlace({
    name: centre.region,
    city: centre.region,
    region: centre.region,
    lat: centre.lat,
    lon: centre.lon
  }))
].map((match) => ({
  match,
  foldedText: foldText(`${match.display_name} ${Object.values(match.address || {}).join(" ")}`)
}));

function localAddressMatches(query, limit = 5) {
  if (limit <= 0) return [];
  const terms = foldText(query).split(/\s+/).filter(Boolean);
  const results = [];
  for (let i = 0; i < precomputedLocalAddressEntries.length; i += 1) {
    const entry = precomputedLocalAddressEntries[i];
    if (terms.every((term) => entry.foldedText.includes(term))) {
      results.push(entry.match);
      if (results.length >= limit) break;
    }
  }
  return results;
}

async function fetchAddressMatches(query, limit = 5) {
  if (addressLookupController) addressLookupController.abort();
  const controller = new AbortController();
  addressLookupController = controller;
  let timedOut = false;
  let timeout;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "nz");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("dedupe", "1");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("q", query);

  try {
    const lookup = fetch(url.toString(), {
      signal: controller.signal,
      headers: { "Accept": "application/json" }
    });
    const timeoutError = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
        const error = new Error("Address lookup timed out");
        error.addressLookupTimedOut = true;
        reject(error);
      }, 1200);
    });
    lookup.catch(() => {});
    const response = await Promise.race([lookup, timeoutError]);
    if (!response.ok) throw new Error("Address lookup failed");
    const matches = await response.json();
    return matches.filter(isNzAddressMatch);
  } catch (error) {
    if (timedOut) error.addressLookupTimedOut = true;
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function renderAddressSuggestions(matches) {
  activeAddressSuggestionIndex = -1;
  addressInput.setAttribute("aria-expanded", matches.length ? "true" : "false");
  addressInput.removeAttribute("aria-activedescendant");
  addressSuggestions.hidden = !matches.length;
  addressSuggestions.innerHTML = matches
    .map((match, index) => {
      const summary = addressSummary(match);
      const detail = addressSuggestionDetail(match);
      const showDetail = detail && detail.toLowerCase() !== summary.toLowerCase();
      return `
        <button
          class="address-suggestion"
          id="address-suggestion-${index}"
          type="button"
          role="option"
          aria-selected="false"
          data-address-index="${index}"
        >
          <span class="address-suggestion__title">${escapeHtml(summary)}</span>
          ${showDetail ? `<span class="address-suggestion__meta">${escapeHtml(detail)}</span>` : ""}
        </button>
      `;
    })
    .join("");
}

function setActiveAddressSuggestion(index) {
  if (!addressSuggestionMatches.length) return;
  activeAddressSuggestionIndex = (index + addressSuggestionMatches.length) % addressSuggestionMatches.length;
  addressInput.setAttribute("aria-activedescendant", `address-suggestion-${activeAddressSuggestionIndex}`);

  [...addressSuggestions.querySelectorAll(".address-suggestion")].forEach((button, buttonIndex) => {
    button.setAttribute("aria-selected", buttonIndex === activeAddressSuggestionIndex ? "true" : "false");
    if (buttonIndex === activeAddressSuggestionIndex) button.scrollIntoView({ block: "nearest" });
  });
}

function hideAddressSuggestions() {
  activeAddressSuggestionIndex = -1;
  addressSuggestions.hidden = true;
  addressSuggestions.innerHTML = "";
  addressInput.setAttribute("aria-expanded", "false");
  addressInput.removeAttribute("aria-activedescendant");
}

async function updateAddressSuggestions(query, token) {
  if (query.length < 3) {
    addressSuggestionMatches = [];
    hideAddressSuggestions();
    return;
  }

  try {
    let usedFallback = false;
    let matches = await fetchAddressMatches(query, 5);
    if (!matches.length) {
      matches = localAddressMatches(query, 5);
      usedFallback = matches.length > 0;
    }
    if (token !== addressLookupToken || addressInput.value.trim() !== query) return;
    addressSuggestionMatches = matches;
    renderAddressSuggestions(matches);
    if (matches.length) {
      addressStatus.textContent = usedFallback
        ? "Showing New Zealand place matches. Choose one to use it."
        : "New Zealand matches found. Choose one to use it.";
    } else {
      addressStatus.textContent = "No New Zealand matches yet. Try a suburb, town, or fuller address.";
    }
  } catch (error) {
    if (error.name === "AbortError" && !error.addressLookupTimedOut) return;
    const matches = localAddressMatches(query, 5);
    if (token !== addressLookupToken || addressInput.value.trim() !== query) return;
    addressSuggestionMatches = matches;
    renderAddressSuggestions(matches);
    if (matches.length) {
      addressStatus.textContent = "Showing New Zealand place matches. Choose one to use it.";
    } else {
      addressStatus.textContent = "Address suggestions did not load. Keep typing a suburb, town, or city.";
    }
  }
}

async function applyAddressMatch(match, statusPrefix = "Using distance from") {
  const lat = Number(match.lat);
  const lon = Number(match.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Address match missing coordinates");

  const token = ++addressLookupToken;
  addressApplyInFlight = true;
  try {
    const resolvedRegion = regionFromAddressMatch(match)
      || await reverseGeocodeRegion(lat, lon)
      || nearestRegionFromCoords(lat, lon);
    if (token !== addressLookupToken) return;

    userCoords = { lat, lon };
    matchedRegion = resolvedRegion;
    matchedLocality = localityFromAddressMatch(match);
    addressInput.value = addressSummary(match);
    addressStatus.textContent = resolvedRegion
      ? `${statusPrefix} ${addressInput.value}.`
      : `Using distance from ${addressInput.value}.`;
    hideAddressSuggestions();
    render();
  } finally {
    if (token === addressLookupToken) addressApplyInFlight = false;
  }
}

function buildPaths() {
  const age = Number(document.querySelector("#age").value || 0);
  const identity = document.querySelector("#identity").value;
  const needs = checkedValues("need");
  const barriers = checkedValues("barrier");
  const preferences = checkedValues("preference");
  const location = matchedRegion || "your area";
  const profileLocation = preferences.includes("telehealth") && !matchedRegion
    ? "looking for telehealth care"
    : `in ${location}`;
  const paths = [];

  const needText = needs.length ? labelledList(needs, needLabels) : "general wellbeing support";
  const barrierText = barriers.length ? `Main barriers: ${labelledList(barriers, barrierLabels)}.` : "No major barriers selected.";
  const preferenceText = preferences.length ? ` Preferences: ${labelledList(preferences, preferenceLabels)}.` : "";
  profileLine.textContent = `${age || "Adult"} ${profileLocation}: ${needText}. ${barrierText}${preferenceText}`;

  addPath(paths, {
    title: "Book a GP or nurse appointment",
    body: "Ask for a mental health plan, medication discussion if relevant, referral options, and whether the practice has free Access and Choice support such as a Health Improvement Practitioner, health coach, or community support worker.",
    action: "Read about Access and Choice",
    href: links.accessChoice
  });

  if (barriers.includes("cost")) {
    addPath(paths, {
      tone: "funding",
      title: "Ask about WINZ counselling funding",
      body: "If the condition is likely to last at least 6 months and counselling costs are ongoing, Work and Income may help through Disability Allowance. Ask whether the counsellor is a recognised provider and can complete the Disability Certificate - Counselling form.",
      action: "WINZ counselling help",
      href: links.winz
    });
  }

  if (needs.includes("trauma")) {
    addPath(paths, {
      tone: "funding",
      title: "Check ACC Sensitive Claims",
      body: "For distress connected to sexual abuse or assault, ACC Sensitive Claims can provide fully funded support, treatment, and assessment. A registered provider can help start the process.",
      action: "ACC Sensitive Claims",
      href: links.acc
    });
  }

  if (needs.includes("addiction")) {
    addPath(paths, {
      title: "Addiction and mental health support",
      body: "If alcohol, drugs, or gambling are part of the picture, start with a direct addiction service where one fits. If local options are thin, dedicated addiction helplines can talk now and help locate treatment.",
      action: "Show addiction contacts",
      href: "#providerList"
    });
  }

  if (needs.includes("grief")) {
    addPath(paths, {
      title: "Grief, loss, or relationship support",
      body: "Counsellors and therapists are often the most accessible starting point for bereavement, separation, whanau stress, or relationship strain. Ask whether they work with individuals, couples, or families.",
      action: "Show grief and relationship contacts",
      href: "#providerList"
    });
  }

  if (needs.includes("assessment")) {
    addPath(paths, {
      title: "Ask about ADHD, autism, or diagnostic assessment",
      body: "Diagnostic assessments are usually offered by psychologists or psychiatrists. Ask about wait times, fees, whether a GP referral is needed, and whether medication review is included.",
      action: "Search assessment options",
      href: "#providerList"
    });
  }

  const wantsFemaleProvider = preferences.includes("female-provider") && !preferences.includes("male-provider");
  const wantsMaleProvider = preferences.includes("male-provider") && !preferences.includes("female-provider");
  if (identity === "male" && !wantsFemaleProvider && isChristchurchMensSupportRelevant(location)) {
    addPath(paths, {
      tone: "local",
      title: "Try Canterbury Men's Centre",
      body: "For men in Christchurch or Canterbury, this can be a lower-pressure front door for a free first assessment, counselling pathways, peer support, and practical navigation.",
      action: "Canterbury Men's Centre",
      href: links.canMen
    });
  } else if (identity === "male" && !wantsFemaleProvider && hasRegionalMensCentre(location, needs)) {
    addPath(paths, {
      tone: "local",
      title: "Try a local men's centre",
      body: "Men's support centres in your region offer a practical, lower-pressure front door for counselling, assessments, groups, and service navigation.",
      action: "Show local men's centres",
      href: "#providerList"
    });
  } else if (identity === "male" && !wantsFemaleProvider) {
    addPath(paths, {
      tone: "local",
      title: "Look for a male-friendly first contact",
      body: "If talking to someone feels hard, choose a GP, 1737, a local counselling service, or a men's support option in your region. Ask directly whether they work often with men and whether the first contact can be low pressure.",
      action: "Search local services",
      href: links.healthpoint
    });
  } else if (identity === "female" && !wantsMaleProvider && isChristchurchWomensSupportRelevant(location)) {
    addPath(paths, {
      tone: "local",
      title: "Try Christchurch Women's Centre",
      body: "For wahine in Christchurch or Canterbury, and non-binary people comfortable in women's spaces, this offers free Help in a Hurry drop-in support, low-cost counselling, groups, and service navigation.",
      action: "Christchurch Women's Centre",
      href: links.chchWomen
    });
  } else if (identity === "female" && !wantsMaleProvider && hasRegionalWomensCentre(location, needs)) {
    addPath(paths, {
      tone: "local",
      title: "Try a local women's centre or collective",
      body: "Women's centres and health collectives in your region offer a lower-pressure women-centred space for drop-in support, low-cost counselling, groups, and practical service navigation.",
      action: "Show local women's centres",
      href: "#providerList"
    });
  } else if (identity === "female" && !wantsMaleProvider) {
    addPath(paths, {
      tone: "local",
      title: "Look for a women-centred first contact",
      body: "Choose a GP, 1737, a local counselling service, or a women's support organisation in your region. You can ask for a female practitioner, low-cost counselling options, or a lower-pressure first chat.",
      action: "Search local services",
      href: links.healthpoint
    });
  }

  if (barriers.includes("wait")) {
    addPath(paths, {
      title: "Use bridge support while waiting",
      body: "Ask services about cancellation lists and short appointments. Use 1737 between appointments, and ask your GP for brief intervention or same-day wellbeing support.",
      action: "Health NZ help options",
      href: links.healthNz
    });
  }

  if (barriers.includes("transport")) {
    addPath(paths, {
      tone: "funding",
      title: "Reduce transport barriers",
      body: "Ask whether phone or video appointments are possible. If eligible, WINZ Disability Allowance can include transport costs for counselling.",
      action: "WINZ counselling help",
      href: links.winz
    });
  }

  if (barriers.includes("culture") || preferences.some((item) => ["maori", "pasifika", "asian", "rainbow", "trauma-informed"].includes(item))) {
    addPath(paths, {
      title: "Ask for a culturally safe fit",
      body: "You can ask for Maori, Pasifika, Asian, Rainbow, youth-friendly, trauma-informed, male, or female support. Fit matters, and changing provider is allowed.",
      action: "Find local services",
      href: links.healthpoint
    });
  }

  if (age > 0 && age < 25) {
    addPath(paths, {
      title: "Youth-friendly support may fit better",
      body: "For rangatahi and young adults, ask about Youthline, school or tertiary counselling, youth one-stop shops, and free digital tools such as Headstrong.",
      action: "Health NZ helplines",
      href: links.healthNz
    });
  }

  addPath(paths, {
    title: "Therapist, psychologist, or psychiatrist",
    body: "Counsellors and therapists are often the easiest talking-therapy route. Psychologists add specialist assessment and therapy. Psychiatrists are medical specialists for complex diagnosis, medication, high risk, or care that is not improving.",
    action: "Search Healthpoint",
    href: links.healthpoint
  });

  return paths;
}

function pathFilterOptions(paths) {
  const options = [
    { label: "All matches", type: "all" },
    { label: "GP or nurse", type: "gp" },
    { label: "Helpline now", type: "helpline" },
    { label: "Counsellor / therapist", type: "counsellor" },
    { label: "Psychologist", type: "psychologist" },
    { label: "Psychiatrist", type: "psychiatrist" },
    { label: "Public mental health", type: "public-service" }
  ];

  if (paths.some((path) => path.title.includes("ACC") || path.title.includes("trauma"))) {
    options.push({ label: "Trauma support", search: "trauma" });
  }

  if (paths.some((path) => path.title.includes("Addiction"))) {
    options.push({ label: "Addiction support", type: "addiction" });
  }

  if (paths.some((path) => path.title.includes("Grief"))) {
    options.push({ label: "Grief & relationships", search: "grief" });
  }

  if (paths.some((path) => path.title.includes("ADHD"))) {
    options.push({ label: "ADHD & assessment", search: "adhd" });
  }

  if (paths.some((path) => path.title.includes("Men's Centre") || path.title.includes("men's centre"))) {
    options.push({ label: "Men's centres", type: "mens-centre" });
  }

  if (paths.some((path) => path.title.includes("Women's Centre") || path.title.includes("women's centre"))) {
    options.push({ label: "Women's centres", type: "womens-centre" });
  }

  if (paths.some((path) => path.title.includes("Youth"))) {
    options.push({ label: "Youth support", type: "youth" });
  }

  return options;
}

function providerHeading(provider) {
  if (provider.type === "gp") return "Start with a GP or nurse";
  if (provider.type === "helpline" && provider.tags?.includes("addiction")) return "Use an addiction helpline";
  if (provider.type === "helpline") return "Talk to someone now";
  if (provider.type === "counsellor") return "Ask a counsellor or therapist";
  if (provider.type === "psychologist") return "Look for a psychologist";
  if (provider.type === "mens-centre") return "Use lower-pressure counselling support";
  if (provider.type === "womens-centre") return "Use lower-pressure women's support";
  if (provider.type === "public-service") return "Ask a funded public service";
  if (provider.type === "addiction") return "Use addiction and mental health support";
  if (provider.type === "youth") return "Use youth-friendly support";
  return "Use a service navigator";
}

function reasonForProvider(provider) {
  const age = Number(document.querySelector("#age").value || 0);
  const needs = checkedValues("need");
  const barriers = checkedValues("barrier");
  const preferences = checkedValues("preference");
  const reasons = [];
  const tags = provider.tags || [];
  const specialty = providerSpecialties(provider);
  const advertisedMatchedNeeds = needs.filter((need) => hasAdvertisedSpecialtyMatch(provider, need));
  const baselineMatchedNeeds = needs.filter((need) =>
    !hasAdvertisedSpecialtyMatch(provider, need) && hasPsychiatristBaselineMatch(provider, need)
  );
  const distance = distanceToProvider(provider);
  const distanceLabel = providerDistanceLabel(provider, distance);
  const needScopeLabel = providerNeedScopeLabel(provider);

  if (needScopeLabel) {
    reasons.push(`This service is specifically for ${needScopeLabel}, which matches what you selected.`);
  }

  if (providerExplicitlyAccepting(provider)) {
    reasons.push("Their public information says they are accepting new clients, but it is still worth confirming.");
  } else if (providerAvailabilityStatus(provider) === "waitlist") {
    reasons.push("They may have a waitlist, so ask about timing before putting energy into this option.");
  } else if (isUnavailableForFirstRecommendations(provider)) {
    reasons.push(providerAvailabilityNote(provider, { compact: true }));
  }

  if (provider.ruralExtendedDistance) {
    reasons.push("No closer clinic is loaded in our database for this town yet; check Healthpoint for a closer local practice.");
  }

  if (distanceLabel === "Telehealth provider") {
    reasons.push(preferences.includes("telehealth")
      ? "This matches your preference for phone or video appointments."
      : "Telehealth provider.");
  } else if (distanceLabel) {
    reasons.push(`This option is about ${distanceLabel.replace(" away", "")} from the address or suburb you entered.`);
  }

  if (provider.type === "gp") {
    reasons.push("A GP or nurse can turn this into a medical plan, referrals, medication options if wanted, and funded primary mental health support.");
    if (barriers.includes("cost")) reasons.push("Because cost is a barrier, ask about free Access and Choice support, Community Services Card fees, and WINZ paperwork.");
    if (barriers.includes("wait")) reasons.push("GP teams can sometimes offer brief same-week support while you wait for counselling.");
  }

  if (provider.type === "helpline") {
    reasons.push("This is useful when booking feels like too much: no enrolment, no diagnosis, and you can call or text first.");
    if (needs.includes("addiction") && tags.includes("addiction")) reasons.push("This is addiction-specific, so you do not have to frame alcohol, drug, or gambling harm as a general mental health issue.");
    if (needs.includes("anxiety")) reasons.push("For anxiety or overwhelm, a helpline can help you slow the next step down into one manageable action.");
    if (barriers.includes("privacy")) reasons.push("Text or phone support can feel more private than walking into a clinic.");
  }

  if (provider.type === "counsellor" || provider.type === "psychologist") {
    reasons.push("Talking therapy is a direct fit for depression, anxiety, trauma, stress, and patterns that are hard to shift alone.");
    if (specialty) reasons.push(`Their listed focus includes ${specialty}.`);
    if (advertisedMatchedNeeds.length) reasons.push(`That directly matches ${labelledList(advertisedMatchedNeeds, needLabels)} from your answers.`);
    if (barriers.includes("cost")) reasons.push("Ask before booking about WINZ Disability Allowance, ACC, EAP, funded places, or reduced-fee sessions.");
    if (preferences.length) reasons.push("Your preferences can be named in the first message so you do not have to explain them on the spot.");
  }

  if (provider.type === "psychiatrist" || tags.includes("psychiatry-service")) {
    reasons.push(tags.includes("psychiatry-service") && provider.type !== "psychiatrist"
      ? "This is a specialist mental-health service that can assess whether psychiatry or medication support is needed."
      : "A psychiatrist is a medical specialist, which can fit medication complexity, diagnosis questions, high risk, or care that has not improved.");
    if (providerRequiresGpReferral(provider)) {
      reasons.push("Their public information indicates a GP referral is needed, so the next practical step is booking with a GP.");
    } else if (providerReferralType(provider) === "self") {
      reasons.push("Their public information suggests self-referral or direct booking may be available.");
    } else {
      reasons.push("Referral requirements are not clear, so check before putting energy into a direct enquiry.");
    }
    if (provider.type === "psychiatrist") {
      reasons.push("As a psychiatrist, they may be able to assess and treat a broad range of mental health conditions; listed interests are separate from that baseline medical-specialist scope.");
    }
    if (specialty) reasons.push(`Their listed interests include ${specialty}.`);
    if (advertisedMatchedNeeds.length) reasons.push(`Those listed interests directly match ${labelledList(advertisedMatchedNeeds, needLabels)} from your answers.`);
    if (!advertisedMatchedNeeds.length && baselineMatchedNeeds.length) {
      reasons.push(`Your selected concern fits common psychiatric assessment or medication scope, but it is not listed as a special interest in this profile.`);
    }
  }

  if (provider.type === "womens-centre") {
    reasons.push("Women's centres and health collectives offer a supportive women-centred front door for drop-in navigation, community groups, and affordable counselling.");
  }

  if (provider.type === "mens-centre" || provider.type === "womens-centre" || provider.type === "helpline" || barriers.includes("privacy")) {
    reasons.push("This may feel less exposing if talking about mental health directly is hard, and it can still connect you into proper care.");
  }

  if (provider.type === "public-service") {
    reasons.push("Public services can be a better fit when you need funded support, navigation, or help coordinating several problems at once.");
  }

  if (provider.type === "addiction") {
    reasons.push("Addiction services are built for alcohol, drug, gambling, and mental health overlap, so you do not need to separate the issues first.");
  }

  if (provider.type === "youth" || (age > 0 && age < 25)) {
    reasons.push("Youth-friendly services can be easier to approach and are used to helping young adults start care.");
  }

  if (preferences.includes("maori") && tags.includes("maori")) reasons.push("This matches your preference for Maori or kaupapa Maori support.");
  if (preferences.includes("pasifika") && tags.includes("pasifika")) reasons.push("This matches your preference for Pasifika support.");
  if (preferences.includes("asian") && tags.includes("asian")) reasons.push("This matches your preference for Asian support.");
  if (preferences.includes("rainbow") && tags.includes("rainbow")) reasons.push("This matches your preference for Rainbow-affirming support.");
  if (preferences.includes("trauma-informed") && tags.includes("trauma-informed")) reasons.push("This matches your preference for trauma-informed support.");
  if (preferences.includes("telehealth") && isTelehealthProvider(provider) && distanceLabel !== "Telehealth provider") reasons.push("This matches your preference for phone or video appointments.");
  if (preferences.includes("female-provider") && providerGenderFor(provider) === "female") reasons.push("This matches your preference for a female provider.");
  if (preferences.includes("male-provider") && providerGenderFor(provider) === "male") reasons.push("This matches your preference for a male provider.");

  if (!reasons.length) {
    reasons.push("This option is available for your selected area and gives you a clear next contact step.");
  }

  return reasons.slice(0, 4);
}

function similarActionLabel(provider) {
  if (provider.type === "gp") return "Show similar GP options";
  if (provider.type === "helpline") return "Show similar helplines";
  if (provider.type === "psychologist") return "Show similar psychologists";
  if (provider.type === "counsellor") return "Show similar counsellors";
  if (provider.type === "mens-centre") return "Show similar counselling support";
  if (provider.type === "womens-centre") return "Show similar women's centres";
  return "Show similar contacts";
}

function addRecommendation(recommendations, provider, title) {
  if (!provider || recommendations.some((item) => item.provider.id === provider.id)) return;

  recommendations.push({
    provider,
    title: title || providerHeading(provider),
    similarAction: similarActionLabel(provider),
    reasons: reasonForProvider(provider)
  });
}

function hasSelectedPreferenceMatch(recommendations, preferences) {
  return selectedSupportPreferences(preferences).length > 0
    && recommendations.some((item) => supportPreferenceMatches(item.provider, preferences).length > 0);
}

function recommendationMatchesSelectedType(provider, type = selectedContactType()) {
  if (type === "all") return true;
  if (type === "counsellor") return provider.type === "counsellor" || provider.type === "mens-centre" || provider.type === "womens-centre";
  if (type === "addiction") return provider.type === "addiction" || provider.tags?.includes("addiction");
  if (type === "psychiatrist") return provider.type === "psychiatrist" || provider.tags?.includes("psychiatry-service");
  return provider.type === type;
}

function topRecommendations(recommendations, preferences) {
  const selected = selectedSupportPreferences(preferences);
  const selectedType = selectedContactType();
  const ranked = recommendations
    .map((item, index) => ({
      item,
      index,
      typeMatches: recommendationMatchesSelectedType(item.provider, selectedType) ? 1 : 0,
      preferenceMatches: supportPreferenceMatches(item.provider, preferences).length
    }))
    .sort((a, b) => {
      if (selectedType !== "all" && b.typeMatches !== a.typeMatches) return b.typeMatches - a.typeMatches;
      return b.preferenceMatches - a.preferenceMatches || a.index - b.index;
    });

  const top = ranked.slice(0, 3);
  if (selected.length && !top.some((entry) => entry.preferenceMatches > 0)) {
    const supportMatch = ranked.find((entry) => entry.preferenceMatches > 0);
    if (supportMatch) {
      top.splice(Math.min(2, top.length), 1, supportMatch);
    }
  }

  return [...new Map(top.map((entry) => [entry.item.provider.id, entry.item])).values()];
}

function exactPreferenceType() {
  const preference = selectedContactType();
  return ["gp", "psychologist", "psychiatrist"].includes(preference) ? preference : "";
}

function recommendedMoves() {
  let fallbackMatchesCache = null;
  const getFallbackMatches = () => {
    if (!fallbackMatchesCache) {
      const matches = recommendationCandidates();
      fallbackMatchesCache = matches.length ? matches : recommendationCandidates("all", { includeUnavailable: true });
    }
    return fallbackMatchesCache;
  };
  const preference = selectedContactType();
  const needs = checkedValues("need");
  const barriers = checkedValues("barrier");
  const preferences = checkedValues("preference");
  const identity = document.querySelector("#identity").value;
  const recommendations = [];
  const best = (predicate) => getFallbackMatches().find(predicate);
  const availablePreferredMatches = preference === "all" ? [] : recommendationCandidates(preference);
  const exactType = exactPreferenceType();
  const rawPreferredMatches = availablePreferredMatches.length
    ? availablePreferredMatches
    : preference === "all"
      ? []
      : recommendationCandidates(preference, { includeUnavailable: true });
  const preferredMatches = rawPreferredMatches.length
    ? rawPreferredMatches
    : (exactType && userCoords ? ruralRegionalFallbackCandidates(exactType) : []);
  const genderPreferredMatches = selectedProviderGenderPreference(preferences)
    ? preferredMatches.filter((provider) => providerMatchesSelectedGender(provider, preferences))
    : [];
  const preferredPathMatches = genderPreferredMatches.length ? genderPreferredMatches : preferredMatches;

  preferredPathMatches.slice(0, 3).forEach((provider, index) => {
    addRecommendation(
      recommendations,
      provider,
      provider.ruralExtendedDistance
        ? "Nearest listed option (outside 30 km)"
        : index === 0 ? "Your selected first step" : "Another good option"
    );
  });

  if (!exactType && selectedSupportPreferences(preferences).length && !hasSelectedPreferenceMatch(recommendations, preferences)) {
    addRecommendation(
      recommendations,
      best((provider) => supportPreferenceMatches(provider, preferences).length > 0),
      "Prioritise a safer fit"
    );
  }

  if (exactType && recommendations.length) return topRecommendations(recommendations, preferences);

  if (recommendations.length >= 3 && (!selectedSupportPreferences(preferences).length || hasSelectedPreferenceMatch(recommendations, preferences))) {
    return topRecommendations(recommendations, preferences);
  }

  const age = Number(document.querySelector("#age").value || 0);
  if (age > 0 && age <= 24) {
    addRecommendation(recommendations, best((provider) => provider.type === "youth"), "Use free youth-friendly support");
  }

  addRecommendation(recommendations, best((provider) => provider.type === "gp"), "Start with a GP or nurse");

  if (needs.includes("assessment")) {
    addRecommendation(
      recommendations,
      best((provider) => (provider.type === "psychologist" || provider.type === "psychiatrist") && hasAdvertisedSpecialtyMatch(provider, "assessment")),
      "Ask about diagnostic assessment"
    );
  }

  if (needs.includes("anxiety") || needs.includes("depression") || barriers.includes("privacy") || barriers.includes("wait") || (age > 0 && age < 25)) {
    addRecommendation(recommendations, best((provider) => provider.type === "helpline"), "Talk to someone before booking");
  }

  const wantsFemaleOnly = preferences.includes("female-provider") && !preferences.includes("male-provider");
  const wantsMaleOnly = preferences.includes("male-provider") && !preferences.includes("female-provider");
  if (identity === "male" && !wantsFemaleOnly && (contactPreference.value === "therapist" || contactPreference.value === "unsure")) {
    addRecommendation(recommendations, best((provider) => provider.type === "mens-centre" || provider.tags?.includes("male")), "Use lower-pressure counselling support");
  }

  if (identity === "female" && !wantsMaleOnly && (contactPreference.value === "therapist" || contactPreference.value === "unsure")) {
    addRecommendation(recommendations, best((provider) => provider.type === "womens-centre"), "Use lower-pressure women's support");
  }

  if (preferences.length || barriers.includes("culture")) {
    addRecommendation(
      recommendations,
      best((provider) => supportPreferenceMatches(provider, preferences).length > 0),
      "Prioritise a safer fit"
    );
  }

  if (needs.includes("trauma")) {
    addRecommendation(recommendations, best((provider) => provider.tags?.includes("trauma")), "Use trauma-informed support");
  }

  if (needs.includes("addiction")) {
    addRecommendation(recommendations, best((provider) => provider.type === "addiction" || provider.tags?.includes("addiction")), "Use addiction-aware support");
  }

  if (barriers.includes("cost") || barriers.includes("wait")) {
    addRecommendation(recommendations, best((provider) => provider.type === "public-service" || provider.tags?.includes("cost")), "Look for funded or low-cost support");
  }

  addRecommendation(recommendations, best((provider) => provider.type === "counsellor"), "Ask a counsellor or therapist");
  addRecommendation(recommendations, best((provider) => provider.type === "psychologist"), "Look for a psychologist");
  addRecommendation(recommendations, getFallbackMatches()[0], "Best overall match");

  return topRecommendations(recommendations, preferences);
}

function contactTarget() {
  const provider = providers.find((item) => item.id === contactProviderId);
  if (provider) {
    const directory = isDirectoryLike(provider);
    const gpReferral = providerRequiresGpReferral(provider);
    const label = providerPrimaryName(provider);
    const fullLabel = providerDisplayLabel(provider);
    const websiteOwner = provider.practiceName || provider.name;
    return {
      label: gpReferral ? "your GP" : label,
      email: directory || gpReferral ? "" : provider.email || "",
      phone: directory || gpReferral ? "" : provider.phone || "",
      text: directory || gpReferral ? "" : provider.text || "",
      website: safeHref(provider.bookingUrl || provider.website),
      websiteLabel: gpReferral
        ? `Open ${label} profile`
        : provider.bookingUrl
          ? "Open booking page"
          : `Open ${websiteOwner} website`,
      isDirectory: directory,
      isGpReferral: gpReferral,
      referralProviderLabel: fullLabel,
      referralNote: providerReferralNote(provider),
      subject: gpReferral ? `Psychiatry referral request for ${fullLabel}` : `Support request for ${fullLabel}`,
      greeting: provider.name.includes("1737") || gpReferral ? "Kia ora" : `Kia ora ${label}`
    };
  }

  const preference = contactPreference.value;

  if (preference === "helpline") {
    return {
      label: "1737",
      email: "",
      phone: "1737",
      text: "1737",
      website: "",
      isDirectory: false,
      subject: "I need mental health support",
      greeting: "Kia ora"
    };
  }

  if (preference === "therapist") {
    return {
      label: "a counsellor or therapist",
      email: "",
      phone: "",
      text: "",
      website: "",
      isDirectory: false,
      subject: "Counselling enquiry",
      greeting: "Kia ora"
    };
  }

  if (preference === "psychologist") {
    return {
      label: "a psychologist",
      email: "",
      phone: "",
      text: "",
      website: "",
      isDirectory: false,
      subject: "Psychology appointment enquiry",
      greeting: "Kia ora"
    };
  }

  if (preference === "psychiatrist") {
    return {
      label: "a psychiatrist",
      email: "",
      phone: "",
      text: "",
      website: "",
      isDirectory: false,
      subject: "Psychiatry appointment enquiry",
      greeting: "Kia ora"
    };
  }

  if (preference === "unsure") {
    return {
      label: "a care provider",
      email: "",
      phone: "",
      text: "",
      website: "",
      isDirectory: false,
      subject: "Mental health support enquiry",
      greeting: "Kia ora"
    };
  }

  return {
    label: "my GP clinic",
    email: "",
    phone: "",
    text: "",
    website: "",
    isDirectory: false,
    subject: "Mental health appointment request",
    greeting: "Kia ora"
  };
}

function askLine() {
  const ask = contactAsk.value;
  if (ask === "callback") return "Could someone please call me back about the next step?";
  if (ask === "cost") return "Could you please confirm your fees and any WINZ, ACC, EAP, funded, or low-cost options?";
  if (ask === "fit") return "Could you please let me know whether your service is a good fit, or suggest another option if not?";
  if (ask === "judgement") return "Could we start with a gentle, non-judgemental first step?";
  return "Could I please book an appointment, or be told the soonest available option?";
}

const messageNeedLabels = {
  ...needLabels,
  depression: "depression/low mood"
};

function messageContextLine(age, location, needs) {
  const ageText = age ? `I am ${age}` : "I am an adult";
  return `${ageText} and in ${location}. I am looking for support with ${labelledList(needs, messageNeedLabels)}.`;
}

function buildContactMessage() {
  const age = Number(document.querySelector("#age").value || 0);
  const location = matchedLocality || matchedRegion || "my area";
  const needs = checkedValues("need");
  const barriers = checkedValues("barrier");
  const preferences = checkedValues("preference");
  const target = contactTarget();
  const comfort = contactComfort.value;
  const name = contactName.value.trim();
  const reply = contactReply.value.trim();
  const lines = target.isGpReferral
    ? [
        target.greeting,
        "",
        "I would like to book a GP appointment to talk about a psychiatry referral.",
        messageContextLine(age, location, needs),
        `If appropriate, I would like to discuss referral to ${target.referralProviderLabel}.`,
        "Please let me know what information to bring, including symptoms, medication history, previous diagnoses, and any safety concerns."
      ]
    : [
        target.greeting,
        "",
        messageContextLine(age, location, needs),
        askLine()
      ];

  const selectedContactProvider = providers.find((item) => item.id === contactProviderId);
  if (!target.isGpReferral && selectedContactProvider && isPsychiatryProvider(selectedContactProvider) && providerReferralType(selectedContactProvider) === "unknown") {
    lines.push("Could you please let me know whether I need a GP referral before booking?");
  }

  const includeCostLine = barriers.includes("cost") && comfort !== "minimal" && contactAsk.value !== "cost";
  const includePrivacyLine = barriers.includes("privacy") && comfort !== "minimal";
  const genericBarriers = barriers.filter((item) => {
    if (item === "cost" && (includeCostLine || contactAsk.value === "cost")) return false;
    if (item === "privacy" && includePrivacyLine) return false;
    return true;
  });

  if (genericBarriers.length && comfort !== "minimal") {
    const noun = genericBarriers.length === 1 ? "The main thing making care harder is" : "The main things making care harder are";
    lines.push(`${noun} ${labelledList(genericBarriers, barrierLabels)}.`);
  }

  if (preferences.length) {
    lines.push(`If possible, I would prefer ${labelledList(preferences, preferenceLabels)}.`);
  }

  if (comfort === "open") {
    lines.push("A clear first step would help.");
  } else if (comfort === "minimal" && contactAsk.value !== "judgement") {
    lines.push("A simple next step would help.");
  }

  if (reply) lines.push(`My preferred contact is ${reply}.`);
  if (includeCostLine) {
    if (target.isGpReferral) {
      lines.push("Cost is a concern, so I would appreciate knowing about funded public options, GP-based wellbeing support, or expected referral fees.");
    } else if (needs.includes("trauma")) {
      lines.push("Cost is a concern, so I would appreciate knowing whether ACC Sensitive Claims, WINZ Disability Allowance, or other funded options may apply.");
    } else {
      lines.push("Cost is a concern, so I would appreciate any funding information, including whether WINZ Disability Allowance may apply.");
    }
  }
  if (includePrivacyLine) {
    lines.push("Privacy matters to me, so please let me know what information is needed at this stage.");
  }

  lines.push("", "Thank you.");
  if (name) lines.push(name);

  return lines.join("\n");
}

function contactAvailabilityNote(target, provider) {
  if (!provider) {
    return "Choose a specific provider to show only the contact buttons we have confirmed for them.";
  }

  const availability = providerAvailabilityNote(provider, { compact: true });
  const referral = providerReferralNote(provider);
  const referralText = referral ? ` ${referral}` : "";

  if (target.isDirectory) {
    return `This is a directory or navigator, not a direct provider. Email and call buttons are hidden; open the website and choose a specific service. ${availability}`;
  }

  if (target.isGpReferral) {
    return `${referralText.trim()} Provider email and call buttons are hidden here because the next step is a GP referral conversation. You can still open the profile and copy the GP message. ${availability}`;
  }

  const missing = [];
  if (!target.email) missing.push("an email address");
  if (!target.phone && !target.text) missing.push("a phone or text number");
  if (!missing.length) return isUnavailableForFirstRecommendations(provider)
    ? `${availability}${referralText} Contact only if you want to check whether this has changed.`
    : `${availability}${referralText}`;

  const fallback = target.website
    ? " You can copy the message and use their website or contact form."
    : " Choose another provider if you need that contact method.";
  return `${availability}${referralText} This provider does not publish ${sentenceList(missing)} in our database.${fallback}`;
}

function setContactAction(element, href, label) {
  if (!href) {
    element.hidden = true;
    element.textContent = "";
    element.removeAttribute("href");
    element.removeAttribute("target");
    element.removeAttribute("rel");
    return;
  }

  element.hidden = false;
  element.href = href;
  element.textContent = label;

  if (/^https?:\/\//i.test(href)) {
    element.target = "_blank";
    element.rel = "noopener noreferrer";
  } else {
    element.removeAttribute("target");
    element.removeAttribute("rel");
  }
}

function contactMailtoHref(target, message) {
  const email = safeMailAddress(target.email);
  if (!email) return "";

  const subject = encodeURIComponent(target.subject || "Mental health support enquiry");
  const body = encodeURIComponent(message || "");
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

function updateContactActions(target, message) {
  setContactAction(emailMessage, contactMailtoHref(target, message), `Email ${target.label}`);
  setContactAction(callTarget, target.phone ? `tel:${normalisePhone(target.phone)}` : "", `Call ${target.label}`);
  setContactAction(textTarget, target.text ? `sms:${normalisePhone(target.text)}` : "", `Text ${target.label}`);
  setContactAction(websiteTarget, target.website || "", target.websiteLabel || `Open ${target.label} website`);
}

function renderContact() {
  const location = matchedRegion || "";
  const currentIdentity = document.querySelector("#identity")?.value || "";
  if (canterburyOnlyContact) {
    canterburyOnlyContact.hidden = !isChristchurchMensSupportRelevant(location) || currentIdentity === "female";
  }
  if (canterburyWomensContact) {
    canterburyWomensContact.hidden = !isChristchurchWomensSupportRelevant(location) || currentIdentity === "male";
  }

  if (!intakeStatus().complete) {
    contactMessage.value = "";
    selectedProvider.textContent = "Complete the guide questions first, then we will build a first message.";
    setContactAction(emailMessage, "", "");
    setContactAction(callTarget, "tel:1737", "Call 1737");
    setContactAction(textTarget, "", "");
    setContactAction(websiteTarget, "", "");
    contactAvailability.textContent = "";
    return;
  }

  const target = contactTarget();
  const message = buildContactMessage();
  contactMessage.value = message;
  updateContactActions(target, message);

  const provider = providers.find((item) => item.id === contactProviderId);
  selectedProvider.textContent = provider
    ? target.isDirectory
      ? `${provider.name} is a directory or navigator. Use the website to choose a specific provider; this tool will not email or call it as if it were a provider.`
      : target.isGpReferral
        ? `${providerDisplayLabel(provider)} appears to need a GP referral. The message below is written for your GP, and provider email/call buttons are hidden.`
      : `Using ${providerDisplayLabel(provider)}. You can still edit the message before sending.`
    : "Choose a provider above, or use the message with any service you find.";
  contactAvailability.textContent = contactAvailabilityNote(target, provider);
}

function scrollToSuggestedFirstStep() {
  if (carePathScrollScheduled) return;
  carePathScrollScheduled = true;

  requestAnimationFrame(() => {
    const target = resultList.querySelector(".recommendation-card--primary")
      || resultList.querySelector(".intake-gate")
      || document.querySelector(".results");
    pendingCarePathScroll = false;
    carePathScrollScheduled = false;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function render() {
  const status = intakeStatus();
  const becameComplete = status.complete && !wasIntakeComplete;
  wasIntakeComplete = status.complete;
  if (becameComplete && !lastInputWasAge) pendingCarePathScroll = true;
  renderProgress(status);
  syncAddressRequirement();
  providerFinder.hidden = !status.complete;
  contactLayout.hidden = !status.complete;

  if (!status.complete) {
    pendingCarePathScroll = false;
    profileLine.textContent = "Answer the guide questions to unlock a care path.";
    resultList.innerHTML = `
      <article class="intake-gate">
        <h3>We will show your care path after these are filled in.</h3>
        <p>Needed: ${sentenceList(status.missing)}.</p>
        <p>Nothing needs to be perfect. A rough answer is enough to suggest safer first-contact options.</p>
      </article>
    `;
    renderContact();
    return;
  }

  if (!providers.length) {
    profileLine.textContent = "Loading care options...";
    resultList.innerHTML = `
      <article class="intake-gate">
        <h3>Finding care options for your answers.</h3>
        <p>This should only take a moment.</p>
      </article>
    `;
    return;
  }

  const paths = buildPaths();
  const moves = recommendedMoves();
  const exactType = exactPreferenceType();
  if (exactType) {
    const selected = providers.find((provider) => provider.id === selectedProviderId);
    if (!selected || !recommendationMatchesSelectedType(selected, exactType)) {
      selectedProviderId = recommendationCandidates(exactType)[0]?.id
        || recommendationCandidates(exactType, { includeUnavailable: true })[0]?.id
        || "";
      contactProviderId = "";
    }
  }
  const filterOptions = pathFilterOptions(paths)
    .map(
      (option) => `
        <button class="path-filter" type="button" data-provider-type="${escapeHtml(option.type || "")}" data-provider-search="${escapeHtml(option.search || "")}">
          ${escapeHtml(option.label)}
        </button>
      `
    )
    .join("");

  resultList.innerHTML = `
    ${moves.length ? `
      <div class="recommendation-grid" aria-label="Recommended first contact options">
        ${moves.map((move, index) => {
          const distanceLabel = providerDistanceLabel(move.provider);
          const unavailable = isUnavailableForFirstRecommendations(move.provider);
          const availabilityStatus = providerAvailabilityStatus(move.provider);
          const availabilityNote = providerAvailabilityNote(move.provider, { compact: true });
          const referralNote = providerReferralNote(move.provider);
          const gpReferral = providerRequiresGpReferral(move.provider);
          return `
        <article class="recommendation-card recommendation-card--availability-${safeClassToken(availabilityStatus)} ${index === 0 ? "recommendation-card--primary" : ""}">
          <div class="recommendation-rank">${index + 1}</div>
          <div>
            <div class="recommendation-card__header">
              <div>
                <p class="recommendation-kicker">${escapeHtml(move.title)}</p>
                ${providerNameMarkup(move.provider)}
                <p class="recommendation-meta">${escapeHtml(move.provider.region)}${move.provider.city ? ` | ${escapeHtml(move.provider.city)}` : ""}${distanceLabel ? ` | ${escapeHtml(distanceLabel)}` : ""}</p>
              </div>
              ${providerTypeBadge(move.provider)}
            </div>
            <p>${escapeHtml(move.provider.firstStep)}</p>
            ${referralNote ? `<p class="referral-note">${escapeHtml(referralNote)}</p>` : ""}
            <p class="availability-note availability-note--${safeClassToken(availabilityStatus)}">${escapeHtml(availabilityNote)}</p>
            <ul>
              ${move.reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")}
            </ul>
            <div class="recommendation-actions">
              <button class="button button--primary use-path" type="button" data-provider-id="${escapeHtml(move.provider.id)}">
                ${unavailable ? "Check availability first" : gpReferral ? "Plan GP referral" : "Use this path"}
              </button>
              <button class="button button--quiet path-filter" type="button" data-provider-type="${escapeHtml(move.provider.type)}" data-provider-search="">
                ${escapeHtml(move.similarAction)}
              </button>
            </div>
          </div>
        </article>
        `;
        }).join("")}
      </div>
    ` : `
      <article class="intake-gate">
        <h3>No direct ${escapeHtml(providerTypeLabel(exactType || "provider").toLowerCase())} contacts loaded for this area yet.</h3>
        <p>This tool will not substitute unrelated services when you choose a specific professional type. Try a nearby suburb, include telehealth options, or search Healthpoint for closer local services.</p>
        <div class="empty-actions">
          <button class="button button--quiet enable-telehealth-fallback" type="button">Include telehealth options</button>
          <a class="button button--quiet" href="${escapeHtml(exactType === "gp" ? "https://www.healthpoint.co.nz/gps-accident-urgent-medical-care/" : links.healthpoint)}" target="_blank" rel="noopener noreferrer">Search Healthpoint</a>
        </div>
      </article>
    `}
    <div class="path-filter-row" aria-label="Tune contact matches">
      ${filterOptions}
    </div>
    <details class="path-details">
      <summary>Why these paths?</summary>
      ${paths.map((path) => `
        <article class="path-card ${safeClassToken(path.tone || "")}">
          <h3>${escapeHtml(path.title)}</h3>
          <p>${escapeHtml(path.body)}</p>
          ${safeHref(path.href, { allowHash: true }) ? `<a href="${escapeHtml(safeHref(path.href, { allowHash: true }))}"${externalLinkAttrs(safeHref(path.href, { allowHash: true }))}>${escapeHtml(path.action)}</a>` : ""}
        </article>
      `).join("")}
    </details>
  `;
  renderProviders();
  renderContact();
  if (pendingCarePathScroll) {
    scrollToSuggestedFirstStep();
  }
}

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("input", (event) => {
  lastInputWasAge = event.target?.id === "age";
  enforceExclusiveProviderGenderPreference(event.target);
  render();
  lastInputWasAge = false;
});

function chooseProviderForContact(providerId, { source = "list" } = {}) {
  selectedProviderId = providerId;
  const provider = providers.find((item) => item.id === selectedProviderId);
  if (provider) {
    contactProviderId = isDirectoryLike(provider) ? "" : provider.id;
    if (source === "path") {
      if (!providerMatchesSelectedType(provider, providerType.value)) {
        providerType.value = recommendationMatchesSelectedType(provider, "psychiatrist") && selectedContactType() === "psychiatrist"
          ? "psychiatrist"
          : provider.type;
      }
      providerSearch.value = "";
      providerCost.value = "any";
      const matches = filteredProviders();
      const matchIndex = matches.findIndex((item) => item.id === provider.id);
      providerVisibleCount = matchIndex >= 0
        ? Math.max(providerBatchSize, Math.ceil((matchIndex + 1) / providerBatchSize) * providerBatchSize)
        : providerBatchSize;
    }
  } else {
    contactProviderId = "";
  }
  renderProviders();
  renderContact();
  document.querySelector(".contact-layout").scrollIntoView({ behavior: "smooth", block: "start" });
}

function enableTelehealthPreference() {
  const telehealthCheckbox = document.querySelector('input[name="preference"][value="telehealth"]');
  if (telehealthCheckbox) telehealthCheckbox.checked = true;
  render();
}

resultList.addEventListener("click", (event) => {
  if (event.target.closest(".enable-telehealth-fallback")) {
    enableTelehealthPreference();
    return;
  }
  const usePath = event.target.closest(".use-path");
  if (usePath) {
    chooseProviderForContact(usePath.dataset.providerId, { source: "path" });
    return;
  }

  const button = event.target.closest(".path-filter");
  if (!button) return;
  providerType.value = button.dataset.providerType || "all";
  providerSearch.value = button.dataset.providerSearch || "";
  providerCost.value = "any";
  contactProviderId = "";
  providerVisibleCount = providerBatchSize;
  renderProviders();
  renderContact();
  document.querySelector(".provider-finder").scrollIntoView({ behavior: "smooth", block: "start" });
});
contactName.addEventListener("input", renderContact);
contactReply.addEventListener("input", renderContact);
contactAsk.addEventListener("input", renderContact);
contactComfort.addEventListener("input", renderContact);
contactMessage.addEventListener("input", () => {
  if (!intakeStatus().complete) return;
  updateContactActions(contactTarget(), contactMessage.value);
});
contactPreference.addEventListener("input", () => {
  const preference = selectedContactType();
  const firstMatch = recommendationCandidates(preference)[0]
    || recommendationCandidates(preference, { includeUnavailable: true })[0]
    || (exactPreferenceType() ? null : filteredProviders()[0]);
  if (firstMatch) selectedProviderId = firstMatch.id;
  else selectedProviderId = "";
  contactProviderId = "";
  render();
});
addressInput.addEventListener("input", () => {
  const query = addressInput.value.trim();
  const token = ++addressLookupToken;

  userCoords = null;
  matchedRegion = "";
  matchedLocality = "";

  if (query.length < 3) {
    addressSuggestionMatches = [];
    hideAddressSuggestions();
    addressStatus.textContent = "Start typing a New Zealand address or suburb.";
    render();
    return;
  }

  addressStatus.textContent = "Looking for New Zealand address matches...";
  updateAddressSuggestions(query, token);
  render();
});
addressInput.addEventListener("keydown", async (event) => {
  if (event.key === "ArrowDown" && addressSuggestionMatches.length) {
    event.preventDefault();
    setActiveAddressSuggestion(activeAddressSuggestionIndex + 1);
    return;
  }

  if (event.key === "ArrowUp" && addressSuggestionMatches.length) {
    event.preventDefault();
    setActiveAddressSuggestion(activeAddressSuggestionIndex - 1);
    return;
  }

  if (event.key === "Escape") {
    hideAddressSuggestions();
    return;
  }

  if (event.key !== "Enter") return;
  event.preventDefault();

  const activeMatch = addressSuggestionMatches[activeAddressSuggestionIndex];
  if (activeMatch) {
    await applyAddressMatch(activeMatch, "Using");
    return;
  }

  if (addressSuggestionMatches.length) {
    addressStatus.textContent = "Choose a suggested New Zealand address or suburb to use it.";
    return;
  }

  addressStatus.textContent = "Keep typing until New Zealand suggestions appear, then choose one.";
});
addressInput.addEventListener("change", () => {
  if (!matchedRegion && addressInput.value.trim().length >= 3 && addressSuggestionMatches.length) {
    addressStatus.textContent = "Choose a suggested New Zealand address or suburb to use it.";
  }
});
addressInput.addEventListener("blur", () => {
  setTimeout(() => {
    hideAddressSuggestions();
    if (!addressApplyInFlight && !matchedRegion && addressInput.value.trim().length >= 3) {
      addressStatus.textContent = "Choose a suggested New Zealand address or suburb to use it.";
    }
  }, 120);
});
addressSuggestions.addEventListener("mousedown", (event) => {
  if (event.target.closest(".address-suggestion")) event.preventDefault();
});
addressSuggestions.addEventListener("click", async (event) => {
  const button = event.target.closest(".address-suggestion");
  if (!button) return;
  const match = addressSuggestionMatches[Number(button.dataset.addressIndex)];
  if (match) await applyAddressMatch(match, "Using");
});
function resetProviderList() {
  providerVisibleCount = providerBatchSize;
  contactProviderId = "";
  renderProviders();
  renderContact();
}

providerSearch.addEventListener("input", resetProviderList);
providerType.addEventListener("input", resetProviderList);
providerCost.addEventListener("input", resetProviderList);
showMoreProviders.addEventListener("click", () => {
  providerVisibleCount += providerBatchSize;
  renderProviders();
});
providerList.addEventListener("click", (event) => {
  if (event.target.closest(".enable-telehealth-fallback")) {
    enableTelehealthPreference();
    return;
  }
  const button = event.target.closest(".select-provider");
  if (!button) return;
  chooseProviderForContact(button.dataset.providerId, { source: "list" });
});
copyMessage.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(contactMessage.value);
    copyStatus.textContent = "Message copied.";
  } catch {
    contactMessage.select();
    document.execCommand("copy");
    copyStatus.textContent = "Message selected and copied.";
  }
});
render();
function initIntakeAriaValidation() {
  const supportsUserInvalid = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const controls = [...form.querySelectorAll("input, select, textarea")];
  const syncField = (el) => {
    if (!el || !el.matches?.("input, select, textarea") || el.type === "checkbox") return;
    if (supportsUserInvalid) {
      el.setAttribute("aria-invalid", el.matches(":user-invalid") ? "true" : "false");
      return;
    }
    const state = dirtyState.get(el);
    const showInvalid = Boolean(state?.hasBlurred && !el.validity.valid);
    el.classList.toggle("user-invalid-fallback", showInvalid);
    el.setAttribute("aria-invalid", showInvalid ? "true" : "false");
  };

  controls.forEach((el) => {
    if (el.type !== "checkbox") el.setAttribute("aria-invalid", "false");
  });

  form.addEventListener("blur", (event) => {
    const el = event.target;
    if (!el.matches?.("input, select, textarea") || el.type === "checkbox") return;
    const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
    if (state.hasInteracted) state.hasBlurred = true;
    dirtyState.set(el, state);
    syncField(el);
  }, true);

  form.addEventListener("input", (event) => {
    const el = event.target;
    if (!el.matches?.("input, select, textarea") || el.type === "checkbox") return;
    const state = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
    state.hasInteracted = true;
    dirtyState.set(el, state);
    if (el.getAttribute("aria-invalid") === "true" || state.hasBlurred) syncField(el);
  });

  form.addEventListener("change", (event) => {
    const el = event.target;
    if (!el.matches?.("input, select, textarea") || el.type === "checkbox") return;
    dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
    syncField(el);
  }, true);

  form.addEventListener("invalid", (event) => {
    const el = event.target;
    if (!el.matches?.("input, select, textarea") || el.type === "checkbox") return;
    dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
    syncField(el);
  }, true);
}

initIntakeAriaValidation();
loadProviders();

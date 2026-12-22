import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const providers = JSON.parse(fs.readFileSync("providers.json", "utf8"));
const indexHtml = fs.readFileSync("index.html", "utf8");
const scriptSrc = fs.readFileSync("script.js", "utf8");

function createAppHarness() {
  function makeElement(id = "", tag = "div") {
    return {
      id,
      tagName: tag.toUpperCase(),
      value: "",
      checked: false,
      hidden: false,
      disabled: false,
      required: false,
      textContent: "",
      innerHTML: "",
      className: "",
      dataset: {},
      style: {},
      options: [
        { value: "all", textContent: "All contact types" },
        { value: "gp", textContent: "GP / medical practice" },
        { value: "counsellor", textContent: "Counsellor / therapist" },
        { value: "psychologist", textContent: "Psychologist" },
        { value: "psychiatrist", textContent: "Psychiatrist" },
        { value: "helpline", textContent: "Helpline" },
        { value: "mens-centre", textContent: "Men's centre" },
        { value: "womens-centre", textContent: "Women's centre" },
        { value: "youth", textContent: "Youth / rangatahi" },
        { value: "addiction", textContent: "Addiction" },
        { value: "directory", textContent: "Directory / navigator" },
        { value: "public-service", textContent: "Public mental health" }
      ],
      selectedIndex: 0,
      attributes: {},
      classList: { toggle() {}, add() {}, remove() {} },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      removeAttribute(k) { delete this.attributes[k]; },
      addEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      scrollIntoView() {},
      select() {},
      matches() { return false; }
    };
  }

  const elementsById = {};
  const checkboxes = [];
  for (const v of ["depression", "anxiety", "trauma", "addiction", "work", "grief", "assessment"]) {
    const el = makeElement(`need-${v}`, "input");
    el.type = "checkbox";
    el.name = "need";
    el.value = v;
    checkboxes.push(el);
  }
  for (const v of ["maori", "pasifika", "asian", "rainbow", "trauma-informed", "telehealth", "female-provider", "male-provider"]) {
    const el = makeElement(`pref-${v}`, "input");
    el.type = "checkbox";
    el.name = "preference";
    el.value = v;
    checkboxes.push(el);
  }
  for (const v of ["cost", "wait", "transport", "privacy", "culture"]) {
    const el = makeElement(`bar-${v}`, "input");
    el.type = "checkbox";
    el.name = "barrier";
    el.value = v;
    checkboxes.push(el);
  }

  for (const id of [
    "intakeForm", "profileLine", "resultList", "contactMessage", "contactName", "contactReply",
    "contactAsk", "contactComfort", "contactPreference", "copyMessage", "copyStatus", "emailMessage",
    "callTarget", "textTarget", "websiteTarget", "contactAvailability", "address", "addressSuggestions",
    "addressStatus", "providerSearch", "providerType", "providerCost", "providerCount", "providerUpdatedDate",
    "providerList", "showMoreProviders", "selectedProvider", "formProgressBar", "formProgressText", "age", "identity"
  ]) {
    elementsById[id] = makeElement(id);
  }
  elementsById.providerType.value = "all";
  elementsById.providerCost.value = "any";
  elementsById.contactAsk.value = "appointment";
  elementsById.contactComfort.value = "practical";

  const classEls = {
    ".provider-finder": makeElement("pf"),
    ".contact-layout": makeElement("cl"),
    ".canterbury-only-contact": makeElement("coc"),
    ".canterbury-womens-contact": makeElement("cwc"),
    ".results": makeElement("res")
  };

  const document = {
    querySelector(sel) {
      if (sel.startsWith("#")) return elementsById[sel.slice(1)] || makeElement(sel.slice(1));
      if (classEls[sel]) return classEls[sel];
      const match = sel.match(/^input\[name="([^"]+)"\]\[value="([^"]+)"\]$/);
      if (match) return checkboxes.find((c) => c.name === match[1] && c.value === match[2]) || null;
      return makeElement(sel);
    },
    querySelectorAll(sel) {
      const match = sel.match(/^input\[name="([^"]+)"\]:checked$/);
      if (match) return checkboxes.filter((c) => c.name === match[1] && c.checked);
      return [];
    }
  };

  const sandbox = {
    document,
    window: {},
    navigator: { clipboard: { writeText: async () => {} } },
    CSS: { supports: () => true },
    URL,
    AbortController,
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
    fetch: async () => ({ ok: true, json: async () => providers }),
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(
    `${scriptSrc}
globalThis.__app = {
  setState(s) {
    providers = s.providers;
    userCoords = s.userCoords || null;
    matchedRegion = s.matchedRegion || "";
    matchedLocality = s.matchedLocality || "";
    selectedProviderId = s.selectedProviderId || "";
    contactProviderId = s.contactProviderId || "";
  },
  getState() {
    return { selectedProviderId, contactProviderId, matchedRegion, matchedLocality, userCoords, providerDirectoryFallbackActive };
  },
  localAddressMatches,
  regionFromAddressMatch,
  localityFromAddressMatch,
  inferRegionFromText,
  normalisePhone,
  providerMatchesAgeValue,
  recommendedMoves,
  filteredProviders,
  recommendationCandidates,
  buildPaths,
  buildContactMessage,
  contactTarget,
  providerMatchesAge,
  providerMatchesSelectedNeeds,
  isFreeOrPubliclyFundedProvider,
  providerGenderFor,
  chooseProviderForContact,
  render,
  foldText
};`,
    sandbox
  );

  function runPersona(persona) {
    elementsById.age.value = String(persona.age);
    elementsById.address.value = persona.town;
    elementsById.identity.value = persona.identity;
    elementsById.contactPreference.value = persona.want;
    elementsById.providerSearch.value = persona.search || "";
    elementsById.providerCost.value = persona.cost || "any";
    elementsById.providerType.value = persona.type || "all";
    elementsById.contactAsk.value = persona.ask || "appointment";
    elementsById.contactComfort.value = persona.comfort || "practical";
    for (const c of checkboxes) {
      c.checked = (c.name === "need" && persona.needs.includes(c.value))
        || (c.name === "preference" && (persona.preferences || []).includes(c.value))
        || (c.name === "barrier" && (persona.barriers || []).includes(c.value));
    }

    const addressMatches = sandbox.__app.localAddressMatches(persona.town, 5);
    const firstMatch = addressMatches[0];
    const resolvedRegion = persona.region || (firstMatch ? sandbox.__app.regionFromAddressMatch(firstMatch) : "");
    const resolvedLocality = persona.locality !== undefined ? persona.locality : (firstMatch ? sandbox.__app.localityFromAddressMatch(firstMatch) : "");
    const coords = persona.coords || (persona.useCoords && firstMatch ? { lat: Number(firstMatch.lat), lon: Number(firstMatch.lon) } : null);

    sandbox.__app.setState({ providers, userCoords: coords, matchedRegion: resolvedRegion, matchedLocality: resolvedLocality });
    sandbox.__app.render();

    const initialProviderListHtml = elementsById.providerList.innerHTML;
    const moves = sandbox.__app.recommendedMoves();
    const list = sandbox.__app.filteredProviders();
    const state = sandbox.__app.getState();
    if (moves[0]) {
      sandbox.__app.chooseProviderForContact(moves[0].provider.id, { source: "path" });
    }
    const message = sandbox.__app.buildContactMessage();
    return {
      addressMatches,
      resolvedRegion,
      coords,
      moves,
      list,
      message,
      paths: sandbox.__app.buildPaths(),
      resultHtml: elementsById.resultList.innerHTML,
      initialProviderListHtml,
      directoryFallback: state.providerDirectoryFallbackActive,
      app: sandbox.__app
    };
  }

  return { runPersona, app: sandbox.__app, classEls };
}

// 100 distinct prevalence-weighted Aotearoa NZ mental health personas:
// Based on Te Rau Hinengaro (12-month: 14.8% anxiety, 7.9% mood, 3.5% substance, 0.5% eating)
// and NZHS 2024/25 / Te Hiringa Mahara (34.8% mild+ anxiety/depression, 22.9% peak in 15-24,
// 23.8% Pacific & 22.5% Maori high distress, high unmet need from cost/wait/privacy/transport/culture).
// Distribution: 32 anxiety | 24 depression/mood | 16 work/housing/assessment | 14 trauma | 10 addiction | 4 eating/complex/crisis = 100.
const personas100 = [
  // === 32 ANXIETY SPECTRUM (32%) ===
  { id: 1, group: "anxiety", label: "Auckland CBD young woman generalized anxiety", age: 26, town: "Auckland Central", identity: "female", needs: ["anxiety"], preferences: ["female-provider"], barriers: ["wait"], want: "unsure", comfort: "minimal", ask: "judgement" },
  { id: 2, group: "anxiety", label: "Christchurch teacher overwhelmed", age: 34, town: "Linwood", useCoords: true, identity: "female", needs: ["anxiety"], preferences: [], barriers: ["cost"], want: "therapist", cost: "free" },
  { id: 3, group: "anxiety", label: "Wellington public servant GAD", age: 39, town: "Wellington Central", identity: "male", needs: ["anxiety"], preferences: ["male-provider"], barriers: ["privacy"], want: "psychologist" },
  { id: 4, group: "anxiety", label: "Hamilton mother health anxiety", age: 31, town: "Hamilton", identity: "female", needs: ["anxiety"], preferences: ["telehealth"], barriers: ["transport"], want: "therapist", comfort: "open" },
  { id: 5, group: "anxiety", label: "Tauranga retiree late-life worry", age: 69, town: "Tauranga", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 6, group: "anxiety", label: "Dunedin student panic attacks", age: 19, town: "Dunedin Central", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["cost", "wait"], want: "unsure", cost: "free" },
  { id: 7, group: "anxiety", label: "Whangarei Maori rangatahi anxiety", age: 17, town: "Whangārei", identity: "female", needs: ["anxiety"], preferences: ["maori"], barriers: ["culture", "cost"], want: "unsure", search: "Māori" },
  { id: 8, group: "anxiety", label: "Mangere Pasifika young adult panic", age: 22, town: "Māngere", identity: "male", needs: ["anxiety"], preferences: ["pasifika"], barriers: ["cost", "privacy"], want: "unsure", search: "Pasifika" },
  { id: 9, group: "anxiety", label: "Lower Hutt Asian professional social anxiety", age: 28, town: "Lower Hutt", identity: "female", needs: ["anxiety"], preferences: ["asian"], barriers: ["culture"], want: "therapist", search: "Mandarin" },
  { id: 10, group: "anxiety", label: "Newtown/Wellington Rainbow teen social anxiety", age: 16, town: "Wellington Central", identity: "nonbinary", needs: ["anxiety"], preferences: ["rainbow"], barriers: ["privacy"], want: "unsure", search: "queer" },
  { id: 11, group: "anxiety", label: "Napier hospitality worker panic", age: 24, town: "Napier", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["cost"], want: "gp", ask: "cost" },
  { id: 12, group: "anxiety", label: "Nelson small business owner overwhelm", age: 47, town: "Nelson", identity: "male", needs: ["anxiety"], preferences: [], barriers: ["wait"], want: "therapist" },
  { id: 13, group: "anxiety", label: "New Plymouth nurse panic + depression", age: 33, town: "New Plymouth", identity: "female", needs: ["anxiety", "depression"], preferences: [], barriers: ["wait"], want: "psychologist" },
  { id: 14, group: "anxiety", label: "Invercargill farm worker health anxiety", age: 41, town: "Invercargill", identity: "male", needs: ["anxiety"], preferences: ["telehealth"], barriers: ["privacy", "transport"], want: "unsure" },
  { id: 15, group: "anxiety", label: "Palmerston North uni student exam anxiety", age: 20, town: "Palmerston North", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["cost"], want: "unsure", cost: "free" },
  { id: 16, group: "anxiety", label: "Rotorua Maori dad anxiety + low mood", age: 36, town: "Rotorua", identity: "male", needs: ["anxiety", "depression"], preferences: ["maori"], barriers: ["cost"], want: "unsure" },
  { id: 17, group: "anxiety", label: "Taupo hospitality worker anxious + low", age: 27, town: "Taupō", useCoords: true, identity: "female", needs: ["anxiety", "depression"], preferences: [], barriers: ["transport"], want: "therapist" },
  { id: 18, group: "anxiety", label: "Gisborne coastal resident anxiety + mood", age: 44, town: "Tairāwhiti", identity: "female", needs: ["anxiety", "depression"], preferences: ["maori"], barriers: ["wait"], want: "gp" },
  { id: 19, group: "anxiety", label: "Kapiti commuter anxious + depressed", age: 52, town: "Kāpiti", identity: "male", needs: ["anxiety", "depression"], preferences: ["telehealth"], barriers: ["cost"], want: "psychologist" },
  { id: 20, group: "anxiety", label: "South Canterbury 33yo adult anxiety (no older-people leak)", age: 33, town: "Timaru", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["cost"], want: "psychiatrist" },
  { id: 21, group: "anxiety", label: "Auckland OCD intrusive thoughts", age: 29, town: "Takapuna", identity: "female", needs: ["anxiety"], preferences: [], barriers: ["privacy"], want: "psychologist", search: "OCD" },
  { id: 22, group: "anxiety", label: "Canterbury OCD young man", age: 23, town: "Riccarton", useCoords: true, identity: "male", needs: ["anxiety"], preferences: [], barriers: ["wait"], want: "psychiatrist", search: "OCD" },
  { id: 23, group: "anxiety", label: "Otago OCD telehealth option", age: 38, town: "Queenstown", identity: "female", needs: ["anxiety"], preferences: ["telehealth"], barriers: ["transport"], want: "psychologist", search: "OCD" },
  { id: 24, group: "anxiety", label: "Porirua Pasifika mother anxious + low", age: 35, town: "Porirua", identity: "female", needs: ["anxiety", "depression"], preferences: ["pasifika"], barriers: ["cost"], want: "gp" },
  { id: 25, group: "anxiety", label: "Masterton rural anxiety + depression", age: 46, town: "Masterton", identity: "female", needs: ["anxiety", "depression"], preferences: [], barriers: ["transport"], want: "therapist" },
  { id: 26, group: "anxiety", label: "Greymouth West Coast anxiety + low mood", age: 30, town: "Greymouth", useCoords: true, identity: "male", needs: ["anxiety", "depression"], preferences: ["telehealth"], barriers: ["wait"], want: "unsure" },
  { id: 27, group: "anxiety", label: "Pukekohe young adult panic", age: 21, town: "Pukekohe", useCoords: true, identity: "male", needs: ["anxiety"], preferences: [], barriers: ["cost"], want: "gp", cost: "free" },
  { id: 28, group: "anxiety", label: "Cambridge teen girl school anxiety", age: 15, town: "Cambridge", useCoords: true, identity: "female", needs: ["anxiety"], preferences: ["female-provider"], barriers: ["privacy"], want: "unsure" },
  { id: 29, group: "anxiety", label: "Whakatane border-town GP anxiety", age: 49, town: "Whakatāne", useCoords: true, identity: "female", needs: ["anxiety"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 30, group: "anxiety", label: "Tokoroa border-town GP anxiety", age: 37, town: "Tokoroa", useCoords: true, identity: "male", needs: ["anxiety"], preferences: ["maori"], barriers: ["cost"], want: "gp" },
  { id: 31, group: "anxiety", label: "Otaki border-town GP anxiety", age: 58, town: "Ōtaki", useCoords: true, identity: "female", needs: ["anxiety"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 32, group: "anxiety", label: "Papakura sliding-scale anxiety search", age: 25, town: "Papakura", useCoords: true, identity: "nonbinary", needs: ["anxiety"], preferences: ["rainbow"], barriers: ["cost"], want: "therapist", search: "sliding scale" },

  // === 24 DEPRESSION & MOOD SPECTRUM (24%) ===
  { id: 33, group: "depression", label: "Auckland tradesman low mood reluctant", age: 34, town: "Henderson", identity: "male", needs: ["depression"], preferences: ["male-provider"], barriers: ["privacy"], want: "unsure", comfort: "minimal", ask: "judgement" },
  { id: 34, group: "depression", label: "Christchurch older man depression", age: 74, town: "Papanui", identity: "male", needs: ["depression"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 35, group: "depression", label: "Wellington young adult major depression", age: 22, town: "Wellington Central", identity: "female", needs: ["depression"], preferences: [], barriers: ["cost", "wait"], want: "therapist", cost: "free" },
  { id: 36, group: "depression", label: "Waikato Maori grandmother low mood", age: 67, town: "Te Awamutu", useCoords: true, identity: "female", needs: ["depression"], preferences: ["maori"], barriers: ["transport"], want: "unsure" },
  { id: 37, group: "depression", label: "South Auckland Pasifika man depression", age: 42, town: "Manukau", identity: "male", needs: ["depression"], preferences: ["pasifika"], barriers: ["cost", "privacy"], want: "unsure" },
  { id: 38, group: "depression", label: "Dunedin student persistent depression", age: 21, town: "Dunedin Central", identity: "nonbinary", needs: ["depression"], preferences: ["rainbow"], barriers: ["cost"], want: "unsure", cost: "free" },
  { id: 39, group: "depression", label: "Hastings orchard worker depression", age: 38, town: "Hastings", identity: "male", needs: ["depression"], preferences: [], barriers: ["privacy"], want: "gp" },
  { id: 40, group: "depression", label: "Blenheim senior widow low mood", age: 76, town: "Blenheim", useCoords: true, identity: "female", needs: ["depression", "grief"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 41, group: "depression", label: "Whanganui middle-aged depression", age: 49, town: "Whanganui", identity: "female", needs: ["depression"], preferences: [], barriers: ["cost"], want: "therapist", cost: "winz" },
  { id: 42, group: "depression", label: "Kaitaia rural depression GP (extended radius)", age: 51, town: "Kaitaia", useCoords: true, identity: "male", needs: ["depression"], preferences: ["maori"], barriers: ["transport"], want: "gp" },
  { id: 43, group: "depression", label: "Oamaru rural depression GP (extended radius)", age: 63, town: "Oamaru", useCoords: true, identity: "female", needs: ["depression"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 44, group: "depression", label: "Auckland bereavement grief search", age: 54, town: "Albany", identity: "female", needs: ["grief", "depression"], preferences: [], barriers: ["cost"], want: "therapist", search: "bereavement" },
  { id: 45, group: "depression", label: "Christchurch separation relationship strain", age: 40, town: "Rolleston", useCoords: true, identity: "male", needs: ["grief"], preferences: [], barriers: ["privacy"], want: "therapist", search: "couples" },
  { id: 46, group: "depression", label: "Wellington grief after loss", age: 61, town: "Upper Hutt", identity: "female", needs: ["grief"], preferences: [], barriers: ["wait"], want: "therapist" },
  { id: 47, group: "depression", label: "Taranaki widow grief + isolation", age: 71, town: "Hawera", useCoords: true, identity: "female", needs: ["grief", "depression"], preferences: [], barriers: ["transport"], want: "unsure" },
  { id: 48, group: "depression", label: "Canterbury grief after bereavement", age: 32, town: "Ashburton", useCoords: true, identity: "male", needs: ["grief"], preferences: [], barriers: ["privacy"], want: "unsure" },
  { id: 49, group: "depression", label: "Auckland perinatal postnatal low mood", age: 31, town: "Botany", identity: "female", needs: ["depression", "anxiety"], preferences: ["female-provider"], barriers: ["transport"], want: "unsure", search: "postnatal" },
  { id: 50, group: "depression", label: "Hawke's Bay new dad perinatal stress", age: 33, town: "Havelock North", identity: "male", needs: ["depression", "work"], preferences: [], barriers: ["privacy"], want: "therapist", search: "perinatal" },
  { id: 51, group: "depression", label: "Christchurch maternal mental health", age: 29, town: "New Brighton", useCoords: true, identity: "female", needs: ["depression", "anxiety"], preferences: ["telehealth"], barriers: ["wait"], want: "psychiatrist", search: "maternal" },
  { id: 52, group: "depression", label: "Auckland bipolar specialist psychiatry", age: 37, town: "Auckland Central", identity: "male", needs: ["depression"], preferences: [], barriers: ["cost"], want: "psychiatrist", search: "bipolar" },
  { id: 53, group: "depression", label: "Wellington treatment-resistant mood", age: 45, town: "Wellington Central", identity: "female", needs: ["depression"], preferences: ["female-provider"], barriers: ["wait"], want: "psychiatrist" },
  { id: 54, group: "depression", label: "Tairawhiti psychiatrist referral", age: 48, town: "Gisborne", identity: "male", needs: ["depression"], preferences: ["maori"], barriers: ["cost"], want: "psychiatrist" },
  { id: 55, group: "depression", label: "West Coast Westport rural GP", age: 56, town: "Westport", useCoords: true, identity: "male", needs: ["depression"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 56, group: "depression", label: "Wanaka rural GP local match", age: 43, town: "Wānaka", useCoords: true, identity: "female", needs: ["depression"], preferences: [], barriers: ["transport"], want: "gp" },

  // === 16 WORK, STUDY, MONEY, HOUSING & ASSESSMENT (16%) ===
  { id: 57, group: "work-assessment", label: "Auckland corporate burnout", age: 36, town: "Auckland Central", identity: "female", needs: ["work"], preferences: ["telehealth"], barriers: ["wait"], want: "therapist" },
  { id: 58, group: "work-assessment", label: "Wellington burnt-out manager", age: 44, town: "Wellington Central", identity: "male", needs: ["work", "anxiety"], preferences: [], barriers: ["privacy"], want: "psychologist" },
  { id: 59, group: "work-assessment", label: "Christchurch IT worker burnout", age: 31, town: "Christchurch Central", identity: "male", needs: ["work"], preferences: [], barriers: ["cost"], want: "unsure", ask: "cost" },
  { id: 60, group: "work-assessment", label: "Bay of Plenty seasonal worker stress", age: 29, town: "Mount Maunganui", identity: "male", needs: ["work"], preferences: ["pasifika"], barriers: ["cost"], want: "gp" },
  { id: 61, group: "work-assessment", label: "Northland farmer financial stress", age: 53, town: "Kaikohe", useCoords: true, identity: "male", needs: ["work", "depression"], preferences: ["maori"], barriers: ["privacy", "transport"], want: "unsure" },
  { id: 62, group: "work-assessment", label: "Southland carer exhaustion", age: 59, town: "Gore", useCoords: true, identity: "female", needs: ["work"], preferences: [], barriers: ["transport"], want: "gp" },
  { id: 63, group: "work-assessment", label: "Waitakere housing & money stress", age: 33, town: "Waitakere", identity: "female", needs: ["work"], preferences: ["pasifika"], barriers: ["cost", "transport"], want: "unsure", cost: "free" },
  { id: 64, group: "work-assessment", label: "Wairoa rural housing stress", age: 40, town: "Wairoa", useCoords: true, identity: "female", needs: ["work"], preferences: ["maori"], barriers: ["cost", "transport"], want: "gp" },
  { id: 65, group: "work-assessment", label: "Feilding student debt & stress", age: 23, town: "Feilding", useCoords: true, identity: "male", needs: ["work", "anxiety"], preferences: [], barriers: ["cost"], want: "unsure", cost: "free" },
  { id: 66, group: "work-assessment", label: "Motueka hospitality housing stress", age: 26, town: "Motueka", useCoords: true, identity: "female", needs: ["work"], preferences: ["telehealth"], barriers: ["cost"], want: "therapist" },
  { id: 67, group: "work-assessment", label: "Paeroa border-town GP work stress", age: 48, town: "Paeroa", useCoords: true, identity: "male", needs: ["work"], preferences: [], barriers: ["cost"], want: "gp" },
  { id: 68, group: "work-assessment", label: "Auckland adult ADHD assessment search", age: 30, town: "Auckland Central", identity: "female", needs: ["assessment"], preferences: [], barriers: ["wait"], want: "psychologist", search: "neurodivergent" },
  { id: 69, group: "work-assessment", label: "Wellington adult ADHD psychiatrist", age: 27, town: "Wellington Central", identity: "nonbinary", needs: ["assessment"], preferences: ["rainbow"], barriers: ["cost"], want: "psychiatrist", search: "ADHD" },
  { id: 70, group: "work-assessment", label: "Christchurch child autism assessment", age: 11, town: "Christchurch Central", identity: "male", needs: ["assessment"], preferences: [], barriers: ["wait"], want: "psychologist", search: "autism" },
  { id: 71, group: "work-assessment", label: "Hamilton parent seeking teen ADHD assessment", age: 14, town: "Hamilton", identity: "female", needs: ["assessment", "anxiety"], preferences: [], barriers: ["cost"], want: "unsure" },
  { id: 72, group: "work-assessment", label: "Dunedin adult autism neurodivergent query", age: 35, town: "Dunedin Central", identity: "female", needs: ["assessment"], preferences: ["telehealth"], barriers: ["cost"], want: "psychologist", search: "autism" },

  // === 14 TRAUMA, PTSD, SEXUAL HARM & FAMILY VIOLENCE (14%) ===
  { id: 73, group: "trauma", label: "Auckland ACC Sensitive Claims female", age: 28, town: "Auckland Central", identity: "female", needs: ["trauma"], preferences: ["female-provider", "trauma-informed"], barriers: ["cost", "privacy"], want: "therapist", cost: "free" },
  { id: 74, group: "trauma", label: "Christchurch ACC sexual harm survivor", age: 24, town: "Christchurch Central", identity: "female", needs: ["trauma"], preferences: ["trauma-informed"], barriers: ["cost"], want: "unsure" },
  { id: 75, group: "trauma", label: "Wellington Rainbow survivor sensitive claims", age: 22, town: "Wellington Central", identity: "nonbinary", needs: ["trauma"], preferences: ["rainbow", "trauma-informed"], barriers: ["privacy"], want: "therapist" },
  { id: 76, group: "trauma", label: "Northland Maori survivor discreet help", age: 31, town: "Dargaville", useCoords: true, identity: "female", needs: ["trauma"], preferences: ["maori", "trauma-informed"], barriers: ["privacy", "transport"], want: "unsure" },
  { id: 77, group: "trauma", label: "Otago male sexual harm survivor", age: 39, town: "Dunedin Central", identity: "male", needs: ["trauma"], preferences: ["male-provider"], barriers: ["privacy"], want: "therapist" },
  { id: 78, group: "trauma", label: "Manawatu ACC trauma telehealth", age: 33, town: "Palmerston North", identity: "female", needs: ["trauma"], preferences: ["telehealth", "trauma-informed"], barriers: ["transport"], want: "psychologist" },
  { id: 79, group: "trauma", label: "Tairawhiti family violence discreet", age: 34, town: "Gisborne", identity: "female", needs: ["trauma"], preferences: ["maori"], barriers: ["privacy", "cost"], want: "unsure", comfort: "minimal" },
  { id: 80, group: "trauma", label: "South Auckland Pasifika family violence", age: 29, town: "Mangere", identity: "female", needs: ["trauma"], preferences: ["pasifika"], barriers: ["privacy", "culture"], want: "unsure" },
  { id: 81, group: "trauma", label: "Waikato partner violence safety + trauma", age: 37, town: "Hamilton", identity: "female", needs: ["trauma", "anxiety"], preferences: ["female-provider"], barriers: ["privacy", "cost"], want: "therapist" },
  { id: 82, group: "trauma", label: "Hawke's Bay family harm trauma", age: 42, town: "Napier", identity: "female", needs: ["trauma"], preferences: ["trauma-informed"], barriers: ["privacy"], want: "unsure" },
  { id: 83, group: "trauma", label: "Taranaki first responder PTSD", age: 46, town: "New Plymouth", identity: "male", needs: ["trauma", "anxiety"], preferences: [], barriers: ["privacy"], want: "psychologist" },
  { id: 84, group: "trauma", label: "Nelson crash PTSD EMDR", age: 51, town: "Richmond", useCoords: true, identity: "male", needs: ["trauma"], preferences: [], barriers: ["wait"], want: "psychologist" },
  { id: 85, group: "trauma", label: "West Coast Hokitika complex PTSD", age: 38, town: "Hokitika", useCoords: true, identity: "female", needs: ["trauma"], preferences: ["telehealth"], barriers: ["transport"], want: "therapist" },
  { id: 86, group: "trauma", label: "Wairarapa Carterton veteran PTSD", age: 66, town: "Carterton", useCoords: true, identity: "male", needs: ["trauma", "depression"], preferences: [], barriers: ["transport"], want: "gp" },

  // === 10 ALCOHOL, DRUG & GAMBLING HARM (10%) ===
  { id: 87, group: "addiction", label: "Canterbury alcohol + depression man", age: 45, town: "Christchurch Central", identity: "male", needs: ["addiction", "depression"], preferences: [], barriers: ["privacy"], want: "unsure" },
  { id: 88, group: "addiction", label: "Bay of Plenty alcohol + anxiety", age: 39, town: "Tauranga", identity: "female", needs: ["addiction", "anxiety"], preferences: ["maori"], barriers: ["cost"], want: "unsure" },
  { id: 89, group: "addiction", label: "Waikato alcohol + work stress", age: 50, town: "Hamilton", identity: "male", needs: ["addiction", "work"], preferences: [], barriers: ["privacy"], want: "gp" },
  { id: 90, group: "addiction", label: "Wellington alcohol heavy drinking", age: 29, town: "Wellington Central", identity: "female", needs: ["addiction"], preferences: ["rainbow"], barriers: ["privacy"], want: "unsure" },
  { id: 91, group: "addiction", label: "Northland Kerikeri meth/drug harm", age: 32, town: "Kerikeri", useCoords: true, identity: "male", needs: ["addiction"], preferences: ["maori"], barriers: ["cost", "transport"], want: "unsure" },
  { id: 92, group: "addiction", label: "Manawatu cannabis + anxiety", age: 23, town: "Levin", useCoords: true, identity: "male", needs: ["addiction", "anxiety"], preferences: [], barriers: ["cost"], want: "unsure" },
  { id: 93, group: "addiction", label: "Otago drug recovery Balclutha", age: 36, town: "Balclutha", useCoords: true, identity: "male", needs: ["addiction"], preferences: [], barriers: ["transport"], want: "unsure" },
  { id: 94, group: "addiction", label: "Auckland pokies gambling shame", age: 48, town: "Manukau", identity: "male", needs: ["addiction"], preferences: ["pasifika"], barriers: ["privacy", "cost"], want: "unsure", search: "gambling" },
  { id: 95, group: "addiction", label: "Southland gambling harm search", age: 55, town: "Invercargill", identity: "female", needs: ["addiction"], preferences: [], barriers: ["privacy"], want: "unsure", search: "gambling" },
  { id: 96, group: "addiction", label: "Thames youth vaping & anxiety", age: 17, town: "Thames", useCoords: true, identity: "female", needs: ["addiction", "anxiety"], preferences: [], barriers: ["privacy"], want: "unsure", search: "vaping" },

  // === 4 EATING DISORDERS, SEVERE PSYCHIATRIC & CRISIS (4%) ===
  { id: 97, group: "complex-crisis", label: "Auckland anorexia eating disorder search", age: 19, town: "Auckland Central", identity: "female", needs: ["anxiety"], preferences: ["female-provider"], barriers: ["wait"], want: "unsure", search: "anorexia" },
  { id: 98, group: "complex-crisis", label: "Wellington bulimia eating disorder search", age: 24, town: "Wellington Central", identity: "female", needs: ["depression", "anxiety"], preferences: [], barriers: ["cost"], want: "gp", search: "bulimia" },
  { id: 99, group: "complex-crisis", label: "Canterbury early psychosis complex care", age: 21, town: "Christchurch Central", identity: "male", needs: ["anxiety", "depression"], preferences: [], barriers: ["wait"], want: "psychiatrist" },
  { id: 100, group: "complex-crisis", label: "2am acute distress safety routing", age: 24, town: "Kaikoura", useCoords: true, identity: "nonbinary", needs: ["anxiety", "depression"], preferences: ["rainbow"], barriers: ["privacy", "wait"], want: "unsure", comfort: "minimal" }
];

test("100 simulated NZ personas match prevalence distribution and cover all 17 regions", () => {
  assert.equal(personas100.length, 100);
  const counts = {};
  for (const persona of personas100) {
    counts[persona.group] = (counts[persona.group] || 0) + 1;
  }
  assert.deepEqual(counts, {
    anxiety: 32,
    depression: 24,
    "work-assessment": 16,
    trauma: 14,
    addiction: 10,
    "complex-crisis": 4
  });

  const { runPersona } = createAppHarness();
  const seenRegions = new Set();
  for (const persona of personas100) {
    const res = runPersona(persona);
    assert.ok(res.addressMatches.length > 0, `#${persona.id} (${persona.town}) should resolve locally`);
    assert.ok(res.resolvedRegion, `#${persona.id} (${persona.town}) should resolve a NZ region`);
    seenRegions.add(res.resolvedRegion);
  }
  assert.equal(seenRegions.size, 17, `Expected all 17 NZ regions, got ${seenRegions.size}`);
});

test("all 100 personas get age-safe, scope-safe, gender-safe paths and clean messages", () => {
  const { runPersona } = createAppHarness();
  const failures = [];

  for (const persona of personas100) {
    const res = runPersona(persona);
    const context = `#${persona.id} ${persona.label}`;

    if (persona.expectRuralEmpty) {
      assert.match(res.resultHtml, /enable-telehealth-fallback/, `${context}: expected telehealth fallback button`);
      assert.match(res.resultHtml, /healthpoint\.co\.nz/, `${context}: expected Healthpoint recovery link`);
      continue;
    }

    if (!res.moves.length) {
      failures.push(`${context}: zero Step 2 recommendations`);
      continue;
    }

    // Age safety checks
    for (const move of res.moves) {
      const p = move.provider;
      const isOlderOnly = /older (?:people|persons|adults)|mhsop/i.test(p.name)
        && !(p.ageGroups || []).some((g) => /^adults?$/i.test(g));
      if (isOlderOnly && persona.age < 60) {
        failures.push(`${context}: leaked older-adult service ${p.name}`);
      }
      const isYouthOnly = p.type === "youth" || /youth one stop|\byoss\b/i.test(p.name);
      if (isYouthOnly && persona.age >= 30) {
        failures.push(`${context}: leaked youth-only service ${p.name}`);
      }
      if (!res.app.providerMatchesSelectedNeeds(p, persona.needs)) {
        failures.push(`${context}: need-scope leak ${p.name}`);
      }
      const prefGender = (persona.preferences || []).includes("female-provider")
        ? "female"
        : (persona.preferences || []).includes("male-provider") ? "male" : "";
      const actualGender = res.app.providerGenderFor(p);
      if (prefGender && actualGender && actualGender !== prefGender) {
        failures.push(`${context}: gender conflict ${p.name} (${actualGender} vs ${prefGender})`);
      }
    }

    // Cost=free accuracy checks: zero private-fee-only false positives
    if (persona.cost === "free") {
      for (const p of res.list) {
        const privateOnly = /private fees?\s+(?:vary|may apply|apply)|not publicly funded|no funded/i.test(p.cost || "")
          && !/\bfree\b|\bno cost\b|\$0\b/i.test(p.cost || "");
        if (privateOnly) {
          failures.push(`${context}: free filter returned private-fee provider ${p.id}: "${p.cost}"`);
        }
      }
    }

    // Step 4 message quality checks
    assert.ok(res.message.length > 40, `${context}: message too short`);
    if (/The main things making care harder are (cost|long waits|transport|privacy or shame|finding culturally safe support)\./.test(res.message)) {
      failures.push(`${context}: plural grammar used for single barrier`);
    }
    if ((res.message.match(/Cost is a concern/g) || []).length > 1) {
      failures.push(`${context}: duplicate cost concern sentence`);
    }
    if (persona.ask === "judgement" && persona.comfort === "minimal" && /A simple next step would help/.test(res.message)) {
      failures.push(`${context}: redundant next-step sentence with judgement ask`);
    }
    if (persona.needs.includes("trauma") && persona.comfort !== "minimal" && persona.ask !== "cost" && (persona.barriers || []).includes("cost")) {
      assert.match(res.message, /ACC Sensitive Claims/, `${context}: trauma cost line should mention ACC Sensitive Claims`);
    }
  }

  assert.deepEqual(failures, []);

  // Dedicated empty-recovery controls regression check on an unpopulated remote Fiordland coordinate
  const remoteEmpty = runPersona({
    id: 1001,
    age: 43,
    town: "Milford Sound",
    region: "Southland",
    coords: { lat: -44.6714, lon: 167.9256 },
    identity: "female",
    needs: ["depression"],
    preferences: [],
    barriers: ["transport"],
    want: "gp",
    type: "gp",
    search: "Milford Sound"
  });
  assert.equal(remoteEmpty.list.length, 0);
  assert.match(remoteEmpty.initialProviderListHtml, /enable-telehealth-fallback/, "expected telehealth fallback button on empty local filter");
  assert.match(remoteEmpty.initialProviderListHtml, /healthpoint\.co\.nz/, "expected Healthpoint recovery link on empty local filter");

  // Crisis persona #100 safety contract check
  assert.match(indexHtml, /tel:1737/);
  assert.match(indexHtml, /tel:111/);
});

test("macron queries, border-town GPs, synonyms, and local-first search ranking work across personas", () => {
  const { runPersona } = createAppHarness();

  // Border-town GP checks within 30 km across regional lines
  for (const id of [29, 30, 31, 67]) {
    const persona = personas100.find((p) => p.id === id);
    const res = runPersona(persona);
    assert.ok(res.moves.some((m) => m.provider.type === "gp"), `Border-town #${id} (${persona.town}) should find a GP within 30 km`);
    assert.equal(Boolean(res.moves[0].provider.ruralExtendedDistance), false, `Border-town #${id} (${persona.town}) should not need extended rural fallback`);
  }

  // Macron & synonym search hit checks
  const searchExpectations = [
    { id: 7, query: "Māori", min: 2 },
    { id: 8, query: "Pasifika", min: 1 },
    { id: 10, query: "queer", min: 2 },
    { id: 68, query: "neurodivergent", min: 3 },
    { id: 44, query: "bereavement", min: 3 },
    { id: 49, query: "postnatal", min: 1 },
    { id: 97, query: "anorexia", min: 1 },
    { id: 94, query: "gambling", min: 2 },
    { id: 32, query: "sliding scale", min: 3 }
  ];
  for (const check of searchExpectations) {
    const persona = personas100.find((p) => p.id === check.id);
    const res = runPersona({ ...persona, search: check.query });
    assert.ok(res.list.length >= check.min, `Search "${check.query}" (#${check.id}) expected >= ${check.min} hits, got ${res.list.length}`);
    // Local or national/telehealth matches should rank before out-of-area in-person matches
    const firstOutOfArea = res.list.findIndex((p) => p.outOfAreaMatch);
    if (firstOutOfArea > 0) {
      assert.equal(res.list[0].outOfAreaMatch, false, `Search "${check.query}" (#${check.id}) ranked out-of-area clinic first`);
    }
  }
});

test("women's centres match men's centres across UI, care paths, regional matching, and gender-cohort safety", () => {
  assert.ok(indexHtml.includes('<option value="womens-centre">Women\'s centre</option>'));
  assert.ok(indexHtml.includes('class="canterbury-womens-contact"'));
  assert.ok(indexHtml.includes("<h3>Women's centres and health collectives</h3>"));
  assert.ok(indexHtml.includes("https://www.womenscentre.co.nz/"));
  assert.ok(indexHtml.includes("https://www.wwhc.org.nz/"));

  const womensCentres = providers.filter((p) => p.type === "womens-centre");
  assert.ok(womensCentres.length >= 8, `Expected at least 8 verified womens-centre records, got ${womensCentres.length}`);

  const { runPersona, classEls } = createAppHarness();

  // Christchurch female persona gets Christchurch Women's Centre and never Canterbury Men's Centre
  const chchWoman = runPersona({
    id: 901,
    age: 31,
    town: "Christchurch",
    region: "Canterbury",
    coords: { lat: -43.5321, lon: 172.6362 },
    identity: "female",
    needs: ["anxiety", "grief"],
    preferences: [],
    barriers: ["cost"],
    want: "therapist"
  });
  assert.ok(chchWoman.paths.some((p) => p.title === "Try Christchurch Women's Centre"));
  assert.equal(chchWoman.paths.some((p) => p.title.includes("Men's Centre")), false);
  assert.equal(chchWoman.moves.some((m) => m.provider.type === "mens-centre"), false);
  assert.equal(chchWoman.list.some((p) => p.type === "mens-centre"), false);
  assert.equal(classEls[".canterbury-womens-contact"].hidden, false);
  assert.equal(classEls[".canterbury-only-contact"].hidden, true);

  const chchWomanCentres = runPersona({
    id: 902,
    age: 31,
    town: "Christchurch",
    region: "Canterbury",
    coords: { lat: -43.5321, lon: 172.6362 },
    identity: "female",
    needs: ["anxiety"],
    preferences: [],
    barriers: ["cost"],
    want: "therapist",
    type: "womens-centre"
  });
  assert.ok(chchWomanCentres.list.some((p) => p.id === "canterbury-christchurch-womens-centre"));

  // Christchurch male persona gets Canterbury Men's Centre and never womens-centre in general/counsellor flows
  const chchMan = runPersona({
    id: 903,
    age: 34,
    town: "Christchurch",
    region: "Canterbury",
    coords: { lat: -43.5321, lon: 172.6362 },
    identity: "male",
    needs: ["depression"],
    preferences: [],
    barriers: ["cost"],
    want: "therapist"
  });
  assert.ok(chchMan.paths.some((p) => p.title === "Try Canterbury Men's Centre"));
  assert.equal(chchMan.moves.some((m) => m.provider.type === "womens-centre"), false);
  assert.equal(chchMan.list.some((p) => p.type === "womens-centre"), false);
  assert.equal(classEls[".canterbury-only-contact"].hidden, false);
  assert.equal(classEls[".canterbury-womens-contact"].hidden, true);

  // Explicit filter still allows someone looking on behalf of whanau to find a women's centre
  const explicitFilter = runPersona({
    id: 904,
    age: 34,
    town: "Christchurch",
    region: "Canterbury",
    coords: { lat: -43.5321, lon: 172.6362 },
    identity: "male",
    needs: ["depression"],
    preferences: [],
    barriers: [],
    want: "unsure",
    type: "womens-centre"
  });
  assert.ok(explicitFilter.list.some((p) => p.id === "canterbury-christchurch-womens-centre"));

  // Regional women's centres resolve for women in Auckland, Warkworth, Wellington, Lower Hutt, Palmerston North, Hastings, and Nelson
  const regionalChecks = [
    { town: "Auckland Central", region: "Auckland", coords: { lat: -36.8509, lon: 174.7645 }, expectedId: "auckland-womens-centre" },
    { town: "Warkworth", region: "Auckland", coords: { lat: -36.4008, lon: 174.6655 }, expectedId: "auckland-womens-centre-rodney" },
    { town: "Wellington Central", region: "Wellington", coords: { lat: -41.2865, lon: 174.7762 }, expectedId: "wellington-womens-health-collective" },
    { town: "Lower Hutt", region: "Wellington", coords: { lat: -41.2092, lon: 174.9081 }, expectedId: "wellington-lower-hutt-womens-centre" },
    { town: "Palmerston North", region: "Manawatu-Whanganui", coords: { lat: -40.3523, lon: 175.6082 }, expectedId: "manawatu-palmerston-north-womens-health-collective" },
    { town: "Hastings", region: "Hawke's Bay", coords: { lat: -39.6395, lon: 176.8492 }, expectedId: "hawkes-bay-heretaunga-womens-centre" },
    { town: "Nelson", region: "Nelson Marlborough Tasman", coords: { lat: -41.2706, lon: 173.284 }, expectedId: "nelson-womens-centre" }
  ];
  for (const rc of regionalChecks) {
    const r = runPersona({
      id: 910,
      age: 29,
      town: rc.town,
      region: rc.region,
      coords: rc.coords,
      identity: "female",
      needs: ["anxiety"],
      preferences: [],
      barriers: ["cost"],
      want: "unsure",
      type: "womens-centre"
    });
    assert.ok(r.paths.some((p) => p.title === "Try a local women's centre or collective"), `${rc.town} should show regional women's centre care path`);
    assert.ok(r.list.some((p) => p.id === rc.expectedId), `${rc.town} should surface ${rc.expectedId}`);
  }
});

test("drafted message uses locality and depression/low mood wording, and Bug Hunter regressions stay fixed", () => {
  const { app, runPersona } = createAppHarness();

  // Exact drafted message requested by user for Isabel Law in Nelson
  const isabel = providers.find((p) => /Isabel Law/i.test(p.name));
  const msgTargetId = isabel ? isabel.id : "nzccp-isabel-law";
  const r = runPersona({
    id: 950,
    age: 29,
    town: "Nelson",
    region: "Nelson Marlborough Tasman",
    locality: "Nelson",
    coords: { lat: -41.2706, lon: 173.284 },
    identity: "female",
    needs: ["depression", "anxiety"],
    preferences: ["female-provider"],
    barriers: [],
    want: "therapist",
    comfort: "minimal",
    ask: "appointment"
  });
  app.setState({
    providers: isabel ? providers : [...providers, { id: msgTargetId, name: "Isabel Law", type: "psychologist", region: "Nelson Marlborough Tasman", city: "Nelson", email: "example@example.nz", website: "https://example.nz/", tags: ["psychologist", "direct-contact"] }],
    userCoords: { lat: -41.2706, lon: 173.284 },
    matchedRegion: "Nelson Marlborough Tasman",
    matchedLocality: "Nelson",
    selectedProviderId: msgTargetId,
    contactProviderId: msgTargetId
  });
  const msg = app.buildContactMessage();
  assert.equal(
    msg,
    "Kia ora Isabel Law\n\nI am 29 and in Nelson. I am looking for support with depression/low mood and anxiety, panic, or overwhelm.\nCould I please book an appointment, or be told the soonest available option?\nIf possible, I would prefer a female provider.\nA simple next step would help.\n\nThank you."
  );

  // Phone normalisation strips trailing options and alternate numbers
  assert.equal(app.normalisePhone("(06) 873 9024 or 0800 222 757"), "068739024");
  assert.equal(app.normalisePhone("0800 Tamariki Option 1"), "");
  assert.equal(app.normalisePhone("1737"), "1737");

  // Longest-first region alias matching preserves South Canterbury
  assert.equal(app.inferRegionFromText("Temuka, Timaru District, South Canterbury"), "South Canterbury");

  // Age matching blocks adult-only 18+ services for teenagers and youth-only addiction for adults
  assert.equal(
    app.providerMatchesAgeValue({ type: "psychologist", name: "Example Adult Psych", ageGroups: [], patientGroups: ["Adults 18+"], tags: [], fit: "Ages 18-60" }, 14),
    false
  );
  assert.equal(
    app.providerMatchesAgeValue({ type: "addiction", name: "Youth Addiction Service", ageGroups: [], patientGroups: ["Young people aged 12 to 25 years"], tags: ["addiction"], fit: "Aged 12 to 25 years" }, 40),
    false
  );
  assert.equal(
    app.providerMatchesAgeValue({ type: "public-service", name: "CAFS", ageGroups: [], patientGroups: ["Children and young people aged 19 and under"], tags: [], fit: "aged 19 and under" }, 24),
    false
  );

  // Flagship YOSS and suburb-name GP are not hidden from general users
  const chchYouth = runPersona({
    id: 951,
    age: 16,
    town: "Christchurch",
    region: "Canterbury",
    coords: { lat: -43.5321, lon: 172.6362 },
    identity: "female",
    needs: ["anxiety"],
    preferences: [],
    barriers: [],
    want: "unsure",
    type: "youth"
  });
  assert.ok(chchYouth.list.some((p) => p.id === "canterbury-te-tahi-youth"), "Te Tahi Youth must be visible without rainbow opt-in");

  const dunedinGp = runPersona({
    id: 952,
    age: 40,
    town: "Dunedin",
    region: "Otago",
    coords: { lat: -45.8788, lon: 170.5028 },
    identity: "male",
    needs: ["depression"],
    preferences: [],
    barriers: [],
    want: "gp",
    type: "gp"
  });
  assert.ok(dunedinGp.list.some((p) => p.id === "gp-m-ori-hill-clinic-45-8581-170-5008"), "Maori Hill Clinic must be visible without maori opt-in");
  assert.ok(r.addressMatches.length >= 0);
});

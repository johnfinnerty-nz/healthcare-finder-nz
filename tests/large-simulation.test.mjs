import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const providersJsonText = fs.readFileSync("providers.json", "utf8");
const scriptSrc = fs.readFileSync("script.js", "utf8");

function createIntraRealmSimulationHarness() {
  const sandbox = {
    URL,
    AbortController,
    console,
    __providersJsonText: providersJsonText
  };
  vm.createContext(sandbox);

  // Build DOM stubs and parse providers.json inside the VM realm so all objects stay intra-realm.
  vm.runInContext(
    `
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
    const checkboxByName = { need: [], preference: [], barrier: [] };

    for (const v of ["depression", "anxiety", "trauma", "addiction", "work", "grief", "assessment"]) {
      const el = makeElement("need-" + v, "input");
      el.type = "checkbox";
      el.name = "need";
      el.value = v;
      checkboxes.push(el);
      checkboxByName.need.push(el);
    }
    for (const v of ["maori", "pasifika", "asian", "rainbow", "trauma-informed", "telehealth", "female-provider", "male-provider"]) {
      const el = makeElement("pref-" + v, "input");
      el.type = "checkbox";
      el.name = "preference";
      el.value = v;
      checkboxes.push(el);
      checkboxByName.preference.push(el);
    }
    for (const v of ["cost", "wait", "transport", "privacy", "culture"]) {
      const el = makeElement("bar-" + v, "input");
      el.type = "checkbox";
      el.name = "barrier";
      el.value = v;
      checkboxes.push(el);
      checkboxByName.barrier.push(el);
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

    globalThis.document = {
      querySelector(sel) {
        if (sel.charCodeAt(0) === 35) return elementsById[sel.slice(1)] || makeElement(sel.slice(1));
        if (classEls[sel]) return classEls[sel];
        const match = sel.match(/^input\\[name="([^"]+)"\\]\\[value="([^"]+)"\\]$/);
        if (match) return checkboxes.find((c) => c.name === match[1] && c.value === match[2]) || null;
        return makeElement(sel);
      },
      querySelectorAll(sel) {
        if (sel === 'input[name="need"]:checked') return checkboxByName.need.filter((c) => c.checked);
        if (sel === 'input[name="preference"]:checked') return checkboxByName.preference.filter((c) => c.checked);
        if (sel === 'input[name="barrier"]:checked') return checkboxByName.barrier.filter((c) => c.checked);
        return [];
      }
    };

    globalThis.window = {};
    globalThis.navigator = { clipboard: { writeText: async () => {} } };
    globalThis.CSS = { supports: () => true };
    globalThis.setTimeout = () => 1;
    globalThis.clearTimeout = () => {};
    globalThis.requestAnimationFrame = (fn) => fn();
    globalThis.fetch = async () => ({ ok: false });
    `,
    sandbox
  );

  vm.runInContext(
    `${scriptSrc}
    providers = JSON.parse(__providersJsonText);

    function configureSimulation({
      age = 30,
      identity = "female",
      region = "Auckland",
      coords = null,
      want = "unsure",
      needs = ["anxiety"],
      preferences = [],
      barriers = [],
      type = "all",
      cost = "any",
      search = ""
    }) {
      elementsById.age.value = String(age);
      elementsById.identity.value = identity;
      elementsById.contactPreference.value = want;
      elementsById.providerType.value = type;
      elementsById.providerCost.value = cost;
      elementsById.providerSearch.value = search;

      for (let i = 0; i < checkboxByName.need.length; i += 1) {
        const el = checkboxByName.need[i];
        el.checked = needs.includes(el.value);
      }
      for (let i = 0; i < checkboxByName.preference.length; i += 1) {
        const el = checkboxByName.preference[i];
        el.checked = preferences.includes(el.value);
      }
      for (let i = 0; i < checkboxByName.barrier.length; i += 1) {
        const el = checkboxByName.barrier[i];
        el.checked = barriers.includes(el.value);
      }

      userCoords = coords;
      matchedRegion = region;
      selectedProviderId = "";
      contactProviderId = "";
    }

    globalThis.__sim = {
      runTownSuite() {
        const failures = [];
        let scenarios = 0;
        const places = fallbackAddressPlaces;
        if (places.length < 95) {
          failures.push("Expected at least 95 NZ places, found " + places.length);
        }

        const macronTownChecks = [
          { query: "Whang\\u0101rei", region: "Northland" },
          { query: "M\\u0101ngere", region: "Auckland" },
          { query: "Taup\\u014d", region: "Rotorua and Taupo" },
          { query: "Tair\\u0101whiti", region: "Tairawhiti" },
          { query: "Whakat\\u0101ne", region: "Bay of Plenty" },
          { query: "\\u014cp\\u014dtiki", region: "Bay of Plenty" },
          { query: "T\\u016brangi", region: "Rotorua and Taupo" },
          { query: "H\\u0101wera", region: "Taranaki" },
          { query: "\\u014ctaki", region: "Wellington" },
          { query: "K\\u0101piti", region: "Wellington" },
          { query: "Kaik\\u014dura", region: "Canterbury" },
          { query: "W\\u0101naka", region: "Otago" }
        ];

        for (const item of macronTownChecks) {
          scenarios += 1;
          const matches = localAddressMatches(item.query, 5);
          const resolved = (matches[0] && regionFromAddressMatch(matches[0])) || inferRegionFromText(item.query);
          if (resolved !== item.region) {
            failures.push("Macron place resolution failed for " + item.query + ": got " + resolved + ", expected " + item.region);
          }
        }

        const wants = ["unsure", "gp", "therapist", "psychologist", "psychiatrist"];
        const borderGpTowns = new Set(["Whakatane", "Tokoroa", "Otaki", "Paeroa"]);

        for (const place of places) {
          scenarios += 1;
          const matches = localAddressMatches(place.name, 5);
          const resolved = (matches[0] && regionFromAddressMatch(matches[0])) || inferRegionFromText(place.name);
          if (resolved !== place.region) {
            failures.push("Offline place resolution failed for " + place.name + ": got " + resolved + ", expected " + place.region);
          }

          for (const want of wants) {
            scenarios += 1;
            const type = want === "unsure" ? "all" : (want === "therapist" ? "counsellor" : want);
            configureSimulation({
              age: 32,
              identity: "female",
              region: place.region,
              coords: { lat: place.lat, lon: place.lon },
              want,
              type,
              needs: ["anxiety", "depression"]
            });

            const moves = recommendedMoves();
            const list = filteredProviders();
            if (!moves.length) {
              failures.push("Zero recommendedMoves for town " + place.name + " (" + place.region + ") want=" + want);
            }
            if (!list.length) {
              failures.push("Zero filteredProviders for town " + place.name + " (" + place.region + ") want=" + want + " type=" + type);
            }
            if (want === "gp" && borderGpTowns.has(place.name)) {
              if (!moves.some((m) => m.provider.type === "gp" && !m.provider.ruralExtendedDistance)) {
                failures.push("Border town " + place.name + " did not reach a GP within 30 km");
              }
            }
          }
        }

        return { scenarios, failures, townCount: places.length };
      },

      runRegionTypeCostSuite() {
        const failures = [];
        let scenarios = 0;
        const regions = regionCentres.map((r) => r.region);
        const types = [
          "all", "gp", "counsellor", "psychologist", "psychiatrist", "helpline",
          "mens-centre", "womens-centre", "youth", "addiction", "directory", "public-service"
        ];
        const costs = ["any", "free", "winz"];
        const privateOnlyPattern = /private fees?\\s+(?:vary|may apply|apply)|not publicly funded|no funded|private pay only/i;
        const explicitFreePattern = /\\bfree\\b|\\bno cost\\b|\\bzero cost\\b|\\$0\\b/i;

        for (const region of regions) {
          for (const type of types) {
            for (const cost of costs) {
              scenarios += 1;
              const identity = type === "mens-centre" ? "male" : "female";
              const age = type === "youth" ? 19 : 30;
              const needs = type === "addiction" ? ["addiction"] : ["anxiety", "depression"];

              configureSimulation({
                age,
                identity,
                region,
                coords: null,
                want: "unsure",
                type,
                cost,
                needs
              });

              const list = filteredProviders();
              if (!list.length) {
                failures.push("Empty filteredProviders for region=" + region + " type=" + type + " cost=" + cost);
                continue;
              }

              if (cost === "free") {
                for (const p of list) {
                  if (isDirectoryLike(p)) continue;
                  const costStr = p.cost || "";
                  if (privateOnlyPattern.test(costStr) && !explicitFreePattern.test(costStr)) {
                    failures.push("Private-fee-only leak under cost=free (" + region + "/" + type + "): " + p.id + " -> " + costStr);
                  }
                }
              }
            }
          }
        }

        return { scenarios, failures };
      },

      runCarePathChipsSuite() {
        const failures = [];
        let scenarios = 0;
        const regions = regionCentres.map((r) => r.region);
        const allNeeds = ["depression", "anxiety", "trauma", "addiction", "work", "grief", "assessment"];
        const identities = ["female", "male"];

        for (const region of regions) {
          for (const need of allNeeds) {
            for (const identity of identities) {
              configureSimulation({
                age: 22,
                identity,
                region,
                coords: null,
                want: "unsure",
                needs: [need],
                barriers: ["cost"]
              });

              const paths = buildPaths();
              const chips = pathFilterOptions(paths);
              if (!chips.length) {
                failures.push("Zero chips generated for " + region + " need=" + need);
                continue;
              }

              for (const chip of chips) {
                scenarios += 1;
                configureSimulation({
                  age: 22,
                  identity,
                  region,
                  coords: null,
                  want: "unsure",
                  needs: [need],
                  barriers: ["cost"],
                  type: chip.type || "all",
                  search: chip.search || ""
                });

                const list = filteredProviders();
                if (!list.length) {
                  failures.push("Chip click returned 0 results: " + region + " | need=" + need + " | identity=" + identity + " | chip=" + chip.label);
                }
              }
            }
          }
        }

        return { scenarios, failures };
      },

      runPreferencesAndAgeCohortsSuite() {
        const failures = [];
        let scenarios = 0;
        const regions = regionCentres.map((r) => r.region);
        const preferencesList = [
          "maori", "pasifika", "asian", "rainbow",
          "trauma-informed", "telehealth", "female-provider", "male-provider"
        ];
        const optInSet = new Set(["maori", "pasifika", "asian", "rainbow"]);
        const ageCohorts = [11, 15, 20, 35, 74];
        const identities = ["female", "male", "nonbinary"];

        function verifyCohortSafety(contextLabel, age, identity, needs, preferences, moves, list) {
          const wantedGender = preferences.includes("female-provider")
            ? "female"
            : (preferences.includes("male-provider") ? "male" : "");

          for (const move of moves) {
            const p = move.provider;
            if (!providerMatchesAge(p)) {
              failures.push(contextLabel + ": providerMatchesAge false on recommended " + p.id);
            }
            const isOlderOnly = /older (?:people|persons|adults)|mhsop/i.test(p.name)
              && !(p.ageGroups || []).some((g) => /^adults?$/i.test(g));
            if (isOlderOnly && age < 60) {
              failures.push(contextLabel + ": older-adult-only leak " + p.id + " for age " + age);
            }
            const isYouthOnly = p.type === "youth" || /youth one stop|\\byoss\\b/i.test(p.name);
            if (isYouthOnly && age >= 30) {
              failures.push(contextLabel + ": youth-only leak " + p.id + " for age " + age);
            }
            if (!providerMatchesSelectedNeeds(p, needs)) {
              failures.push(contextLabel + ": need-scope leak " + p.id);
            }
            const actualGender = providerGenderFor(p);
            if (wantedGender && actualGender && actualGender !== wantedGender) {
              failures.push(contextLabel + ": gender conflict on " + p.id + " (" + actualGender + " vs " + wantedGender + ")");
            }
            if (identity === "female" && p.type === "mens-centre") {
              failures.push(contextLabel + ": mens-centre leaked to female user (" + p.id + ")");
            }
            if (identity === "male" && p.type === "womens-centre") {
              failures.push(contextLabel + ": womens-centre leaked to male user (" + p.id + ")");
            }
            if (identity === "nonbinary" && p.type === "womens-centre" && (p.tags || []).includes("women-only")) {
              failures.push(contextLabel + ": women-only centre leaked to nonbinary user (" + p.id + ")");
            }
          }

          for (const p of list) {
            if (isDirectoryLike(p)) continue;
            if (!providerMatchesAge(p)) {
              failures.push(contextLabel + ": providerMatchesAge false on filtered " + p.id);
            }
            const actualGender = providerGenderFor(p);
            if (wantedGender && actualGender && actualGender !== wantedGender) {
              failures.push(contextLabel + ": filtered list gender conflict on " + p.id);
            }
            if (identity === "female" && p.type === "mens-centre") {
              failures.push(contextLabel + ": filtered list mens-centre leaked to female user (" + p.id + ")");
            }
            if (identity === "male" && p.type === "womens-centre") {
              failures.push(contextLabel + ": filtered list womens-centre leaked to male user (" + p.id + ")");
            }
            if (identity === "nonbinary" && p.type === "womens-centre" && (p.tags || []).includes("women-only")) {
              failures.push(contextLabel + ": filtered list women-only centre leaked to nonbinary user (" + p.id + ")");
            }
          }
        }

        for (const region of regions) {
          for (const pref of preferencesList) {
            for (const want of ["unsure", "therapist"]) {
              scenarios += 1;
              const identity = pref === "male-provider" ? "male" : "female";
              const needs = ["anxiety", "depression"];
              configureSimulation({
                age: 30,
                identity,
                region,
                coords: null,
                want,
                needs,
                preferences: [pref]
              });

              const moves = recommendedMoves();
              const list = filteredProviders();
              const label = "Pref(" + region + "," + pref + "," + want + ")";
              if (!moves.length) {
                failures.push(label + ": zero recommendedMoves");
                continue;
              }
              if (!list.length) {
                failures.push(label + ": zero filteredProviders");
              }
              if (optInSet.has(pref) && !moves.some((m) => (m.provider.tags || []).includes(pref))) {
                failures.push(label + ": top 3 moves missing opt-in tag " + pref);
              }
              verifyCohortSafety(label, 30, identity, needs, [pref], moves, list);
            }
          }

          for (const age of ageCohorts) {
            for (const identity of identities) {
              scenarios += 1;
              const needs = ["anxiety"];
              configureSimulation({
                age,
                identity,
                region,
                coords: null,
                want: "unsure",
                needs,
                preferences: []
              });

              const moves = recommendedMoves();
              const list = filteredProviders();
              const label = "AgeCohort(" + region + ",age=" + age + "," + identity + ")";
              if (!moves.length) {
                failures.push(label + ": zero recommendedMoves");
                continue;
              }
              if (!list.length) {
                failures.push(label + ": zero filteredProviders");
              }
              verifyCohortSafety(label, age, identity, needs, [], moves, list);
            }
          }
        }

        return { scenarios, failures };
      },

      runSearchAndSpecialtySuite() {
        const failures = [];
        let scenarios = 0;

        const searchQueries = [
          "domestic violence",
          "divorce",
          "ADHD",
          "autism",
          "postnatal",
          "bereavement",
          "gambling",
          "kaupapa Maori",
          "Pasifika",
          "womens centre",
          "mens centre",
          "WINZ",
          "ACC sensitive claims",
          "kaupapa M\\u0101ori",
          "M\\u0101ori",
          "t\\u0101ngata whenua",
          "tikanga",
          "Pacific",
          "Samoan",
          "Tongan",
          "Asian",
          "Mandarin",
          "Cantonese",
          "Rainbow",
          "LGBTQIA",
          "queer",
          "transgender",
          "takat\\u0101pui",
          "non-binary",
          "family violence",
          "family harm",
          "sexual harm",
          "PTSD",
          "EMDR",
          "trauma",
          "separation",
          "couples",
          "marriage",
          "wh\\u0101nau",
          "grief",
          "neurodivergent",
          "ASD",
          "perinatal",
          "maternal",
          "anorexia",
          "bulimia",
          "disordered eating",
          "alcohol",
          "drug",
          "meth",
          "cannabis",
          "pokies",
          "vaping",
          "sliding scale",
          "low cost",
          "free counselling",
          "telehealth",
          "online therapy",
          "rangatahi",
          "tamariki",
          "w\\u0101hine",
          "t\\u0101ne",
          "OCD",
          "bipolar"
        ];

        const searchRegions = ["Auckland", "Wellington", "Canterbury", "Otago", "Northland", "West Coast"];
        for (const region of searchRegions) {
          for (const query of searchQueries) {
            scenarios += 1;
            configureSimulation({
              age: 30,
              identity: "female",
              region,
              coords: null,
              want: "unsure",
              type: "all",
              cost: "any",
              needs: ["anxiety"],
              search: query
            });

            const list = filteredProviders();
            if (!list.length) {
              failures.push("Search query returned 0 results: region=" + region + " query=" + query);
              continue;
            }

            const hasInAreaOrNational = list.some((p) => !p.outOfAreaMatch);
            if (hasInAreaOrNational && list[0].outOfAreaMatch) {
              failures.push("Out-of-area clinic ranked ahead of local/national match: region=" + region + " query=" + query + " top=" + list[0].id);
            }
          }
        }

        const regions = regionCentres.map((r) => r.region);
        const specificNeeds = ["trauma", "addiction", "assessment", "grief"];
        const flows = [
          { want: "unsure", preferences: [] },
          { want: "therapist", preferences: [] },
          { want: "psychologist", preferences: [] },
          { want: "therapist", preferences: ["telehealth"] }
        ];

        for (const region of regions) {
          for (const need of specificNeeds) {
            for (const flow of flows) {
              scenarios += 1;
              configureSimulation({
                age: 32,
                identity: "female",
                region,
                coords: null,
                want: flow.want,
                needs: [need],
                preferences: flow.preferences
              });

              const moves = recommendedMoves();
              if (!moves.length) {
                failures.push("Zero recommendedMoves for specialty check: " + region + " | " + need + " | " + flow.want);
                continue;
              }

              const prefType = selectedContactType();
              const pool = recommendationCandidates(prefType);
              const wantsTelehealth = flow.preferences.includes("telehealth");
              const isSpecialist = (p) => (p.tags || []).includes(need) || hasAdvertisedSpecialtyMatch(p, need);
              const hasSameModalitySpecialist = wantsTelehealth || flow.want === "unsure"
                ? pool.some(isSpecialist)
                : pool.some((p) => isSpecialist(p) && !isTelehealthProvider(p));

              if (hasSameModalitySpecialist && !moves.some((m) => isSpecialist(m.provider))) {
                failures.push("Top 3 moves missed available " + need + " specialist in " + region + " (" + flow.want + ")");
              }
            }
          }
        }

        return { scenarios, failures, queryCount: searchQueries.length };
      }
    };
    `,
    sandbox
  );

  return sandbox.__sim;
}

const sim = createIntraRealmSimulationHarness();
let totalSimulatedScenarios = 0;

test("95+ NZ urban, suburban, border, and rural towns resolve offline and surface options across all 5 intake flows", () => {
  const result = sim.runTownSuite();
  totalSimulatedScenarios += result.scenarios;
  assert.ok(result.townCount >= 95, `Expected at least 95 NZ towns, got ${result.townCount}`);
  assert.deepEqual([...result.failures], []);
});

test("all 17 NZ regions x 12 contact types x 3 cost filters return options with zero private-fee leaks under free", () => {
  const result = sim.runRegionTypeCostSuite();
  totalSimulatedScenarios += result.scenarios;
  assert.equal(result.scenarios, 17 * 12 * 3);
  assert.deepEqual([...result.failures], []);
});

test("all 17 NZ regions x 7 intake needs x Step 2 Care Path filter chips return non-empty results", () => {
  const result = sim.runCarePathChipsSuite();
  totalSimulatedScenarios += result.scenarios;
  assert.ok(result.scenarios >= 17 * 7 * 7);
  assert.deepEqual([...result.failures], []);
});

test("all 17 NZ regions x cultural, Rainbow, gender preferences and age cohorts surface safe matching recommendations", () => {
  const result = sim.runPreferencesAndAgeCohortsSuite();
  totalSimulatedScenarios += result.scenarios;
  assert.ok(result.scenarios >= 17 * (8 + 5));
  assert.deepEqual([...result.failures], []);
});

test("55+ NZ search queries and specific-need specialty flows rank relevant local or national matches first", (t) => {
  const result = sim.runSearchAndSpecialtySuite();
  totalSimulatedScenarios += result.scenarios;
  assert.ok(result.queryCount >= 55, `Expected at least 55 search queries, got ${result.queryCount}`);
  assert.deepEqual([...result.failures], []);
  assert.ok(
    totalSimulatedScenarios >= 2500,
    `Expected 2,500+ simulated NZ user journeys, executed ${totalSimulatedScenarios}`
  );
  t.diagnostic(`Verified ${totalSimulatedScenarios} simulated NZ user journeys (${result.queryCount} search queries)`);
});

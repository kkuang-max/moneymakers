// Pieces shared by the setup flow (welcome.html) and Settings (options.html).

const GOAL_SUGGESTIONS = [
  ["School break trip", 600],
  ["New laptop", 900],
  ["Concert tickets", 150],
  ["Emergency fund", 500],
];
const SKIP_CATEGORIES = ["groceries", "textbooks", "medicine", "bills", "gifts", "toiletries", "transit"];
const DEFAULT_SKIPS = ["groceries", "textbooks", "medicine"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// "Spring break trip $600" chips that fill in the goal fields.
function renderSuggestions(el, { name, amount, onPick }) {
  el.innerHTML = GOAL_SUGGESTIONS.map(([n, a]) => `<button type="button" data-name="${n}" data-amount="${a}">${n}<span>$${a}</span></button>`).join("");
  const sync = () => {
    for (const b of el.children) b.classList.toggle("on", b.dataset.name === name.value.trim() && b.dataset.amount === String(Number(amount.value)));
  };
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    name.value = b.dataset.name;
    amount.value = b.dataset.amount;
    sync();
    onPick?.();
  };
  name.addEventListener("input", sync);
  amount.addEventListener("input", sync);
  sync();
  return sync;
}

// Skip-list chips plus "Add a product or store" with removable items.
// state = { skips: [...categories], custom: [...words] }
function renderSkipEditor(root, state, onChange) {
  const chips = root.querySelector(".chips");
  const input = root.querySelector("input");
  const tokens = root.querySelector(".tokens");
  const draw = () => {
    chips.innerHTML = SKIP_CATEGORIES.map(
      (k) => `<button type="button" class="chip${state.skips.includes(k) ? " on" : ""}" data-skip="${k}" aria-pressed="${state.skips.includes(k)}"><img src="assets/ui/chip-check.svg" alt="" />${cap(k)}</button>`
    ).join("");
    tokens.innerHTML = "";
    for (const w of state.custom) {
      const t = document.createElement("span");
      t.className = "token";
      t.textContent = w;
      const x = document.createElement("button");
      x.type = "button";
      x.setAttribute("aria-label", `Remove ${w}`);
      x.innerHTML = `<img src="assets/ui/x-blue.svg" alt="" />`;
      x.onclick = () => {
        state.custom = state.custom.filter((c) => c !== w);
        draw();
        onChange();
      };
      t.append(x);
      tokens.append(t);
    }
  };
  chips.onclick = (e) => {
    const k = e.target.closest("[data-skip]")?.dataset.skip;
    if (!k) return;
    state.skips = state.skips.includes(k) ? state.skips.filter((s) => s !== k) : [...state.skips, k];
    draw();
    onChange();
  };
  const add = () => {
    const words = input.value.split(",").map((s) => s.trim()).filter(Boolean);
    if (!words.length) return;
    state.custom = [...new Set([...state.custom, ...words])];
    input.value = "";
    draw();
    onChange();
  };
  root.querySelector("[data-add]")?.addEventListener("click", add);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  });
  draw();
}

// "Groceries, Textbooks, Medicine and 2 more"
function skipSummary(skips, custom = []) {
  const all = [...SKIP_CATEGORIES.filter((k) => skips.includes(k)).map(cap), ...custom];
  if (!all.length) return "Nothing yet";
  return all.length <= 3 ? all.join(", ").replace(/, ([^,]*)$/, " and $1") : `${all.slice(0, 3).join(", ")} and ${all.length - 3} more`;
}

const splitCustom = (s) => String(s || "").split(",").map((w) => w.trim()).filter(Boolean);
const shortDate = (iso) => (iso ? new Date(`${iso}T00:00`).toLocaleDateString([], { month: "short", day: "numeric" }) : "");

// ---------- Sections shared word-for-word by setup and Settings ----------
// Setup shows one per step; Settings shows them all, in the same order.

const escHTML = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const SECTIONS = {
  goal: { label: "Savings goal", title: "What are you saving for?", sub: "Set a goal, and we’ll celebrate how you’re saving toward it. This is optional, and you can change it anytime." },
  skips: { label: "Skip these purchases", title: "What should we never ask about?", sub: "Essentials never trigger a quick check. Pick from the list or add your own." },
  character: { label: "Your character", title: "Pick your character in court", sub: "The defendant you play when a quick check goes to trial." },
  judge: {
    label: "AI judge",
    title: "Connect your AI judge",
    sub: "Use your own API key for an AI judge and witnesses (stored only in this browser, only sent to the provider you pick), or go without a key and use the scripted judge.",
  },
};

function goalFieldsHTML(s) {
  return `<div class="pick"><span class="tiny">Pick one to start</span><div class="suggest" id="suggest"></div></div>
    <div class="fields">
      <label class="field">Goal<input id="gname" placeholder="Spring break trip" value="${escHTML(s.goalName)}" /></label>
      <label class="field">Amount<input id="gamount" type="number" min="1" step="1" placeholder="600" value="${escHTML(s.goalAmount)}" /></label>
      <label class="field">Target date<input id="gdate" type="date" value="${escHTML(s.goalDate)}" /></label>
    </div>`;
}

function skipFieldsHTML() {
  return `<div id="skips" class="skips">
    <div class="chips"></div>
    <div class="add-row"><label class="field">Add a product or store<input placeholder="Contact lenses, Chegg" /></label><button class="btn secondary" type="button" data-add>Add</button></div>
    <div class="tokens"></div>
  </div>`;
}

function characterFieldsHTML(s) {
  return `<div class="defendants" role="radiogroup" aria-label="Your character">
    ${["1", "2"]
      .map(
        (v) => `<label class="defendant"><input type="radio" name="defendant" value="${v}"${(s.defendant || "1") === v ? " checked" : ""} />
          <img src="assets/characters/defendant-${v}.png" alt="" /><span>Defendant ${v}</span></label>`
      )
      .join("")}
  </div>`;
}

const PROVIDERS = {
  anthropic: {
    name: "Claude",
    by: "Anthropic API key",
    prefix: "sk-ant-",
    where: "Get one at platform.claude.com → API keys.",
    keyField: "anthropicKey",
    modelField: "anthropicModel",
    models: [
      ["claude-haiku-5-5", "Claude Haiku 5.5 · fastest, cheapest"],
      ["claude-sonnet-5-5", "Claude Sonnet 5.5 · better writing, slower"],
      ["claude-opus-5-5", "Claude Opus 5.5 · best, slowest and priciest"],
    ],
  },
  openrouter: {
    name: "Any model",
    by: "OpenRouter API key",
    prefix: "sk-or-",
    where: "Get one at openrouter.ai → Keys.",
    keyField: "openrouterKey",
    modelField: "openrouterModel",
    models: [
      ["anthropic/claude-haiku-5.5", "Claude Haiku 5.5 · $0.10 / $0.50 per M tokens"],
      ["deepseek/deepseek-v4-flash", "DeepSeek V4 Flash · $0.09 / $0.18"],
      ["openai/gpt-5-nano", "GPT-5 nano · $0.05 / $0.40"],
      ["google/gemini-3.1-flash-lite", "Gemini 3.1 Flash Lite · $0.25 / $1.50"],
    ],
  },
};

function judgeFieldsHTML() {
  return `<div class="judge-setup" id="judge">
    <div class="providers" role="radiogroup" aria-label="AI provider">
      ${Object.entries(PROVIDERS)
        .map(([id, p]) => `<label class="provider"><input type="radio" name="provider" value="${id}" /><b>${p.name}</b><span>${p.by}</span></label>`)
        .join("")}
      <label class="provider"><input type="radio" name="provider" value="scripted" /><b>No API key</b><span>Scripted judge, free</span></label>
    </div>
    <div class="key-fields" id="keyFields">
      <label class="field">Your API key
        <span class="key-row"><input id="apiKey" type="password" autocomplete="off" spellcheck="false" /><button type="button" class="btn secondary" data-show>Show</button></span>
      </label>
      <p class="hint-line" id="keyWhere"></p>
      <label class="field">Model<select id="model"></select></label>
    </div>
    <p class="scripted-note" id="scriptedNote" hidden>The judge and witnesses use the extension’s own written lines instead of AI: free, and no key needed. You can add a key any time in Settings.</p>
    <p class="key-status" id="keyStatus" role="status"></p>
  </div>`;
}

// Settings state shared by both pages.
function readSettings(settings) {
  // provider: "anthropic" | "openrouter" | "scripted" (no API key)
  const provider = settings.mode === "scripted" ? "scripted" : settings.provider || (settings.mode === "openrouter" ? "openrouter" : "anthropic");
  return {
    goalName: settings.goalName || "",
    goalAmount: settings.goalAmount || "",
    goalDate: settings.goalDate || "",
    skips: settings.skipCategories || [...DEFAULT_SKIPS],
    custom: splitCustom(settings.skipCustom),
    defendant: settings.defendant || "1",
    provider,
    anthropicKey: settings.anthropicKey || "",
    anthropicModel: settings.anthropicModel || PROVIDERS.anthropic.models[0][0],
    openrouterKey: settings.openrouterKey || "",
    openrouterModel: settings.openrouterModel || PROVIDERS.openrouter.models[0][0],
  };
}

function writeSettings(settings, s) {
  return {
    ...settings,
    goalName: s.goalName,
    goalAmount: s.goalAmount,
    goalDate: s.goalDate,
    skipCategories: s.skips,
    skipCustom: s.custom.join(", "),
    defendant: s.defendant,
    provider: s.provider,
    anthropicKey: s.anthropicKey,
    anthropicModel: s.anthropicModel,
    openrouterKey: s.openrouterKey,
    openrouterModel: s.openrouterModel,
    mode: s.provider, // the court runs on this: an AI provider, or "scripted"
  };
}

function wireGoal(root, s, onChange) {
  const name = root.querySelector("#gname"), amount = root.querySelector("#gamount"), date = root.querySelector("#gdate");
  const keep = () => {
    Object.assign(s, { goalName: name.value.trim(), goalAmount: amount.value ? String(Number(amount.value)) : "", goalDate: date.value });
    onChange?.();
  };
  renderSuggestions(root.querySelector("#suggest"), { name, amount, onPick: keep });
  for (const el of [name, amount, date]) el.addEventListener("input", keep);
  return { name, amount, date, keep };
}

function wireCharacter(root, s, onChange) {
  root.querySelector(".defendants").addEventListener("change", (e) => {
    if (e.target.name !== "defendant") return;
    s.defendant = e.target.value;
    onChange?.();
  });
}

const keyLooksRight = (provider, key) => key.startsWith(PROVIDERS[provider].prefix) && key.length > PROVIDERS[provider].prefix.length + 10;

// Provider choice, key (with format check) and model. Calls onChange after each edit.
function wireJudge(root, s, onChange) {
  const key = root.querySelector("#apiKey"), model = root.querySelector("#model"), status = root.querySelector("#keyStatus");
  const draw = () => {
    for (const r of root.querySelectorAll("input[name=provider]")) r.checked = r.value === s.provider;
    const scripted = s.provider === "scripted";
    root.querySelector("#keyFields").hidden = scripted;
    root.querySelector("#scriptedNote").hidden = !scripted;
    setKeyStatus(status, "");
    if (scripted) return;
    const p = PROVIDERS[s.provider];
    key.value = s[p.keyField];
    key.placeholder = `${p.prefix}…`;
    root.querySelector("#keyWhere").textContent = p.where;
    model.innerHTML = p.models.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
    model.value = s[p.modelField];
    setKeyStatus(status, "");
  };
  root.querySelector(".providers").addEventListener("change", (e) => {
    s.provider = e.target.value;
    draw();
    onChange?.();
  });
  key.addEventListener("input", () => {
    if (s.provider === "scripted") return;
    s[PROVIDERS[s.provider].keyField] = key.value.trim();
    setKeyStatus(status, "");
    onChange?.();
  });
  model.addEventListener("change", () => {
    if (s.provider === "scripted") return;
    s[PROVIDERS[s.provider].modelField] = model.value;
    onChange?.();
  });
  root.querySelector("[data-show]").onclick = (e) => {
    key.type = key.type === "password" ? "text" : "password";
    e.currentTarget.textContent = key.type === "password" ? "Show" : "Hide";
  };
  draw();
  return { key, status };
}

function setKeyStatus(el, text, tone = "") {
  el.textContent = text;
  el.className = `key-status ${tone}`;
}

// Format check, then a free call to the provider. Resolves true when the key works.
// Network trouble doesn't block: it says so and lets you carry on.
async function checkJudgeKey(s, status) {
  if (s.provider === "scripted") return setKeyStatus(status, ""), true; // no key to check
  const p = PROVIDERS[s.provider];
  const key = s[p.keyField];
  if (!key) return setKeyStatus(status, `Paste your ${p.by} to continue.`, "bad"), false;
  if (!keyLooksRight(s.provider, key)) return setKeyStatus(status, `That doesn’t look like an ${p.by}. It should start with “${p.prefix}”.`, "bad"), false;
  setKeyStatus(status, "Checking your key…");
  try {
    const r = await chrome.runtime.sendMessage({ type: "checkKey", provider: s.provider, key });
    if (r?.ok && r.valid) return setKeyStatus(status, "Key works. The judge is ready.", "good"), true;
    if (r?.ok && !r.valid) return setKeyStatus(status, `${p.name === "Claude" ? "Anthropic" : "OpenRouter"} didn’t accept that key. Check it and try again.`, "bad"), false;
    setKeyStatus(status, `Couldn’t check the key right now (${r?.error || "no answer"}). It’s saved; we’ll try it at your first trial.`, "warn");
    return true;
  } catch {
    setKeyStatus(status, "Couldn’t check the key right now. It’s saved; we’ll try it at your first trial.", "warn");
    return true;
  }
}

// True when the AI judge has a key in the right format for the chosen provider.
const judgeReady = (s) => s.provider === "scripted" || keyLooksRight(s.provider, s[PROVIDERS[s.provider].keyField] || "");
// One line describing the judge, for summaries.
function judgeSummary(s) {
  if (s.provider === "scripted") return ["Judge", "Scripted judge (no API key)"];
  const p = PROVIDERS[s.provider];
  const model = p.models.find(([v]) => v === s[p.modelField])?.[1].split(" · ")[0] || s[p.modelField];
  return ["AI judge", `${model} with your ${p.by}`];
}

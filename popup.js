// Toolbar popup (Figma "Home window": E15 no goal, E16 goal set): goal or savings, stats, recent cases.
const $ = (id) => document.getElementById(id);
const money = (n) => (n == null ? "" : Number.isInteger(+n) ? `$${+n}` : `$${(+n).toFixed(2)}`);
const NAMES = { judge: "The judge", witness: "Expert witness", defendant: "You", court: "The court" };

$("settings").onclick = () => chrome.runtime.openOptionsPage();
$("close").onclick = () => window.close();
$("setGoal").onclick = () => chrome.runtime.openOptionsPage();

const isSave = (h) => h.outcome === "saved" || h.outcome === "kept";

// Why the last checkout went through without a check-in (set by the content script).
async function renderNotice(lastSkip) {
  const box = $("notice");
  box.hidden = !lastSkip || Date.now() - lastSkip.date > 2 * 60 * 60 * 1000 || lastSkip.kind === "pass";
  if (box.hidden) return;
  box.querySelector("b").textContent = "Your last checkout wasn’t checked";
  $("noticeText").textContent = `On ${lastSkip.site.replace(/^www\./, "")}: ${lastSkip.reason[0].toUpperCase()}${lastSkip.reason.slice(1)}`;
  const act = $("noticeAct");
  if (lastSkip.kind === "never") {
    act.textContent = "Ask about it again";
    act.onclick = async () => {
      const { neverItems } = await chrome.storage.local.get({ neverItems: [] });
      await chrome.storage.local.set({ neverItems: neverItems.filter((t) => !lastSkip.never.includes(t)) });
      await chrome.storage.local.remove("lastSkip");
      render();
    };
  } else if (lastSkip.kind === "skiplist") {
    act.textContent = "Edit skip list";
    act.onclick = () => chrome.runtime.openOptionsPage();
  } else {
    act.textContent = "Dismiss";
    act.onclick = async () => {
      await chrome.storage.local.remove("lastSkip");
      render();
    };
  }
}

async function render() {
  const { history, settings, lastSkip } = await chrome.storage.local.get({ history: [], settings: {}, lastSkip: null });
  renderNotice(lastSkip);
  // No AI key yet (and not on the scripted court): say so, since trials need it.
  const keyless = settings.mode !== "scripted" && !(settings.mode === "openrouter" ? settings.openrouterKey : settings.anthropicKey);
  if ($("notice").hidden && keyless) {
    $("notice").hidden = false;
    $("notice").querySelector("b").textContent = "Add your API key to start trials";
    $("noticeText").textContent = "The judge runs on your own Claude (Anthropic) or OpenRouter key.";
    $("noticeAct").textContent = "Add key";
    $("noticeAct").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("options.html#judge") });
  }
  const saved = (Number(settings.savedSoFar) || 0) + history.filter(isSave).reduce((t, h) => t + (h.total || 0), 0);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  $("month").textContent = money(history.filter((h) => isSave(h) && h.date >= monthStart).reduce((t, h) => t + (h.total || 0), 0));
  $("cases").textContent = history.filter((h) => h.where === "courtroom").length;

  const target = Number(settings.goalAmount) || 0;
  const main = $("main");
  if (settings.goalName && target) {
    $("cta").hidden = true;
    const pct = Math.min(100, Math.round((saved / target) * 100));
    const by = settings.goalDate ? ` · by ${shortDate(settings.goalDate)}` : "";
    main.innerHTML = `<span class="tiny">Your goal</span><span class="big"></span><div class="bar"><i style="width:${pct}%"></i></div>
      <div class="row"><span class="blue">${money(saved)} saved</span><span class="muted">${money(Math.max(target - saved, 0))} to go${by}</span></div>`;
    main.querySelector(".big").textContent = settings.goalName;
  } else {
    // No goal: savings toward the next $100 milestone, plus the "Saving for something?" prompt.
    $("cta").hidden = false;
    const next = (Math.floor(saved / 100) + 1) * 100;
    main.innerHTML = `<span class="tiny">Your savings</span><span class="big">${money(saved)} saved</span><div class="bar"><i style="width:${Math.round((saved / next) * 100)}%"></i></div>
      <div class="row"><span class="blue">Next milestone ${money(next)}</span><span class="muted">${money(next - saved)} to go</span></div>`;
    const sug = $("suggest");
    sug.innerHTML = GOAL_SUGGESTIONS.map(([n, a]) => `<button type="button" data-name="${n}" data-amount="${a}">${n}<span>$${a}</span></button>`).join("");
    sug.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      await chrome.storage.local.set({ settings: { ...settings, goalName: b.dataset.name, goalAmount: b.dataset.amount } });
      render();
    };
  }

  $("recentTitle").hidden = $("history").hidden = !history.length;
  if (!history.length) return;
  const list = $("history");
  list.innerHTML = "";
  for (const h of history.slice(0, 8)) {
    const [icon, cls, tag, tagCls] =
      isSave(h) ? ["case-saved.svg", "", `Saved ${money(h.total)}`, "blue"]
      : h.outcome === "approved" ? ["case-approved.svg", "green", "Case approved", "green"]
      : h.outcome === "never" ? ["clock.svg", "plain", "Won't ask again", ""]
      : h.outcome === "not now" ? ["clock.svg", "plain", "Not now", ""]
      : h.outcome === "left" ? ["clock.svg", "plain", "Left trial", ""]
      : ["case-approved.svg", "plain", "Bought", ""];
    const li = document.createElement("li");
    const when = new Date(h.date).toDateString() === new Date().toDateString() ? "Today" : new Date(h.date).toLocaleDateString([], { month: "short", day: "numeric" });
    const where = h.where === "courtroom" ? "Courtroom" : isSave(h) ? "Skipped at checkout" : "Checkout";
    li.innerHTML = `<span class="ic ${cls}"><img src="assets/ui/${icon}" alt="" /></span><span class="t"><b></b><span>${when} · ${where}</span></span><span class="tag ${tagCls}">${tag}</span><button class="remove" aria-label="Remove from history" title="Remove from history"><img src="assets/ui/close-18.svg" alt="" /></button>`;
    li.querySelector("b").textContent = h.title;
    li.title = "Show transcript";
    li.tabIndex = 0;
    li.onclick = li.onkeydown = (e) => (e.type === "click" || e.key === "Enter") && showTranscript(h);
    // The x removes this case from the history (and from the savings it added up to).
    li.querySelector(".remove").onclick = async (e) => {
      e.stopPropagation();
      const { history: all } = await chrome.storage.local.get({ history: [] });
      const i = all.findIndex((x) => x.date === h.date && x.title === h.title);
      if (i >= 0) all.splice(i, 1);
      await chrome.storage.local.set({ history: all });
      $("tx").hidden = true;
      render();
    };
    li.querySelector(".remove").onkeydown = (e) => e.stopPropagation();
    list.appendChild(li);
  }
}
render();

// Wishlist: items you chose "Add to wishlist" on after saving. Click to open, × to remove.
async function renderWishlist() {
  const { wishlist } = await chrome.storage.local.get({ wishlist: [] });
  const list = $("wishlist");
  $("wishTitle").hidden = list.hidden = !wishlist.length;
  list.innerHTML = "";
  for (const w of wishlist.slice(0, 12)) {
    const li = document.createElement("li");
    const when = new Date(w.date).toLocaleDateString([], { month: "short", day: "numeric" });
    li.innerHTML = `<span class="ic"><img src="assets/ui/star.svg" alt="" /></span><span class="t"><b></b><span>Added ${when}</span></span>${w.total != null ? `<span class="tag">${money(w.total)}</span>` : ""}<button class="remove" aria-label="Remove from wishlist" title="Remove from wishlist"><img src="assets/ui/close-18.svg" alt="" /></button>`;
    li.querySelector("b").textContent = w.title;
    li.title = w.url ? "Open the product page" : "";
    li.tabIndex = 0;
    li.onclick = li.onkeydown = (e) => (e.type === "click" || e.key === "Enter") && w.url && chrome.tabs.create({ url: w.url });
    li.querySelector(".remove").onclick = async (e) => {
      e.stopPropagation();
      const { wishlist: all } = await chrome.storage.local.get({ wishlist: [] });
      await chrome.storage.local.set({ wishlist: all.filter((x) => !(x.title === w.title && x.date === w.date)) });
      renderWishlist();
    };
    li.querySelector(".remove").onkeydown = (e) => e.stopPropagation();
    list.appendChild(li);
  }
}
renderWishlist();

function showTranscript(h) {
  const tx = $("tx");
  const lines = h.transcript || [];
  tx.innerHTML = "";
  if (!lines.length) tx.append(Object.assign(document.createElement("p"), { textContent: "No courtroom transcript for this one." }));
  for (const l of lines) {
    const p = document.createElement("p");
    if (l.role === "court") {
      p.className = "court";
      p.textContent = l.text;
    } else {
      const b = document.createElement("b");
      b.textContent = `${NAMES[l.role] || l.role}: `;
      p.append(b, l.text);
    }
    tx.append(p);
  }
  if (lines.length) {
    const plain = [`${h.title} (${money(h.total) || "no price"}) -> ${h.verdict || ""} / ${h.outcome}`, ...lines.map((l) => (l.role === "court" ? `[${l.text}]` : `${NAMES[l.role] || l.role}: ${l.text}`))].join("\n");
    const copy = Object.assign(document.createElement("button"), { className: "btn small", textContent: "Copy transcript" });
    copy.onclick = async () => {
      await navigator.clipboard.writeText(plain);
      copy.textContent = "Copied";
    };
    tx.append(copy);
  }
  tx.hidden = false;
  tx.scrollIntoView({ block: "nearest" });
}

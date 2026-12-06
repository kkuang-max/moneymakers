// Settings page. Same sections, order and words as the setup flow (see shared.js).
// Skip list and character save as you go; the goal and the AI judge save with their buttons.
const $ = (id) => document.getElementById(id);
const status = $("status");
let s = readSettings({});

function flash(msg) {
  status.textContent = msg;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => (status.textContent = ""), 2500);
}

async function save(msg = "Saved", extra = {}) {
  const { settings = {} } = await chrome.storage.local.get("settings");
  await chrome.storage.local.set({ settings: { ...writeSettings(settings, s), ...extra } });
  flash(msg);
  syncJudgeMissing();
}

const hasGoal = () => !!(s.goalName && Number(s.goalAmount));
function syncGoalButtons() {
  $("updateGoal").textContent = hasGoal() ? "Update goal" : "Save goal";
  $("removeGoal").hidden = !hasGoal();
}
function syncJudgeMissing() {
  $("judgeMissing").hidden = s.scripted || judgeReady(s);
}

for (const el of document.querySelectorAll("[data-title]")) el.textContent = SECTIONS[el.dataset.title].title;
for (const el of document.querySelectorAll("[data-sub]")) el.textContent = SECTIONS[el.dataset.sub].sub;

chrome.storage.local.get({ settings: {} }).then(({ settings }) => {
  s = readSettings(settings);
  $("goalFields").innerHTML = goalFieldsHTML(s);
  $("skipFields").innerHTML = skipFieldsHTML();
  $("characterFields").innerHTML = characterFieldsHTML(s);
  $("judgeFields").innerHTML = judgeFieldsHTML();

  const goal = wireGoal($("goalCard"), s);
  renderSkipEditor($("skips"), s, () => save());
  wireCharacter($("characterFields"), s, () => save("Character saved"));
  const judge = wireJudge($("judgeCard"), s);

  $("updateGoal").onclick = async () => {
    goal.keep();
    if (s.goalName && !(Number(s.goalAmount) > 0)) return goal.amount.focus();
    await save(hasGoal() ? "Goal saved" : "Saved");
    syncGoalButtons();
  };
  $("removeGoal").onclick = async () => {
    for (const el of [goal.name, goal.amount, goal.date]) el.value = "";
    goal.keep();
    goal.name.dispatchEvent(new Event("input"));
    await save("Goal removed. Skips still add up.");
    syncGoalButtons();
  };

  $("saveKey").onclick = async (e) => {
    e.currentTarget.disabled = true;
    const ok = await checkJudgeKey(s, judge.status);
    e.currentTarget.disabled = false;
    if (ok) await save("AI judge saved");
  };

  $("scripted").checked = s.scripted;
  $("scripted").onchange = () => {
    s.scripted = $("scripted").checked;
    save(s.scripted ? "Using the scripted court" : "Using the AI judge");
  };
  $("savedSoFar").value = settings.savedSoFar || "";
  $("savedSoFar").oninput = () => {
    clearTimeout($("savedSoFar").t);
    $("savedSoFar").t = setTimeout(() => save("Saved", { savedSoFar: $("savedSoFar").value }), 500);
  };
  if (s.scripted) $("dev").open = true;

  syncGoalButtons();
  syncJudgeMissing();
  if (location.hash === "#judge") $("judgeCard").scrollIntoView();
});

// Items you clicked "Never ask about this item" on, each removable.
async function renderNever() {
  const { neverItems } = await chrome.storage.local.get({ neverItems: [] });
  const box = $("never");
  $("neverBox").hidden = !neverItems.length;
  box.replaceChildren();
  for (const t of neverItems) {
    const tok = document.createElement("span");
    tok.className = "token";
    tok.title = t;
    const label = document.createElement("span");
    label.textContent = t;
    const x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", `Ask about ${t} again`);
    x.innerHTML = '<img src="assets/ui/x-blue.svg" alt="" />';
    x.onclick = async () => {
      const { neverItems: all } = await chrome.storage.local.get({ neverItems: [] });
      await chrome.storage.local.set({ neverItems: all.filter((n) => n !== t) });
      renderNever();
      flash("Will ask about it again");
    };
    tok.append(label, x);
    box.append(tok);
  }
}
renderNever();

const closeTab = () => chrome.tabs.getCurrent((t) => (t ? chrome.tabs.remove(t.id) : window.close()));
$("close").onclick = closeTab;
$("back").onclick = () => (history.length > 1 ? history.back() : closeTab());

$("reset").onclick = async () => {
  await chrome.storage.local.set({ history: [], recess: {}, wishlist: [], neverItems: [], lastSkip: null });
  renderNever();
  flash("History cleared");
};

// First-time setup. Opens in a tab right after install.
// Welcome -> 1 Savings goal -> 2 Skip list -> 3 Your character -> 4 AI judge (own API key, required)
// -> You're all set -> "lives in the toolbar".
// Steps 1-4 are the same sections, in the same order and words, as Settings (options.html).
const app = document.getElementById("app");
let s = readSettings({});
let step = 0;

chrome.storage.local.get({ settings: {} }).then(({ settings }) => {
  s = readSettings(settings);
  render();
});

async function save(done = false) {
  const { settings = {} } = await chrome.storage.local.get("settings");
  await chrome.storage.local.set({ settings: { ...writeSettings(settings, s), setupDone: done || !!settings.setupDone } });
}

const go = (n) => {
  step = n;
  render();
  window.scrollTo(0, 0);
};

const STEPS = 4;
const stepHeader = (n, label) => `<div class="top">
  <button class="back-circle" data-back aria-label="Back"><img src="assets/ui/back-18.svg" alt="" /></button>
  <div class="progress">${Array.from({ length: STEPS }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}<span>Step ${n} of ${STEPS} · ${label}</span></div>
</div>`;
const backLink = `<button class="text-back" data-back><img src="assets/ui/back-16.svg" alt="" />Back</button>`;
const sectionTop = (n, key) => `${stepHeader(n, SECTIONS[key].label)}
    <h1>${SECTIONS[key].title}</h1>
    <p class="lead">${SECTIONS[key].sub}</p>`;

const VIEWS = [
  // Welcome
  () => `<section class="setup center">
    <img class="logo" src="assets/ui/logo.svg" alt="" />
    <h1>Buy what you planned, skip what you didn’t</h1>
    <p class="lead">Confirm you need a purchase, before you buy it. Skip what you don’t need, and watch your savings grow.</p>
    <div class="how">
      <div><span class="ic"><img src="assets/ui/bag.svg" alt="" /></span><b>We check in at checkout</b><p>We help you pause, before you make a purchase you might regret.</p></div>
      <div><span class="ic"><img src="assets/ui/scale-22.svg" alt="" /></span><b>Weigh the evidence, and make the call</b><p>Save it, or make your case to the judge. You weigh the evidence, and decide.</p></div>
      <div><span class="ic"><img src="assets/ui/flag.svg" alt="" /></span><b>Skips become savings</b><p>Every “not today” adds up to help you afford what you really want.</p></div>
    </div>
    <button class="btn primary" data-next>Get started</button>
    <p class="fine">Takes about 2 minutes. For an AI judge, have your Claude (Anthropic) or OpenRouter API key ready. No key? You can use the scripted judge.</p>
  </section>`,

  // 1 · Savings goal
  () => `<section class="setup">
    ${sectionTop(1, "goal")}
    ${goalFieldsHTML(s)}
    <div class="nav">${backLink}<div class="right"><button class="btn ghost" data-skip-goal>Skip, I’ll just save</button><button class="btn primary" data-next>Continue</button></div></div>
  </section>`,

  // 2 · Skip list
  () => `<section class="setup">
    ${sectionTop(2, "skips")}
    ${skipFieldsHTML()}
    <div class="nav">${backLink}<div class="right"><button class="btn primary" data-next>Continue</button></div></div>
  </section>`,

  // 3 · Your character
  () => `<section class="setup">
    ${sectionTop(3, "character")}
    ${characterFieldsHTML(s)}
    <div class="nav">${backLink}<div class="right"><button class="btn primary" data-next>Continue</button></div></div>
  </section>`,

  // 4 · AI judge (required)
  () => `<section class="setup">
    ${sectionTop(4, "judge")}
    ${judgeFieldsHTML()}
    <div class="nav">${backLink}<div class="right"><button class="btn primary" data-next>Check key and continue</button></div></div>
  </section>`,

  // You're all set
  () => {
    const amount = Number(s.goalAmount);
    const goal =
      s.goalName && amount
        ? `<div class="card goal-card"><span class="tiny">Your goal</span><span class="name">${escHTML(s.goalName)}</span><div class="bar"><i style="width:0"></i></div>
            <div class="row"><span class="blue">$0 of $${amount}</span><span class="muted">${s.goalDate ? `by ${shortDate(s.goalDate)}` : ""}</span></div></div>`
        : `<div class="card goal-card"><span class="tiny">Your savings</span><span class="name">$0 saved</span><div class="bar"><i style="width:0"></i></div>
            <div class="row"><span class="blue">Next milestone $100</span><span class="muted">No goal yet, that’s fine</span></div></div>`;
    const [judgeLabel, judgeText] = judgeSummary(s);
    return `<section class="setup center">
      <span class="check-coin"><img src="assets/ui/check-34.svg" alt="" /></span>
      <h1>You’re all set</h1>
      <p class="lead">Next time you check out, we’ll pop in with a quick check. That’s it.</p>
      ${goal}
      <div class="tip"><span class="ic"><img src="assets/ui/check-16.svg" alt="" /></span><span><b>Never asks about</b> ${escHTML(skipSummary(s.skips, s.custom))}</span></div>
      <div class="tip"><img class="tip-char" src="assets/characters/defendant-${s.defendant}.png" alt="" /><span><b>You play</b> Defendant ${s.defendant}</span></div>
      <div class="tip"><span class="ic"><img src="assets/ui/scale-22.svg" alt="" /></span><span><b>${judgeLabel}</b> ${escHTML(judgeText)}</span></div>
      <div class="tip"><span class="ic"><img src="assets/ui/pin.svg" alt="" /></span><span><b>Pin the jar</b> to your toolbar so your savings are one click away</span></div>
      <p class="tiny">You can change all of this later in Settings.</p>
      <button class="btn primary wide" data-next>Finish setup</button>
    </section>`;
  },

  // Lives in the toolbar
  () => `<div class="done-page">
    <span class="ghost-title">You’re ready</span>
    <div class="search">Head to a store and check out as usual</div>
    <div class="coach" role="dialog" aria-label="Money Makers lives here">
      <img class="pointer" src="assets/ui/pointer.svg" alt="" />
      <div class="box">
        <b>Money Makers lives here</b>
        <p>Click the jar anytime to see your savings, change your goal or update your settings. We’ll pop up on our own when you’re about to check out.</p>
        <button data-close>Got it</button>
      </div>
    </div>
  </div>`,
];

function render() {
  app.innerHTML = VIEWS[step]();
  const $ = (q) => app.querySelector(q);
  for (const b of app.querySelectorAll("[data-back]")) b.onclick = () => go(step - 1);
  const next = $("[data-next]");

  if (step === 1) {
    const g = wireGoal(app, s);
    $("[data-skip-goal]").onclick = () => {
      Object.assign(s, { goalName: "", goalAmount: "", goalDate: "" });
      go(2);
    };
    next.onclick = () => {
      g.keep();
      if (s.goalName && !(Number(s.goalAmount) > 0)) return g.amount.focus();
      go(2);
    };
    return;
  }
  if (step === 2) renderSkipEditor($("#skips"), s, () => {});
  if (step === 3) wireCharacter(app, s);
  if (step === 4) {
    const label = () => (next.textContent = s.provider === "scripted" ? "Continue without a key" : "Check key and continue");
    const j = wireJudge(app, s, label);
    label();
    // A key is required: the button checks it with the provider before moving on.
    next.onclick = async () => {
      next.disabled = true;
      const ok = await checkJudgeKey(s, j.status);
      next.disabled = false;
      if (!ok) return j.key.focus();
      await save();
      setTimeout(() => go(5), s.provider === "scripted" ? 0 : 700);
    };
    if (s.provider !== "scripted") j.key.focus();
    return;
  }
  if (step === 6) {
    save(true);
    $("[data-close]").onclick = () => chrome.tabs.getCurrent((t) => (t ? chrome.tabs.remove(t.id) : window.close()));
    $("[data-close]").focus();
    return;
  }
  next.onclick = async () => {
    if (step === 5) await save(true);
    go(step + 1);
  };
}

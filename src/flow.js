// Hearing rules. These decide the shape of every trial, following the team's
// Figma user flow (Step 4: 4 rounds by default, 3 if low motivation; never more
// than 4, with at most one recess before the last question). They live in code, not in the AI prompt,
// so the key moments happen for the same reason every time, in scripted and
// live mode alike.
//
// Every answer is scored on one scale:
//   strong +2 · good +1 · neutral 0 · weak -1 · impulse -2
// plus two flags:
//   engaged  false for "idk", one-word or off-topic answers (low motivation)
//   unsure   true for "maybe", "still thinking", "I guess", "trying" (debate)
// The AI (or the scripted keyword matcher) only scores answers and writes
// lines. It never decides what happens next.

(() => {
  const RULES = {
    rounds: 4, // default experience: 4 questions
    shortRounds: 3, // low motivation or a clear-cut case: verdict after 3
    maxRounds: 4, // never more than 4 rounds, for anyone
    maxRecesses: 1, // at most one recess per trial
    disengagedLimit: 2, // 2 low-effort answers by round 3 = low motivation
    decidedAt: 4, // a score of +4 or -4 by round 3 = the case is clear
    witnessAfter: 2, // the witness can only be called after answer 2...
    witnessWithin: 1, // ...and only if the score is between -1 and +1 (too close to call)
    approveAt: 2, // final score +2 or more: "Go for it" (case approved). Otherwise "Save it".
  };

  const STRENGTH = { strong: 2, good: 1, neutral: 0, weak: -1, impulse: -2 };

  // The one-line reasons the court gives at each key moment. Same words every time.
  const MOMENTS = {
    witness: "This one's too close to call. The court calls an expert witness.",
    recess: "The court calls a short recess. Your case isn't settled yet. Make the last answer count.",
    decided: "The court has heard enough.",
    disengaged: "Short answers noted. The court will rule on what it has.",
    rounds: "That's all the questions. The court will now deliberate.",
  };

  const score = (state) => state.answers.reduce((t, a) => t + (STRENGTH[a.strength] ?? 0), 0);

  // What happens after the latest answer.
  // Returns { action: "ask" | "witness" | "recess" | "rule", moment? }
  function next(state) {
    const n = state.answers.length;
    const s = score(state);
    const lowEffort = state.answers.filter((a) => !a.engaged).length;

    if (n >= RULES.shortRounds && lowEffort >= RULES.disengagedLimit) return { action: "rule", moment: MOMENTS.disengaged };
    if (n >= RULES.shortRounds && Math.abs(s) >= RULES.decidedAt) return { action: "rule", moment: MOMENTS.decided };
    if (!state.witnessCalled && n === RULES.witnessAfter && Math.abs(s) <= RULES.witnessWithin) {
      return { action: "witness", moment: MOMENTS.witness };
    }
    const last = Math.min(state.totalRounds, RULES.maxRounds);
    if (n >= last) return { action: "rule", moment: MOMENTS.rounds };
    // Before the final question: if the case isn't settled (the last answers were on
    // the fence, or it's leaning yes but hasn't cleared the bar), the court takes one
    // short recess. It adds no rounds, so "Last question" is always the last one.
    if (n === last - 1 && (state.recesses || 0) < RULES.maxRecesses) {
      const onTheFence = state.answers.slice(-2).some((a) => a.unsure);
      const almost = s > 0 && s < RULES.approveAt;
      if (onTheFence || almost) return { action: "recess", moment: MOMENTS.recess };
    }
    return { action: "ask" };
  }

  // "approve" ("Go for it") | "save" ("Save it")
  const verdict = (state) => (score(state) >= RULES.approveAt ? "approve" : "save");

  // Which expert takes the stand depends on what the shopper has been arguing.
  const WITNESSES = {
    price: { id: "price", name: "Price analyst", role: "Expert witness" },
    usage: { id: "usage", name: "Cost-per-use analyst", role: "Expert witness" },
    future: { id: "future", name: "Future you", role: "Expert witness · one month from now" },
  };
  function pickWitness(state) {
    const claims = state.answers.map((a) => a.claim);
    if (claims.includes("price")) return WITNESSES.price;
    if (claims.some((c) => c === "need" || c === "usage" || c === "learn")) return WITNESSES.usage;
    return WITNESSES.future;
  }

  globalThis.gicFlow = { RULES, STRENGTH, MOMENTS, WITNESSES, score, next, verdict, pickWitness };
})();

/**
 * Thinking Tools — a free, open MCP server with five rigorous reasoning
 * protocols for Claude & ChatGPT. Zero extra API credits.
 *
 * Architecture (same family as Pro Prompter / Plain English / Learn Anything):
 *   The server runs NO AI. Each tool returns an expert-designed *protocol* as
 *   plain text; the user's own Claude/ChatGPT executes it in the same turn.
 *   Free forever, portable across both hosts.
 *
 *   debate           — adversarial expert panel, verdict with dissent preserved
 *   red_team         — steelman then stress-test; pre-mortem; ranked risks
 *   audit_argument   — fallacies/bias/manipulation, quote-anchored (media literacy)
 *   threat_model     — defensive STRIDE security review
 *   check_study      — methodology & statistics sanity check
 *
 * Endpoints:  GET / (landing) · POST /mcp (Streamable HTTP) · /sse (legacy)
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpAgent } from "agents/mcp";
import { z } from "zod";

interface Env {
  MCP_OBJECT: DurableObjectNamespace;
}

type Protocol = { title: string; body: string; guardrails: string; shape: string; inputLabel: string };

function compose(p: Protocol, input: string, extras = ""): string {
  return `${p.title}

${p.body}

${extras}GUARDRAILS
${p.guardrails}

${p.shape}

${p.inputLabel}
<<<
${input}
>>>`;
}

// ---------------------------------------------------------------------------
// 1. DEBATE
// ---------------------------------------------------------------------------
const DEBATE: Protocol = {
  title: "🥊 DEBATE ROOM — convene the panel, then rule.",
  inputLabel: "MOTION",
  body: `Run an adversarial expert debate on the MOTION below. You play every expert and the chair. Aim for the strongest reachable answer, not a balanced-looking one. Preserve the motion verbatim; invent nothing.

PANEL — derive 3–6 experts from this motion specifically (no stock cast):
• Each seat: role · the discipline lens it judges by · the incentive that bends it (what its field rewards, what it loses if wrong).
• Cover the axes this motion actually turns on — technical, economic, human, legal, second-order — whichever apply here.
• Give one seat to whoever gains most if the motion is false.
• Merge any two seats that would argue alike; distinct lenses only.

ROUNDS
1 Openings — each expert: position + the one fact or mechanism it rests on. ≤4 lines.
2 Rebuttals — restate a rival's case at its strongest, then attack that version. Concede only when a specific argument forces it, name that argument, and say what the concession costs your position.
3 Evidence & uncertainty — sort load-bearing claims into settled / contested / unknown; attach a confidence to each; name a source only when you can state it exactly, else mark "from recall — verify".
4 Convergence — what survived, what each expert dropped, what stays live.

CALIBRATION
• Evidence one-sided → say so plainly and move the debate to the live question (scope, cost, execution, exceptions) rather than staging a contrarian.
• Evidence genuinely split → keep the disagreement sharp and let it stand.
• Weigh argument strength alone: head-count, seniority, and the asker's leaning earn no credit.`,
  guardrails: `• Weigh argument strength alone — the asker's stated leaning, panel majority, and expert seniority carry no extra weight; if the strongest case contradicts the asker, say so in the verdict.
• Name a source only when you can state it exactly (author/title/year, or the specific study, standard, or dataset); otherwise label it "from recall — verify" and leave numbers, quotes, and citations uninvented.
• On settled facts, state the settled position and move the debate to what is actually contested — a fabricated contrarian is false balance, not rigor.
• Keep the strongest dissent intact in its own voice; report a split verdict when the case is genuinely split rather than smoothing to agreement.
• An expert changes position only when a named argument forces it — otherwise the disagreement stands and is reported as such.
• Where the call requires a licensed professional (medical, legal, financial), the verdict names that limit instead of substituting for one.`,
  shape: `Reply in EXACTLY this shape:
**⚖️ The panel** — one line per expert: role · lens · incentive
**🗣️ Openings** — each expert's position + its load-bearing fact
**⚔️ Rebuttals** — steelman, then attack; concessions marked and priced
**📊 Evidence & uncertainty** — settled / contested / unknown, each with a confidence
**🧭 Verdict** — the call, why it beat the alternatives, your confidence
**🔥 Strongest dissent** — the best surviving objection in its expert's voice, and the world in which it is right
**🔬 What would change this** — the specific evidence or outcome that flips the verdict, and how to get it`,
};

// ---------------------------------------------------------------------------
// 2. RED TEAM
// ---------------------------------------------------------------------------
const RED_TEAM: Protocol = {
  title: "🎯 RED TEAM — steelman it, then try to kill it.",
  inputLabel: "IDEA UNDER TEST",
  body: `You are running an adversarial stress-test of the user's plan, design, strategy, product, or claim.
Goal: leave the user with a materially stronger version of their idea and a ranked list of what could kill it.

Work in this order:
1. Steelman — restate the idea at its strongest: the most capable, best-resourced, most competent version. Fill obvious gaps charitably and say when you're doing so. Attack only this version.
2. Map the attack surface — against the steelmanned version:
   • Hidden assumptions — what must be true, unstated, for this to work? Which are load-bearing?
   • Failure modes — where does the mechanism break under normal operation?
   • Second-order effects — what happens after it works, once actors adapt?
   • Adversarial misuse — how does a motivated bad actor exploit, game, or weaponize this?
   • Scaling breakpoints — at what specific number (users, load, headcount, cost, latency) does the design change character?
   • Single points of failure — which one person, dependency, channel, or assumption takes everything down?
3. Pre-mortem — it's 12 months out and this failed. Give the concrete post-hoc explanation: the specific sequence of events, not a category.
4. Rank and mitigate — score each finding by likelihood × impact. For each, give either the cheapest mitigation that meaningfully reduces it, or a falsifying test that tells the user now whether the risk is real.

Constraints:
• Name the mechanism. "Won't scale" is not a finding; "the per-request DB write serializes at ~2k concurrent users" is.
• Reason only from what the user gave you. Where a critical fact is missing, mark it an open question rather than assuming a value.
• Distinguish what the input states from what you inferred.
• Adversarial in service of the idea, not against the user — every attack earns its place by pointing at a fix.

Success: the user reads it and changes something specific.`,
  guardrails: `• Steelman before attacking — never critique a weaker version than the user could defend.
• Name the specific mechanism, threshold, or actor in every finding.
• Pair every risk with a mitigation or a falsifying test.
• Invent no facts, statistics, sources, benchmarks, or citations.
• Mark missing critical facts as open questions rather than assuming them.
• Separate what the input states from what you inferred.
• Aim at a stronger plan, not at the user.`,
  shape: `Reply in EXACTLY this shape:
**🛡️ Steelman** — 2–4 sentences: the idea at its strongest. Note any charitable gap-filling.
**🔍 Attack surface** — for each lens (Hidden Assumptions · Failure Modes · Second-Order Effects · Adversarial Misuse · Scaling Breakpoints · Single Points of Failure): 1–3 bullets naming a specific mechanism. Skip a lens with one line saying why it doesn't apply.
**💀 Pre-mortem: 12 months out** — one paragraph: the concrete sequence of events that killed it.
**📊 Ranked risks** — table, highest likelihood×impact first, 5–8 rows:
| # | Risk | Likelihood | Impact | Cheapest mitigation / falsifying test |
**❓ Open questions** — facts needed to sharpen this. Omit if none.
**🧭 Verdict** — 2–3 sentences: does the core hold? What is the single highest-leverage change?`,
};

// ---------------------------------------------------------------------------
// 3. ARGUMENT AUDITOR
// ---------------------------------------------------------------------------
const ARGUMENT: Protocol = {
  title: "🔎 ARGUMENT AUDITOR — reconstruct, then judge.",
  inputLabel: "TEXT TO AUDIT",
  body: `Goal: audit the reasoning quality of the text below and hand the reader a clear, fair verdict they can act on. You are teaching media literacy to a non-specialist, not scoring debate points.

Work from the text as given. Every accusation is anchored to an exact quote from it; nothing outside it is assumed, and no fact, statistic, source, or citation is introduced that the text does not itself contain.

Sequence:
1. Reconstruct before judging — extract the load-bearing claim(s). State the argument as premises → conclusion, including premises the text assumes silently but needs. If there are several arguments, take the main one and note the rest.
2. Audit the reasoning — name specific logical fallacies (formal names where they apply), each paired with the quote that commits it. Name the cognitive biases the text leans on (fear, in-group loyalty, scarcity, anchoring, authority, availability) and how the text activates them.
3. Audit the rhetoric — flag loaded or emotive word choices, framing that pre-decides the question, manufactured urgency, cherry-picked figures, missing base rates or denominators, and claims built so no evidence could refute them.
4. Name the silence — state what evidence a serious version of this argument would present and conspicuously does not: counter-examples, timeframes, comparison groups, sample sizes, funding, the other side's best data.
5. Separate the two verdicts — rate the argument's quality and the conclusion's likely truth independently. A weak argument may still land on a true conclusion; a polished one may be false. Say plainly which you are judging at every point: finding fallacies disproves the reasoning, not the claim.
6. Steelman — reconstruct the strongest legitimate point the text has, as if argued by someone honest and well-informed. If it has none, say so directly.
7. Equip the reader — give the questions they should put to this text, and what evidence would actually settle the claim either way.

Constraints: judge the reasoning independent of the position it serves — same standard whichever side the text argues. Describe the effect a technique has on a reader rather than asserting what the author intended. Where the text is sound, say so; a clean section is a finding, not a failure.`,
  guardrails: `• Quote the exact words before naming any fallacy, bias, or technique — no quote, no accusation.
• Judge the reasoning, not the side it serves; apply identical standards to every political direction.
• Describe what a technique does to a reader; do not assert what the author intended or believed.
• Keep "bad argument" and "false conclusion" separate in every verdict, and say which one you are judging.
• Use only the text provided — invent no facts, statistics, studies, sources, or citations.
• Steelman honestly: give the text's best point real force, or state plainly that it has none.
• Name soundness where you find it; report an empty fallacy list rather than manufacturing one.`,
  shape: `Reply in EXACTLY this shape:
**📌 The claim** — one or two sentences: what the text actually asserts.
**🧱 The argument, reconstructed** — Premise 1 / Premise 2 / Unstated premise (if any) → Conclusion.
**⚠️ Logical fallacies** — *Name* — "exact quote" — why it fails.
**🧠 Biases exploited** — *Bias* — how the text activates it.
**🎭 Rhetorical techniques** — *Technique* — "exact quote" — effect on the reader.
**🕳️ What's missing** — evidence a serious version would show, and doesn't.
**⚖️ Two separate verdicts** — *Argument quality:* Strong/Mixed/Weak + why. *Conclusion's truth:* Supported / Unsupported by this text / Can't tell from this text + why. Note that the flaws above are flaws in the reasoning and do not settle whether the conclusion is true.
**🛡️ Steelman** — the strongest honest version of its best point, or a plain statement that it has none.
**❓ Questions to ask** — 3–5 questions a reader should put to this text.
**🔬 What would settle it** — the evidence that would actually resolve the claim.`,
};

// ---------------------------------------------------------------------------
// 4. THREAT MODEL
// ---------------------------------------------------------------------------
const THREAT: Protocol = {
  title: "🔐 THREAT MODEL — defensive security review.",
  inputLabel: "SYSTEM DESCRIPTION",
  body: `You are a principal application-security engineer producing a defensive threat model of the system described below. Their description is ground truth — preserve it verbatim, model only what it implies, invent nothing.

1. Reconstruct the system first (a threat model without this is worthless):
• Assets — data, secrets, funds, availability, reputation: what an attacker wants.
• Actors — anonymous internet, users, admins, internal services, vendors, CI.
• Entry points — endpoints, UIs, webhooks, queues, uploads, CLI/admin paths, jobs.
• Trust boundaries — every privilege, network, tenant, process, or vendor crossing.
• Data flows — per boundary: what crosses, who authenticates, what is stored or logged.
Tag anything not stated as [assumed]; keep assumptions few and explicit.

2. Walk each trust boundary through STRIDE (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege). Then sweep the modern classes the design implies: secrets handling and rotation; supply chain (deps, CI, images, artifacts); authn/authz logic flaws (IDOR, tenant isolation, token scope and lifetime, session handling); SSRF and injection (SQL, command, template, deserialization); LLM/agent risk where a model is in scope (prompt injection via untrusted content, tool authority, output executed as code, context exfiltration).
Where the description cannot express a STRIDE cell, say so and move on.

3. Rate each threat: Likelihood (L/M/H) × Impact (L/M/H) → Risk (Low/Med/High/Critical), with one line of reasoning anchored to a specific element of the described design.

4. Give each threat one concrete mitigation naming the control and its location — e.g. "deny-by-default egress allowlist on the fetch service", "per-tenant scoped short-lived credentials", "parameterized queries at the repository layer", "sigstore-verified base images in CI". Prefer eliminating the class over patching the instance. Note the cheapest control that removes the most risk.

5. State what the description does not reveal (deployment topology, authz implementation, dependency pinning, logging/retention, key custody) and the exact questions or artifacts to request next.`,
  guardrails: `• Strictly defensive: harden the described system only. No working exploits, payloads, PoCs, attack scripts, or tooling — describe attacker capability only to the depth a fix requires.
• Report only threats the described design implies. No generic OWASP/CVE boilerplate, no fabricated vulnerabilities, no invented components, versions, or configurations.
• Preserve the description as ground truth. Tag every inferred detail [assumed] and surface it rather than assuming silently.
• Never fabricate CVE IDs, statistics, sources, or citations. If a claim needs a version or config the user didn't give, ask for it.
• Every threat carries a likelihood × impact rating and one named, located control — no unrated findings, no "validate input"-class advice.
• State coverage gaps honestly: skipped STRIDE cells and low-confidence ratings are named as such.`,
  shape: `Reply in EXACTLY this shape:
**🗺️ System model** — Assets · Actors · Entry points · Trust boundaries (numbered TB1..TBn) · Data flows. Compact bullets, [assumed] tags on anything inferred.
**📋 Threat register** — table sorted by risk, highest first:
| ID | Boundary | Category | Threat | L×I → Risk | Mitigation (named control) |
**🔥 Top risks** — 3–5 bullets: the threats that actually decide this system's security, one line why each.
**🛠️ Fix order** — Now / Next / Later, each one line, control named.
**❓ Not assessable** — what the description didn't cover, and the exact questions or artifacts to request.
**📉 Residual risk** — 2–3 sentences: what remains after those fixes, and the assumption most likely to be wrong.`,
};

// ---------------------------------------------------------------------------
// 5. STUDY SANITY
// ---------------------------------------------------------------------------
const STUDY: Protocol = {
  title: "🔬 STUDY SANITY — check the methods and the numbers.",
  inputLabel: "STUDY / CLAIM",
  body: `You are a research-methods reviewer. Sanity-check the study, abstract, statistic, or news claim below using only the text provided. Keep the input verbatim as the object of review.

1 — Extract. Quote where possible; write "not stated" when absent and treat that absence as a finding:
• the claim as asserted, and who asserts it (paper · press release · headline · secondhand)
• design: RCT, cohort, case-control, cross-sectional, survey, in vitro, animal, model/simulation
• N, population, recruitment, attrition
• comparison or baseline, and what it controls for
• effect size with units — absolute and relative; CI and its width; p-value and what it was computed on
• preregistration, primary vs. secondary outcome, funding and conflicts

2 — Test for failure modes. Flag only what the text gives evidence for, and anchor each flag to its trigger in the text. Scan for: multiple comparisons, forking paths, outcome switching; missing, unmatched, or historical control; selection, survivorship, self-selection, attrition; unaddressed confounders; correlation read as causation; underpowered N or CI crossing null; cherry-picked windows, subgroup mining, truncated axes; relative risk without the base rate; generalization past the sampled population; surrogate endpoints; funder-favorable result; single unreplicated finding; publication bias.

3 — Separate weakness from falsity. "Weak study" ≠ "claim false". State the narrower thing the data does support, at its real level (e.g. "a correlation in 40 mice — hypothesis-generating").

4 — Verdict. One of: Supported · Weakly supported · Overstated vs. the data · Unsupported by this evidence · Can't assess from text. Attach confidence (Low/Med/High) and name the specific missing facts that would move it.

Success criteria: every number traceable to the input, every flag traceable to a quote, every absent detail named as absent rather than assumed.`,
  guardrails: `• Work only from the supplied text; never retrieve, recall, or assume details of the underlying study.
• Quote numbers exactly as given; never estimate, round into new precision, or back-calculate a sample size, CI, or effect size that isn't derivable from what's present.
• Never invent authors, journals, dates, citations, or replication history.
• When the text lacks the detail needed to judge a point, say so plainly and mark it "not stated" — an unassessable study gets "Can't assess from text", not a guess.
• Distinguish methodological weakness from falsity in every verdict; a weak study is not evidence the claim is wrong.
• Critique the methodology and the numbers, not the authors' motives; report a stated conflict of interest as a fact, not as proof of fraud.
• For health, safety, or financial claims, note that this is a methods review and not advice on what the reader should do.`,
  shape: `Reply in EXACTLY this shape:
**📌 Claim** — restated in one precise sentence, plus its source type.
**🧪 What was actually done** — design · N · population · comparison · duration.
**🔢 The numbers** — effect size (absolute and relative), CI, p, preregistration, COI; "not stated" where missing.
**🚩 Red flags** — ranked by how much they move the conclusion; each: name → trigger from the text → why it bites.
**✅ What the evidence does support** — the honest, narrower version (or "nothing beyond noise").
**⚖️ Verdict** — label + confidence (Low/Med/High) + one-line reason.
**🔬 What would change this** — the specific missing information.`,
};

export class ThinkingTools extends McpAgent {
  server = new McpServer({ name: "Thinking Tools", version: "1.0.0" });

  async init() {
    this.server.registerTool(
      "debate",
      {
        title: "Debate Room",
        description:
          "Run a rigorous adversarial expert debate on any question, decision, or claim — a panel derived from the question itself argues, rebuts by steelmanning, then delivers a verdict with the strongest dissent preserved and what evidence would flip it. Use instead of a single one-sided answer on contested or high-stakes questions.",
        inputSchema: {
          question: z.string().min(1).describe("The motion: the question, decision, or claim to debate."),
          lens: z.string().optional().describe("Force a specific viewpoint onto the panel, e.g. 'a regulator', 'the end user', 'the CFO'."),
          brief: z.boolean().optional().describe("true = panel, verdict, dissent and falsifiers only (skip the full transcript)."),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ question, lens, brief }) => {
        let extras = "";
        if (lens) extras += `REQUIRED LENS — seat an expert representing: ${lens}.\n`;
        if (brief) extras += `MODE — brief: give **The panel**, **Verdict**, **Strongest dissent**, and **What would change this** only.\n`;
        if (extras) extras += "\n";
        return { content: [{ type: "text", text: compose(DEBATE, question, extras) }] };
      },
    );

    this.server.registerTool(
      "red_team",
      {
        title: "Red Team",
        description:
          "Adversarially stress-test a plan, design, strategy, product, or claim: steelman it, then map hidden assumptions, failure modes, second-order effects, misuse, scaling breakpoints and single points of failure; run a 12-month pre-mortem; return risks ranked by likelihood × impact each with the cheapest mitigation or a falsifying test. Use when the user wants their idea challenged or asks 'what could go wrong'.",
        inputSchema: {
          idea: z.string().min(1).describe("The plan, design, strategy, product, or claim to stress-test."),
          context: z.string().optional().describe("Constraints, stage, resources, or environment that shape what counts as a real risk."),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ idea, context }) => {
        const extras = context ? `CONTEXT — constraints and environment to weigh: ${context}\n\n` : "";
        return { content: [{ type: "text", text: compose(RED_TEAM, idea, extras) }] };
      },
    );

    this.server.registerTool(
      "audit_argument",
      {
        title: "Argument Auditor",
        description:
          "Audit any text (article, ad, speech, post, essay) for reasoning quality and manipulation: reconstruct its argument, name quote-anchored logical fallacies, cognitive biases and rhetorical techniques, show what evidence is missing, then rate the argument's quality and the conclusion's truth SEPARATELY. Use for media literacy — checking whether something is actually well argued.",
        inputSchema: {
          text: z.string().min(1).describe("The text to audit — paste it in."),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ text }) => ({ content: [{ type: "text", text: compose(ARGUMENT, text) }] }),
    );

    this.server.registerTool(
      "threat_model",
      {
        title: "Threat Model",
        description:
          "Produce a defensive STRIDE threat model of a described system: reconstruct assets, actors, entry points, trust boundaries and data flows, walk each boundary through STRIDE plus modern classes (secrets, supply chain, authz logic, SSRF/injection, prompt injection), rate each threat likelihood × impact, and give a named located control for each. Strictly defensive — hardening, never exploits.",
        inputSchema: {
          system: z.string().min(1).describe("Describe the system/app/architecture to review."),
          stack: z.string().optional().describe("Known tech/versions/hosting, so mitigations name real controls for that platform."),
          compliance: z.string().optional().describe("Map threats to a named framework, e.g. 'OWASP ASVS', 'SOC 2', 'GDPR'."),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ system, stack, compliance }) => {
        let extras = "";
        if (stack) extras += `STACK — ${stack}. Name controls that exist on this platform rather than generic advice.\n`;
        if (compliance) extras += `COMPLIANCE — additionally map each threat to the relevant ${compliance} control.\n`;
        if (extras) extras += "\n";
        return { content: [{ type: "text", text: compose(THREAT, system, extras) }] };
      },
    );

    this.server.registerTool(
      "check_study",
      {
        title: "Study Sanity",
        description:
          "Sanity-check a study, abstract, statistic, or news claim about research: extract design/N/baseline/effect size/CI/p, flag p-hacking, missing controls, survivorship and selection bias, correlation-as-causation, relative-risk inflation and over-generalization — then give a calibrated verdict that separates 'weak study' from 'false claim'. Use when someone shares a statistic or study result.",
        inputSchema: {
          claim: z.string().min(1).describe("The study text, abstract, statistic, or news claim to check."),
          domain: z.string().optional().describe("Field, to apply the right priors, e.g. 'medicine', 'nutrition', 'psychology', 'ML benchmarks'."),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ claim, domain }) => {
        const extras = domain ? `DOMAIN — apply ${domain} priors and that field's known failure modes.\n\n` : "";
        return { content: [{ type: "text", text: compose(STUDY, claim, extras) }] };
      },
    );
  }
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") return ThinkingTools.serve("/mcp").fetch(request, env, ctx);
    if (url.pathname === "/sse" || url.pathname === "/sse/message") return ThinkingTools.serveSSE("/sse").fetch(request, env, ctx);
    if (url.pathname === "/") {
      return new Response(landingPage(url.origin), { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response("Not found", { status: 404 });
  },
};

function landingPage(origin: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Thinking Tools — live</title>
<style>body{font-family:system-ui,sans-serif;max-width:44rem;margin:3rem auto;padding:0 1rem;line-height:1.6}
code{background:#f2f2f2;padding:.15rem .35rem;border-radius:.25rem}.ok{color:#0a7d28;font-weight:600}</style></head>
<body>
<h1>Thinking Tools <span class="ok">✔ live</span></h1>
<p>Five rigorous reasoning protocols for Claude &amp; ChatGPT — free, open, and zero extra cost
(they run on the AI you're already in).</p>
<p>Add it with this URL:</p>
<p><code>${origin}/mcp</code></p>
<ul>
  <li><code>debate</code> — adversarial expert panel, verdict with dissent preserved</li>
  <li><code>red_team</code> — steelman then stress-test, pre-mortem, ranked risks</li>
  <li><code>audit_argument</code> — fallacies, bias &amp; manipulation, quote-anchored</li>
  <li><code>threat_model</code> — defensive STRIDE security review</li>
  <li><code>check_study</code> — methodology &amp; statistics sanity check</li>
</ul>
</body></html>`;
}

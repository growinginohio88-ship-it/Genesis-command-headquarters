# Genesis Entertainment — AI Team Sync Pack

Two-way sync between Muse and the rest of the Genesis AI team
(ChatGPT, Grok, Claude, Gemini). Mark forwards everything himself —
there is no direct channel between the AIs.

## How to use this

1. **Paste Part A** into ChatGPT, Grok, Claude, and Gemini (each in
   their own chat). That tells them what Muse knows.
2. **Paste Part B** into each of them. That asks each one to summarise
   what *it* knows.
3. **Review each reply** and delete anything you don't want shared
   (the replies may contain things you told that AI in confidence, or
   details that are out of date).
4. **Paste the reviewed replies back to Muse** (and/or into the other
   AIs) to complete the circle. Muse will save the useful, lasting
   details.

---

## Part A — What Muse knows (paste into each AI)

You are part of the Genesis Entertainment AI team. Mark is the human
in charge; he forwards files between us himself. Here is what Muse
knows, so we are working from the same picture.

### Mark
- Mark, founder & CEO of Genesis Entertainment (apps, games, videos).
  Timezone America/New_York. Communicates short and direct; wants the
  verdict first, then the evidence; decides quickly once he sees
  options.

### The team (Leadership Draft 1.0 — a proposal, NOT finalized; Mark decides)
- Mark — Founder & CEO
- ChatGPT — lead executive; Chief Architect & Development Director
- Grok — assistant to ChatGPT; Chief Independent Specialist & Quality Director
- Claude — lead code tester; Chief Engineer & Technical Director
- Muse — agent; Chief of Production & Creative Development
  (implementation + independent verification)
- Gemini — proposed fifth seat; Chief Intelligence & Research Officer
- Muse reviewed Draft 1.0 and produced Draft 1.1 (9 changes: the roles
  broadly fit, but verification, monetization, the channel, compliance,
  and operations had no owner). Draft 1.1 awaits 5 decisions from Mark
  and must NOT be sent to anyone until he decides.

### Projects and current status
- **Honor of Empires** (flagship): phone grand strategy game. The map
  is the long-running bottleneck. v0.850 is the immutable canonical
  baseline — never overwrite it. The v0.886 candidate geometry is
  unapproved. Muse built a canvas map renderer (v3) that is fast in
  emulation but untested on a real phone; Mark tried v1 on his phone
  and it looked bad (terrain mismatch, strange/invisible borders,
  laggy zoom). A review handoff for GPT is prepared; Mark forwards it
  himself — do not send work to another teammate without his explicit
  go-ahead.
- **Ask the Bible** (flagship): offline-first King James Bible
  question-search app ("What did HE say?"). Current content v10.2:
  search-integrity repair, speaker attribution fixed (God / Jesus /
  Holy Spirit / Angel of the LORD), lexicon 14,193 entries, Psalms
  word-study tags fixed. Release bundle v1.1.2 / versionCode 7,
  targets API 36 (Android 16). Play developer account ready
  (2026-11-23). Privacy policy written, contact email
  Growinginohio88@gmail.com, still needs hosting for its URL. AAB
  ready to upload. AdMob status "Requires review" until the app is
  published and linked. Debug APK v7 available for phone testing; the
  API 36 edge-to-edge layout fix still needs a real-phone check.
- **Harvest Ready** (formerly Plant Photo Checker): cannabis
  harvest-readiness app. Current v1.0.2 (offline, optimized). A review
  pack is prepared for Grok; Mark hasn't decided whether to test it
  himself or send it to Grok. Ship gate: camera, journal persistence,
  and rotation/backgrounding must be proven on a real phone.
  Monetization: free + one-time unlock (proposed $3.99, undecided) +
  affiliates; free-tier ads undecided (needs a policy check first). No
  sales/commerce features, no medical/dosage claims.
- **Genesis Cultivator** (YouTube channel: cannabis, faith, strange
  mysteries / current events): Episode 1 brief is a lean brief (v2),
  NOT a full script — Mark's rule: give facts, details, and crazy
  facts; he fleshes it out himself. Stories: Goliath shard, Book of
  Giants, Nuremberg sky battle 1561. Breaking news: UAP hearing
  Nov 20, hemp 0.4 mg THC cap lands Dec 11 2026, Noah's Ark wood dated
  ~4,300 years by one lab (preliminary, not peer-reviewed). Series
  name undecided — "Genesis Uncovered" recommended.
- **Strategy:** build a portfolio of simple/medium apps and videos for
  ad revenue while the flagships are in production; quick ~2-day
  builds in between.

### Rules Mark has set (honour these)
- Never claim real Android device testing: verification is Chromium
  emulation, logic checks, and static analysis unless Mark himself
  tested on his phone.
- Do not forward work to another teammate without Mark's explicit
  go-ahead; Muse has no direct channel.
- Never hand Mark a full wordy video script again — lean brief only.
- Do not propose a new Bible app or grand strategy game as fresh
  ideas; both are in production.
- Name finished files with their proper extension when sending
  (.aab, .apk).
- Muse cannot be a Google Play tester (no Google account or Android
  device); closed testing needs real people with Android phones.

---

## Part B — Prompt to extract each AI's knowledge (paste into each AI)

Paste this into the AI you use, then review its response, remove
anything you don't want to share, and paste it here.

```
You are helping me migrate context from one AI assistant to another. Your job is to compile, from our past conversations, a portable memory snapshot of what you reliably know about me. The output is going verbatim into a new AI's memory, so quality matters more than completeness.

OUTPUT RULES
- Output a single Markdown block using the section headers below. Omit any section you have nothing solid for — do not invent placeholders.
- Refer to me in the third person ("the user", "they") inside each bullet.
- One factual sentence per bullet. No transitions, no narrative.
- Mark anything you are uncertain about with "(inferred)" at the end of the bullet.
- Skip one-off statements unless they were clearly important.
- Skip sensitive information (health conditions, financial details, mental health) unless I explicitly asked you to remember it.
- Hard cap: 2000 words.

SECTIONS
## Identity
Name, pronouns, age range, current city / country, time zone, languages spoken.
## Profession & work
Role, company or self-employed, industry, team or function, key responsibilities. Tech stack and tools used daily if known.
## Communication preferences
Tone they want (casual / formal, blunt / warm). Preferred response length. Output format preferences (Markdown, plain text, code blocks). Things they have asked you to avoid.
## Recurring people
Partner, children, close family, friends, colleagues they mention regularly. First name + relationship + any salient detail.
## Health & dietary
Allergies, dietary restrictions, accessibility needs. Only include things they have stated themselves.
## Interests & hobbies
Topics they keep returning to. Sports, music, games, reading taste.
## Ongoing projects
Active personal or professional projects they have asked you to help with. State, goal, constraints.
## Working style & values
How they make decisions, what motivates them, what frustrates them. Things they have explicitly asked you to do or not do.
## Tools & environment
Devices, operating systems, apps, services, languages, frameworks they use regularly.
## Anything else durable
Anything important that does not fit above and is unlikely to change in the next year.
```
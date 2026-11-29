# Agent brief - shared by every fan-out page of learn-aws-foundation-with-phoebe

Internal build document: never link it from an audience page.

You are writing ONE static HTML session page. No servers, no npm, no git. **If your target file already
exists on disk, do not write it; report that and stop.** Write the file with one Write call, return its
path and one line of coverage. No HTML in your reply. Do not edit any other file in the repo (not the
assets, not other pages, not the map). Do not create scratch files inside the repo.

Repo: `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-aws-foundation-with-phoebe`

## Read first, in this order

1. The template page. Copy its structure, classes, SVG grammar and quiz markup EXACTLY (three questions,
   FOUR options each, A to D):
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-aws-foundation-with-phoebe/courses/01-the-layer-everything-stands-on.html`
2. The source map: every verified fact with its quote, the bench and exercise canon, per-session
   coverage, the seams, the contested points, the corrections. Use ONLY its facts and numbers; never
   invent a statistic, a price, a limit or a quote; if a fact is missing, teach the uncertainty or leave
   it out. Read the head of the file fully, then the appendix that covers your session (A network,
   B identity, C ECR and CloudWatch).
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-aws-foundation-with-phoebe/materials/official-course-map.md`
3. The `:root` block (first 30 lines) of
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-aws-foundation-with-phoebe/assets/style.css`
4. For rhythm on a page with widgets, skim the bench page
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-aws-foundation-with-phoebe/courses/06-cloudwatch-and-the-reachability-bench.html`

## Page skeleton (keep every component)

toolbar (crumb EXACTLY `<a href="../index.html">learn-aws-foundation-with-phoebe</a> / Session N of 6`,
#toggle-all, #zoom-toggle) · masthead (eyebrow EXACTLY "Learn AWS Foundation for Data Platforms with
Phoebe · Session N of 6", h1 with one `<span class="accent">`, .sub, .chip-row with the level chip from
the map's session table + two `.chip.audience` (the second one EXACTLY "Browser only, no AWS account
needed") + `.chip.time` "45 min", .agenda a1-a4 with the same flex weights as the template) · main.wrap ·
section#intro (Part 0: kicker, .lede, the same four .legend pills as the template, `.callout.win`
"★ What you walk out with tonight.") · 3 Parts, each `section.section#part-N` with section-kicker (klabel
"Part N · covers ...", h2, `.tag.concept "5 min live"`), a `.lede`, ONE figure, three `details.card`
accordions (summary: `.mode.live` or `.mode.self`, title, `.mini`, `.caret ▶`; two Live and one
Self-study per Part), and one `.callout.example` with `span.ex-pill` "Real world" · section#demo-1
Build-along (klabel "Build-along", h2, `.tag.demo "★ 22 min · everyone builds"`, .lede, ONE figure,
`.steps > .step` (five or six steps; at least two carry a `.prompt-box.good` with a `span.label`, placed
BELOW the step's `<p>`), the widget div(s) named in your outline placed BETWEEN `.steps` blocks or after
the figure exactly as the template does, never inside a `.step`), a closing `.callout.tip` ·
section#exercise Homework (klabel "Homework", h2 "Before session N+1", `.tag.exercise "30 min"`, ol with
4 items) · section#quiz (klabel "Check yourself", h2 "Three questions", the line "Clear all three and
session N gets stamped in your passport.", 3 x `.quiz-q data-answer="0-based"` with `p.qtext`, four
`button.qopt` "A · ..." to "D · ...", `p.qwhy`; one `p.quiz-score` after the last; vary the correct
position) · section#official, klabel "Sources covered", h2 EXACTLY "What this session teaches, and where
it came from", `.covered > .covered-row` (pill solid ✓ / light ◐ + name + note; 6 or 7 rows; one row for
"Ironbark Freight" saying constructed), then the `.mono` line EXACTLY "Every fact on this page, and its
verification tier, is recorded in the course's source map." · section.cheat#cheatsheet (h3 "Session N
cheat sheet <span>· pin this</span>", .grid-2 of six .cheat-item) · `.callout.next` with `.nx-pill`
"Next session" · footer.pagefoot · then the three script tags EXACTLY as the template ends:
`../assets/awf-sample.js?v=1`, `../assets/awf-live.js?v=1`, `../assets/app.js?v=1`.

Head: the template's social meta block with this page's own title, description and url
(`https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/<file>`; keep the og-cover.png
image lines as they are); `<title>Session N · <title> - learn aws foundation with phoebe</title>`;
`<link rel="stylesheet" href="../assets/style.css?v=1">`. Nothing else external. No inline `<style>` in
the head and no inline `<script>` of your own.

First `details.card` in the FIRST Part is `open`; no other. Sentence case headings. Warm practitioner
voice, concrete, never dry; plain words first; every AWS term defined in a few words the first time it
appears on the page. Inside prompt-boxes escape `&` `<` `>`. 480 to 650 lines is guidance about depth,
never a target: never collapse whitespace, dissolve a list into a paragraph, or drop a component to fit.

## Hard rules (a violation is rework)

- NEVER an em dash or en dash, anywhere (prose, code, aria-labels, comments). Hyphen only.
- NEVER a cross mark of any kind (ballot x, heavy x, the red cross emoji and the multiplication sign are all
  banned, including as a "times" sign: write "x" or "times"). No tick-against-cross pairs in a figure. Label a state in words
  ("blocked", "arrives", "refused").
- No meta text: never "this course", "in this course", "the course teaches", "banned here". State the
  professional norm directly with its reason. The estate phrase in section#official is the only
  self-reference; "session 5" cross-references are fine.
- Attribution "by Phoebe Fu". Never "built with" a tool.
- The learner has NO AWS account. Never write "log in", "sign in to your account", "in your console",
  "run this in your terminal". Console and CLI steps are walkthroughs to READ: label such a prompt-box
  "CLI walkthrough · ... (read it, nothing to run)" or "Console walkthrough · ...", and label any shown
  output "illustrative output". The hands-on work is the in-page widget.
- Every number comes from the map (a quoted AWS fact, a list price with region and date, or the bench
  and exercise canon). Every number you attribute to a widget must be one the map's canon says the
  widget prints. Do not do your own arithmetic on canon numbers (no differences, percentages or
  totals that are not in the map).
- Quotes: only quotes that appear verbatim in the map's appendices, in double quotes, attributed to the
  AWS (or GitHub, GitLab) documentation in the sentence. Replace any dash inside a quote with a comma
  or a colon. Do not put a tier letter or a fact number (A, P, F49, 5.9) on the page.
- Prices: always "list price, US East (N. Virginia), read 2026-11-29". NAT gateway $0.045 an hour and
  $0.045 a GB; interface endpoint $0.01 an hour in each zone and $0.01 a GB; gateway endpoint no
  charge. Say once on the page that the pricing page draws these cells by script and the numbers come
  from AWS's own price feed, and that prices move.
- Contested points (map section "Contested"): teach the disagreement; never resolve it.
- NEVER "lottery" or "lotteries". Default to English words; no Chinese.
- Example ids only: account `111122223333`, CIDR ranges from 10.0.0.0/16, bucket, role and project
  names exactly as in the map's running case. Never a real company, account or person. The first time
  Ironbark appears in a section that uses it, write "Constructed Ironbark Freight example".
- Never Phoebe's own platform, employers or clients.
- Titles, ids and class names must not collide: figure prefixes are fixed per page (below); use no
  class beginning `awf-` except the widget container `awf-bench`; do not reuse the template's h2 texts
  except "Where we start" and "Three questions".
- Seams: do not teach IAM policy statement syntax (link Learn AWS b2), compute choice (link b5),
  Terraform or pipeline authoring (link them), data access models (link). Planned series siblings
  (medallion lake, Lake Formation and Athena, cross-account sharing, GitLab + Scalr deploy path, data
  app on Fargate / ALB / CloudFront, agent-ready platform) are "elsewhere in the series" with NO link.

## The in-page widgets (already built; you only place a div)

`<div class="awf-bench" data-mode="..."></div>` is filled by `awf-live.js`. Place it as a direct child
of the section (between two `.steps` blocks, or between the figure and the first accordion), never
inside a `.step`, `.card` or `.callout`. Modes and attributes:

- `data-mode="cidr" data-cidr="10.0.12.0/24"`: type a CIDR block; prints addresses, usable count
  (total minus 5), block boundary, inside the VPC or not, overlap with Ironbark's four subnets.
- `data-mode="try" data-rungs="private,nat,s3gw" data-rung="private" data-req="raw-read"`: two selects
  (foundation, request) and the hop-by-hop path. `data-rungs` limits the foundation list; ids are
  `public, private, nat, s3gw, ecr, oidc, allif, wide, tight`. Request ids: `raw-read, curated-write,
  weather-read, pypi, image-pull, app-logs, ci-push, ci-iam, outsider`. The select shows the LABELS
  from the map's ladder table (for example "4 · + S3 gateway endpoint"), so name foundations by those
  labels in your steps. It prints "Arrives" or "Blocked at the <hop>" plus the caller.
- `data-mode="sub" data-pattern="..."`: an operator select (StringEquals / StringLike) and a text box
  for the gitlab.com:sub value; prints "N of 4 callers can assume the role" and which of four callers
  are admitted or refused, or "IAM refuses to save this trust policy" for a value of only wildcards.
- `data-mode="lifecycle" data-policy="keep10"`: a JSON textarea with two preset buttons ("Keep the
  last 10", "Three rules by tag") and the outcome for 14 constructed images.
- `data-mode="alarm"` and `data-mode="full"` belong to session 6 only. `data-mode="place"` belongs to
  session 1 only.

Quote only widget outputs listed in the map's canon. For anything else say "read what the widget
prints".

## Figure grammar (hand-drawn, every figure)

Palette, ONLY these hexes (no invented greys): ink `#16242E` · muted `#4D5E69` · accent text `#4A6E84`
· accent line `#5B798C` (hachure and brackets only, never text) · deep `#2B4A5E` (big values) · soft
`#C3D3DC` · tint `#EEF4F7` · hairline `#E2E9ED` · contrast fill `#FF9900` (a FILL only, with ink text on
it) · contrast text `#8A4A00` · `#FFFFFF`. Universal reds `#991B1B` `#FEF2F2` `#FCA5A5` only for a
wrong-way panel. Text on a `#FF9900` fill is always ink: add `style="fill:#16242E"` to a muted line
that sits on orange, as the template does. Never put muted or accent text on orange.

- `<figure class="zoomable">` > `<svg viewBox="0 0 880 H" xmlns="http://www.w3.org/2000/svg" role="img"
  aria-label="the data, not the shape">` > `<defs>` + `<style>` + content, then
  `<figcaption>🔍 Click to zoom - takeaway</figcaption>`. Grow H, never W.
- Prefix unique per figure, used for every class and id: session N uses `sNa`, `sNb`, `sNc` for Parts
  1 to 3 and `sNd` for the build-along (s2a, s2b, ...). Copy the template's `<defs>` (filter `PSk`,
  hachure `PHc`, arrowhead `PAr`) with your prefix and a new integer `seed`.
- `<defs>` holds: a wobble filter `id="PSk"` (`feTurbulence type="fractalNoise" baseFrequency="0.02"
  numOctaves="2" seed="<int>"` + `feDisplacementMap scale="2.4"`), a hachure pattern `id="PHc"` (7x7
  userSpaceOnUse, rotate(-38), one `#5B798C` line, opacity .5), an open arrowhead `id="PAr"`. ALL
  shapes sit inside ONE `<g filter="url(#PSk)" fill="none" stroke="#16242E" stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round">`; rects carry a tiny rotation (under 1 degree for
  panels). Fills: white, tint, the hachure for "the data" or "the traffic", and orange ONLY for the one
  thing the figure is about. A label on a hachure fill sits on a white rect placed OUTSIDE the filtered
  group, as the template does.
- ALL `<text>` outside the filtered group, font `Inter, sans-serif` (code in `ui-monospace, Menlo,
  monospace`), never below 10.5px. Text classes as in the template: `.PH` 800 12px ink · `.PL` 600 12px
  ink · `.PS` 400 11px muted · `.PA` 700 11px accent text (caps captions) · `.PV` 800 13-16px deep ·
  `.PN` 400 12px muted (bottom note).
- Fit: max chars is about (box width - 20) / 7 at 12px and 6.4px a char at 11px (mono 6.7px a char);
  full-width note under 105 chars; bottom note 22px below the last row and H clears it by 20. When in
  doubt, shorten. NO line, arrow, bracket, gridline or axis may cross or touch any text: route arrows
  through empty space and keep 6px clear of labels. No text may leave its box. No two texts overlap. No
  two filled rects in a hand-stacked pile overlap. Arrows must end ON the thing they point at.
- Floor: one figure per Part plus one in the build-along (four per page). Draw the MECHANISM (the
  address range cut into blocks, the packet choosing the most specific route, the call going through
  the endpoint and not the NAT gateway, who a trust condition admits, which images a rule expires),
  never a metaphor literally, never decoration, never an AWS architecture-icon diagram.

## Voice and honesty

Every Part gets one "Real world" callout built on an official statement from the map (a documented
error, a limit, a default, a pricing example). Ironbark is constructed and says so. The lifecycle and
sub widgets are teaching models and the page says so where it relies on them. Prices are list prices
with region and date, never "what you will pay". These documentation pages change: the coverage rows
say "read at source 2026-11-29".

## Cross-links (absolute URLs, only these)

- Learn AWS: https://phoebefu6.github.io/learn-aws-with-phoebe/ · who can touch what:
  https://phoebefu6.github.io/learn-aws-with-phoebe/courses/a3-who-can-touch-what.html · IAM policies as
  code: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b2-iam-policies-as-code.html · the IAM
  and cost bench: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b8-the-iam-and-cost-bench.html
  · Lambda or a container: https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b5-lambda-or-a-container.html
- Learn Terraform: https://phoebefu6.github.io/learn-terraform-with-phoebe/
- Learn GitLab: https://phoebefu6.github.io/learn-gitlab-with-phoebe/
- Data Access Control: https://phoebefu6.github.io/learn-data-access-control-with-phoebe/
- Hub: https://phoebefu6.github.io/learn-with-phoebe/
- Other sessions: relative links such as `06-cloudwatch-and-the-reachability-bench.html`.

## Footer chain and session titles

Files and exact titles (sentence case; the bracketed words are the h1 accent span):
1. `01-the-layer-everything-stands-on.html` · The layer everything [stands on]
2. `02-a-vpc-with-private-subnets.html` · A VPC with [private subnets]
3. `03-endpoints-instead-of-the-internet.html` · Endpoints instead of [the internet]
4. `04-roles-trust-and-oidc.html` · Roles, trust and [OIDC]
5. `05-ecr-where-images-live.html` · ECR: where [images live]
6. `06-cloudwatch-and-the-reachability-bench.html` · CloudWatch and the [reachability bench]

Footer left: `Session N of 6 · learn-aws-foundation-with-phoebe · by Phoebe Fu &nbsp;·&nbsp; 📚 <a
href="https://phoebefu6.github.io/learn-with-phoebe/">Learn with Phoebe ↗</a>`
Footer right: `<a href="PREV FILE">← Prev: PREV TITLE</a> &nbsp;·&nbsp; <a href="NEXT FILE">Next: NEXT
TITLE →</a>`.

## Before you return

Re-read your file once for: dashes, cross marks, "this course", any number not in the map, any quote not
in the map, tag balance (every `<details>`, `<section>`, `<figure>`, `<svg>`, `<text>`, `<g>` closed),
four figures with unique prefixes, three quiz questions with four options, exactly one `open` card.

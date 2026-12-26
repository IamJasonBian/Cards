# Patterns page: card redesign, per-pattern files, LeetCode sync

## What we want when done (in plain words)

- Anyone can open the Patterns page, type their LeetCode username, and see
  their own solved ticks and counts on every pattern. No password, no cookie
  pasting.
- Opening a pattern shows a card that reads at a glance: problems as a list of
  links, techniques as tags, structures as inline code, and the two solutions
  side by side with the differences marked.
- Adding a new pattern means adding one Markdown file. No styling, no colour
  map, no hand-typed counts.

## Decisions

- Audience: any visitor. Shared pattern content plus a personal layer.
- Sync: public LeetCode username only. No credentials.
- Authoring: one file per pattern, validated at build time.
- Theme: the site already has a native dark theme on `main`, so the card is
  designed for it. (An earlier draft of this plan had "add a dark theme" as a
  step; it was dropped once that turned out to exist.)

## What was built

### 1. One file per pattern

- `content/patterns/NN-name.md`, one per pattern. Format and rules are in
  [`content/README.md`](../../content/README.md).
- `src/lib/patternFile.ts` parses and validates. The app loads the files with
  `import.meta.glob`; `scripts/check-patterns.ts` runs the same parser as the
  first step of `npm run build`, so a malformed file fails the build with the
  file name and the reason.
- The 25 existing patterns were migrated with an exact round-trip check.
- Tag colour is derived from the tag name. The hardcoded per-pattern solve
  counts and the "639 problems solved" footer are gone from the Patterns page.

### 2. Card redesign

- Key problems: a column list of links with a readable difficulty label and a
  solved tick.
- Techniques: outlined tags. Structures: inline code. Labels in a left column.
- Code: Reference and Optimal side by side when the card is wide enough, tabs
  otherwise. Each pane has a copy button and Python colouring.
- Lines that differ are marked from an automatic diff, so authors mark
  nothing. When the two versions share almost nothing, no marks are shown.
- Complexity is shown once when both versions match.
- The optimal note is a callout under the code.
- The practice-set view (`#patterns/<id>`) uses the same components.

### 3. LeetCode sync

- Server: `GET /api/leetcode/profile/:username` reads the public profile
  (cached 10 minutes, rate-limited per IP). `GET` / `POST
  /api/patterns/progress` store the visitor's username and manual ticks against
  the existing anonymous visitor cookie.
- Client: a "Track your progress" panel on the Patterns page, a progress line
  on each pattern ("2 of 9 key problems · 90 solved in Depth-First Search"),
  and ticks on problem rows. Local storage is the fallback when the backend
  cannot store progress.
- Limit: LeetCode's public profile exposes totals, per-topic counts and only
  the 20 most recent accepted problems. Older solves are ticked by hand; the
  panel says so.
- Each pattern file may name a LeetCode topic (`topics:`) for the "solved in"
  count. The initial mapping is a judgment call and is one line per file.

## Rollout (stages)

1. Backend: deploy the server with the three new routes. They are additive;
   nothing existing changes. Check `/api/patterns/progress` returns JSON.
2. Frontend preview: the pull request's Netlify preview. Check the card and
   the content against the live site.
3. Frontend production: merge to `main`. Check the Patterns page on the live
   site, then connect a username.

If the frontend ships before the backend, the page works and the connect panel
reports that sync is not available on the server yet.

## Out of scope

- Importing a visitor's own solution code.
- Accounts or sign-in beyond the anonymous visitor cookie.
- Other views (Systems Design, Flashcards, landing stats).

## Open questions

- Should visitor identity stay as the anonymous cookie or come from a sign-in?
- Is per-topic count plus manual ticks enough, or should a public GitHub
  solutions repo be supported for full history?

## Screenshots (local build)

| Desktop card | Phone |
| --- | --- |
| ![Desktop card](screenshots/card-desktop.png) | ![Phone](screenshots/card-phone.png) |

| Not connected | Connected |
| --- | --- |
| ![Not connected](screenshots/sync-not-connected.png) | ![Connected](screenshots/sync-connected.png) |

## Design references

Third-party screenshots are linked, not copied into this repository.

Layout (numbered accordion list, sidebar mirroring content):

- [Codecademy syllabus](https://mobbin.com/screens/294fb027-ac2c-4bad-a28c-1ea4dd3b5ea9)
- [Coursera course module](https://mobbin.com/screens/a6bf611d-bc6f-4f73-bd62-7579906d27e8)
- [Magnific Academy course](https://mobbin.com/screens/72eaa4be-e78f-470a-9554-720e58cce8e3)
- [Squarespace course content](https://mobbin.com/screens/3672a930-a2ba-48cb-a5fe-e03e94cf6e60)

Code blocks (header bar, copy, tabs, numbered steps):

- [Clerk setup steps](https://mobbin.com/screens/382be08d-b9cd-412e-b88f-aca632720e08)
- [LangChain quickstart](https://mobbin.com/screens/568fff70-41fd-4660-a3b6-eb843e6e14d9)
- [Base44 API docs](https://mobbin.com/screens/67828c1b-90e1-4e8d-89a1-9e6f6cec99b4)
- [Hashnode: copying code](https://mobbin.com/flows/fac6d5ab-8067-4cad-b490-1d4abcb45935?tab=screens)
- [Grok: copying code](https://mobbin.com/flows/834c3551-4a12-441d-97fe-5cf21ca3479b?tab=screens)

Diff and comparison:

- [Cursor: unified and split diff](https://mobbin.com/flows/bd181687-604c-47a1-b7ba-e3ef21b4a27f?tab=screens)

Label and value rows, tags:

- [Sentry tag table](https://mobbin.com/screens/906938fc-3914-4f31-ae27-bc08a2e9e412)
- [Bonsai property panel](https://mobbin.com/screens/1a855d32-ead2-424a-9281-0d4f01b428c2)

Connect and sync:

- [Churnkey: connect account](https://mobbin.com/screens/f3004223-462d-4443-848d-0f781b34bd28)
- [Luma: account syncing](https://mobbin.com/screens/8634f778-63a3-472e-8d0a-357ea5e53e54)
- [Melio: sync and import](https://mobbin.com/screens/15965f92-ba3b-45fd-b304-ffd6d43902ed)

Other:

- [capy.ai](https://capy.ai/): one accent colour, near-square tags, mono
  captions, a repeated section-header formula.

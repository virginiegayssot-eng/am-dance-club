# Conventions

See `PROSPECTS.md` in this repo for durable prospect briefs (Dynamic Pilates,
and any future ones) — check it before starting work on a prospect demo,
since scratchpad files from earlier sessions don't survive between
containers.

## Infra / accounts (Supabase, Netlify, etc.) — read before assuming access

Dashboard-only settings (a Netlify site's custom subdomain, who's been
invited to a Supabase org, Stripe dashboard config) live **nowhere in
code** — there's no file to grep for them. A conversation discussing them
is not durable either: long sessions get auto-summarized as they grow, and
a brand-new session starts with zero memory of any prior chat regardless.
The only thing that survives between sessions and containers is what's
actually committed to a repo file. So: whenever an infra/account decision
gets made in chat, write it here (or update it here if it changes) rather
than trusting it'll still be known next time. This section is that record
— keep it current instead of re-discovering this list of gotchas from
scratch each time.

**Supabase org/project map (as last confirmed 25 Sep):**
- **THE A.M** (`main`) — own project under `virginie.gayssot@gmail.com`'s
  main personal org (Pro plan, 3 projects).
- **BYLA** — project lives in an org called **"VIA"** (Free plan). This is
  a different org from "THE VIA APP" below — easy to mix up, check the
  exact org name before assuming which one holds which project.
- **Otherwise** — project **"OTHERWISE APP"** (ref `dnojkediqjulnljjszrv`)
  lives inside org **"THE VIA APP"** (Free plan) — *not* inside a
  separate org literally named "Otherwise", which also exists but is
  empty/unused (an invite was originally sent there by mistake before the
  project's real location was found). Don't be thrown by the similar name.
- **Demo Dynamic Pilates** — placeholder org/project from an early Dynamic
  Pilates exploration, confirmed unused — a candidate to delete to free up
  a Supabase free-tier project slot if one's ever needed.
- **demo-app** — separate org, 1 project (relationship to the `demo`
  branch not yet confirmed — don't assume it's the same thing without
  checking).
- **Supabase free-tier constraint:** max 2 free *active* projects **per
  account**, counted across every org that account owns/admins — not
  per-org. Creating a new org does not grant a fresh allowance. A paused
  project likely doesn't count against this (unconfirmed in Supabase's own
  docs, only inferred from observed behavior).

**Netlify site naming:** BYLA's and Manea's live URLs include "the via
app" in the subdomain instead of a random Netlify-generated name. The
mechanism is Netlify's Site settings → General → Site details → "Change
site name" (renames the `*.netlify.app` subdomain) — but the exact string
each site was renamed to hasn't been confirmed/recorded here yet. Next
time either site's Netlify dashboard is open, capture the exact site name
here so Otherwise's site can match the same pattern instead of needing to
be reverse-engineered again.

**MCP connector auth is session-scoped, not just account-scoped:**
reconnecting a connector (e.g. Supabase) in Settings → Connectors updates
account-level auth, but a session whose MCP connection was already
established when it started keeps using the auth that was valid at that
time — it does not pick up a fresh reconnect. If a newly-granted org/access
isn't showing up despite confirming the grant on the provider's own
dashboard, the fix is a **new session**, not re-checking the same session
again.

**Resend accounts (confirmed 26 Nov) — THE A.M sends through a different
domain than it looks like it should:** THE A.M's own domain,
`theamdance.com`, has never passed Resend's domain verification (shows
`Failed` in Resend — a DNS/DKIM issue on the domain's own registrar, not
something fixable from code). Because of that, THE A.M's `RESEND_FROM`
Netlify env var was set to `hello@thevia.app` instead — the shared VIA
platform's own Resend domain, which *is* verified — as a working fallback.
This means:
- There are at least three separate Resend accounts/workspaces in play:
  the personal one under `virginie.gayssot@gmail.com` (only has
  `theputtylab.com.au` — a different business, The Putty Lab, unrelated to
  any VIA client), a `theamdance` workspace (has `theamdance.com`, status
  Failed), and the shared **VIA** workspace (has `thevia.app`, Verified —
  this is the one actually in use for THE A.M's real sends). Check the VIA
  workspace first when looking for THE A.M's (or likely any VIA client's)
  actual Resend activity/logs — not the personal or theamdance ones, which
  look like the obvious place to check but aren't where sends actually go.
- Every THE A.M email (`broadcast-email`, `bookings`, reminders, etc.) is
  sent as `"THE A.M Dance Club" <hello@thevia.app>` — the display name
  still reads fully branded in a recipient's inbox, but the underlying
  address is the shared VIA one, not a THE A.M-specific address. A member
  hitting Reply sends to `hello@thevia.app`, not somewhere monitored
  specifically for THE A.M — flagged as a real gap, not yet fixed.
- The actual fix (making `theamdance.com` verify properly on Resend so
  THE A.M can send from its own domain again) requires DNS changes at
  THE A.M's domain registrar — outside what's doable from a coding
  session. Worth checking whether BYLA/Manea/other VIA clients have the
  same domain-verification-failed-so-falls-back-to-thevia.app situation
  next time a client's email sending is in question.
- **Confirmed working 26 Nov:** user sent herself a test email through
  Message a Segment and it arrived fine — the `hello@thevia.app` fallback
  is a real, working setup, not just a theory. No action needed unless
  the Reply-To gap above becomes an actual problem.

## `demo` always tracks the latest version

`demo` is the branch shown to prospective new clients — it needs to reflect the current state of the app at all times, not a snapshot from whenever it was last touched. **Whenever you ship a change to THE A.M (`main`) — a bug fix, a visual/UX modernization, a new feature — port the applicable parts to `demo` too, in the same session, without waiting to be asked.** This applies even when the user's request only names `main` or another specific client.

What "applicable parts" means in practice:
- **Visual/UX/styling changes** (tab bars, card layouts, toggle polish, color/spacing tweaks) — port as-is, swapping in `demo`'s own accent color (`#221f1c`) wherever THE A.M's `#2041d8` appears. These are exactly what a prospect judges the product on, so don't skip them.
- **Bug fixes** — port if the same bug exists on `demo` (check first; don't assume). Stale-copy/wording bugs in particular tend to exist on every branch that forked before the fix.
- **Features gated behind real client data or infra that `demo` doesn't have** (the four automatic reminder emails and their cron jobs, anything requiring a live Stripe/Resend/push setup) — use judgement: a prospect exploring the UI benefits from seeing the feature's settings/UI even without live cron jobs actually running, but don't wire up real scheduled sends or spend a client's `CRON_SECRET`-equivalent on a demo environment. If unsure whether a feature is demo-appropriate, ask rather than silently skipping it.
- Features still mid-build or explicitly deferred by the user for a specific client (see the Porting checklist below) don't need to jump to `demo` ahead of that client — port to `demo` once the feature is actually finished and shipped somewhere real.

Build-verify-commit-push on `demo` the same way as any other branch — don't skip the build check just because it's not a "real" client.

## Wide content on mobile

Never wrap a `<table>` (or any content that can exceed the viewport width — wide flex rows, long unbroken text) in a container that only has `overflow-hidden`. That clips anything past the edge with no way to scroll to it — the content silently becomes inaccessible on mobile instead of erroring.

If the outer wrapper needs `overflow-hidden` to clip rounded corners (the `card` class), nest the scrollable content in its own `overflow-x-auto` div:

```tsx
<div className="card overflow-hidden">
  <div className="overflow-x-auto">
    <table className="w-full text-sm font-body">
      ...
    </table>
  </div>
</div>
```

Check this whenever adding a new `<table>` or wide row of content — test it at a narrow (375px) viewport width before considering it done.

## Never use window.confirm() / alert() / prompt()

This app is installed as a standalone PWA (`manifest.json` has `display: standalone`). Native browser dialogs — `confirm()`, `alert()`, `prompt()` — are unreliable in iOS's standalone WKWebView and can silently no-op instead of showing anything. Since destructive actions are almost always gated with `if (!confirm(...)) return`, the no-op makes the button look completely broken on an iOS home-screen install — the exact bug that hit every delete/cancel action in the instructor dashboard.

Always use `src/components/ConfirmDialog.tsx` for confirmations instead:

```tsx
const [confirmDialog, setConfirmDialog] = useState<{ message: string; confirmLabel?: string; action: () => void } | null>(null);

function deleteThing(id: string) {
  setConfirmDialog({
    message: "Delete this? This cannot be undone.",
    action: async () => {
      await supabase.from("things").delete().eq("id", id);
      loadData();
    },
  });
}

// in JSX:
{confirmDialog && (
  <ConfirmDialog
    message={confirmDialog.message}
    confirmLabel={confirmDialog.confirmLabel}
    onCancel={() => setConfirmDialog(null)}
    onConfirm={() => { const action = confirmDialog.action; setConfirmDialog(null); action(); }}
  />
)}
```

For non-destructive error/info messages, prefer inline UI state (an error banner, a toast) over `alert()` for the same reason — it hasn't caused a reported bug yet since it's not delete-blocking, but it's the same underlying risk.

## Timezone-sensitive date math

`class_date` and `class_time` are stored as the studio's local wall-clock time with no timezone offset (e.g. `"19:00:00"` for a 7pm class). The server (Netlify Functions) runs in UTC. Constructing a `Date` directly from those columns — `new Date(`${class_date}T${class_time}`)` — gets silently parsed as if `class_time` were already UTC, not Sydney time. A 7pm class becomes "7pm UTC", 10-11 hours later than reality.

This is invisible for anything that only *displays* the date (`new Date(class_date + "T00:00:00").toLocaleDateString(...)` is fine — no time-of-day math involved). It's a real bug only when the result feeds a genuine elapsed/remaining-time calculation against `Date.now()`. That happened once already: `src/app/api/bookings/cancel/route.ts` compared `classDateTime` to now to decide whether a cancellation was inside the 24-hour refund window, and the 10-hour skew let cancellations well inside the real window slip through as refundable.

Whenever you add logic that needs "how many hours until/since this class," convert with the studio's real timezone instead of parsing the raw string:

```ts
function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const utcDate = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
  const tzDate = new Date(date.toLocaleString("en-US", { timeZone }));
  return tzDate.getTime() - utcDate.getTime();
}
function studioDateTimeToUTC(dateStr: string, timeStr: string): Date {
  const guess = new Date(`${dateStr}T${timeStr}Z`);
  const offsetMs = getTimezoneOffsetMs(guess, "Australia/Sydney");
  return new Date(guess.getTime() - offsetMs);
}
```

This also handles daylight saving correctly, since it looks up the real offset for that specific date rather than hardcoding +10 or +11. Every VIA studio so far is Sydney/Melbourne (same offset) — swap the timezone string if a future client is elsewhere.

## Same-day classes need a secondary sort by time

Both the public `/classes` page and the Dashboard's own class list query `classes` ordered only by `class_date` — with no `class_time` tiebreaker, multiple classes on the same day come back in whatever order Postgres happens to return them (usually insertion order), not chronological order. Found on Manea: a 7:15pm Heels class was listed before a 6:00pm Sensual Sessions class on the same Thursday. The same missing tiebreaker existed on THE A.M, BYLA, and `demo` too — fixed on all four by adding `.order("class_time", { ascending: true })` right after the `class_date` order call. `template` hasn't been checked yet — same fix if it has the same gap.

## Toggle switches (on/off pills)

A toggle built as a `<button>` track with an absolutely-positioned `<span>` knob needs an *explicit* base position — `left-1` plus `translate-x-N` for the "on" delta — never just `top-1` (or nothing) plus a bare `translate-x-N` off an implicit `left: auto`. Relying on the browser's static-position resolution for an absolutely positioned lone child renders inconsistently — a real bug: THE A.M's Reports > Settings reminder toggles rendered as a stray floating circle next to the pill instead of a clean sliding knob. Also add `appearance-none border-0 p-0` to the `<button>` itself — an unstyled `<button>` can pick up native OS chrome that fights the custom fill. Working recipe:

```tsx
<button className={`relative inline-flex items-center appearance-none border-0 p-0 w-12 h-7 rounded-full ${on ? "bg-[#accent]" : "bg-gray-300"}`}>
  <span className={`absolute left-1 w-5 h-5 rounded-full bg-white transition-transform ${on ? "translate-x-5" : "translate-x-0"}`} />
</button>
```

## Async form handlers need try/catch/finally

A `set...Loading(true)` at the top of an async submit handler with no matching `finally` leaves the button stuck (e.g. "Creating…" forever, requiring a page reload) the moment anything throws before the normal success/error branches — including something as ordinary as a non-null assertion (`profile!.id`) firing because `profile` hadn't finished loading yet. Real bug: THE A.M's "New Class" form did exactly this. Wrap the body:

```ts
async function submit() {
  setLoading(true);
  setError("");
  try {
    // ...validation, the actual request...
    if (error) throw new Error(error.message);
    // ...success side effects...
  } catch (err: any) {
    setError(err?.message ?? "Something went wrong — please try again.");
  } finally {
    setLoading(false);
  }
}
```

so any failure — expected or not — always resets the UI and shows a message instead of hanging silently. None of the existing form handlers in `instructor/page.tsx` do this yet; add it to any you touch, don't feel obligated to retrofit ones you aren't already changing.

## Wide flex rows on mobile (tab bars, filter chips)

Same root problem as the "Wide content on mobile" table rule above, different shape: a tab/filter row with several buttons and no `overflow-x-auto` doesn't wrap — it silently overflows and drags the *whole page* into horizontal scroll, cutting content off on both edges. Real bug: Reports' 5-tab row (Revenue/Attendance/Members/Birthdays/Settings) did this on a phone once the Settings tab was added. Wrap it the same way the table rule does:

```tsx
<div className="overflow-x-auto mb-8 border-b border-gray-200">
  <div className="flex gap-1 w-max">
    {tabs.map(tab => <button key={tab.key} className="whitespace-nowrap ...">{tab.label}</button>)}
  </div>
</div>
```

## Admin tier (`is_admin`)

Not every client has this column — it started on BYLA (multi-instructor: Majo is owner/admin, Lucha and Luji are regular instructors) and was later added to THE A.M ahead of hiring a second instructor. `role` stays `'instructor'` for everyone; `is_admin` only gates admin-exclusive UI (e.g. Marketing > Reminders, who can delete/reassign classes). Before writing code that reads `profile.is_admin` on a given client, check whether `supabase/add-admin-flag.sql` (or equivalent) actually exists and has been run there — it hasn't on Manea or `template`/`demo` yet.

## Second instructor / guest teacher on a class

Two independent, additive columns on `classes`: `instructor_id_2` (a second *registered* instructor co-teaching, `add-second-instructor.sql`) and `guest_instructor_name` (free text, for a teacher who doesn't have an app account at all, `add-guest-instructor.sql`). Both are optional on top of the normal `instructor_id`. THE A.M and Manea have `instructor_id_2` only so far; BYLA has both (that's where `guest_instructor_name` originated — Majo/Lucha/Luji occasionally bring in outside guest teachers).

Every place that names who's teaching a class needs to join all three, not just `instructor_id`:
- **The public classes list** — `w/ {[[name1, name2].filter(Boolean).join(" & "), guestName].filter(Boolean).join(" x ")}` (e.g. "w/ Manea & Rosaria" or "w/ Manea x Brenda"). This is the one that actually matters to a member deciding whether to book, and it's also the one most likely to be missed: it needs its own query to fetch **both** instructor IDs' profiles, not just `instructor_id`'s — a page can have the Dashboard's assign-instructor picker fully wired (both dropdowns work, the DB column is set) and still show only the first instructor publicly, because the classes-listing query's `instructorIds` collection only fed off `instructor_id`. That's a "the feature exists but doesn't actually show up" bug, not a crash, so it's easy to ship without noticing — found on Manea when she tried to credit a collab class and the second instructor never appeared to members.
- **The Dashboard's own class-row label** (`instructorNames` in `ClassRow`) — same three-way join.
- **The Assign Instructor modal** — needs a "Guest instructor" text input alongside the two instructor dropdowns (BYLA's copy: "For a guest teacher without a [Brand] account. Shown to clients as 'w/ {instructor1} x {guest}'.").

When a client has the `show_on_instructors_page` toggle (see BYLA/Manea's instructor-visibility feature), the assign-instructor dropdowns filter toggled-off instructors out for *new* picks but still allow someone already assigned to stay selected — never silently unassign a real teacher from a class they're already down to teach.

**Where the avatar/name sits on the public card matters, not just whether the data shows up.** Manea's class card originally put the "w/ Name" avatar+label as a small pill inside the colored header banner (next to the day-of-week). BYLA puts it in the white card body, right below the title, as a larger avatar next to plain text. Both technically "showed the instructor," but the user compared screenshots side by side and flagged it as looking structurally different — moved Manea's to match BYLA's body placement. When porting this feature to a new client, check where the reference client actually puts this block, don't assume "the name is visible somewhere on the card" is good enough.

## Guest booking (BYLA, 17 Sep)

A member can check "Bring a guest (+1 spot)" on `/classes` before booking, covering the two paths the user actually described (BYLA has no "Double Pass" product like THE A.M does — that pass type was removed a while back, so this is a different mechanism, not a revival of it):

- **Pass holder** — `/api/bookings` already computed `creditsNeeded = 1 + Math.max(0, guestCount - maxGuests)` (a pass type can carry a `max_guests` allowance that covers a guest for free, e.g. a hypothetical "Double Pass"-equivalent) and deducted/stored it correctly. The backend was fully built; the frontend just always sent `guestCount: 0` and had no checkbox. That was the whole gap on this side.
- **Casual (no pass)** — genuinely new: `/api/stripe/pass-checkout` now accepts `guestCount`, sets the Stripe line item `quantity: 1 + guestCount` (charges per person, not per booking), and passes `guestCount` through session metadata; the webhook reads it from there to set `registrations.guest_count` on the confirmed booking.
- **Cleaned up in the same pass:** the webhook had dead code from BYLA's old "Double Pass" era (`isDoublePass` metadata, `passTypeId === "double"` branches) that could never actually run since `PASS_CONFIGS` no longer has a `"double"` key — removed rather than left as confusing dead branches next to the new real `guestCount` logic.
- **Capacity bug found and fixed along the way:** `class_registration_counts` counted registration rows (`count(*)`), not real attendees — a member bringing a guest only ever counted as 1 toward capacity even though 2 people show up. Changed to `sum(1 + guest_count)`. Needs `supabase/add-guest-capacity-fix.sql` run once against BYLA's real Supabase project (idempotent `create or replace view`).
- **Not fixed, flagged for later:** the casual/Stripe booking path has never enforced class capacity at all (no capacity check anywhere in `pass-checkout/route.ts`) — a pre-existing gap, unrelated to guests, out of scope for this change.
- Not yet ported anywhere else — this was built specifically for BYLA's reported case. THE A.M has its own real "Double Pass" product instead (a different mechanism, not this one), so check what a client actually wants before assuming this is the right shape to copy elsewhere.

## Edit Class (Dashboard)

Started on BYLA — before this, THE A.M/Manea/`demo`'s "New Class" modal only ever inserted; once a class existed, the only options were Cancel or Delete, so fixing a typo'd price or a wrong time meant deleting and recreating (losing bookings). BYLA's Dashboard adds an "Edit" button to each `ClassRow` that reopens the same modal pre-filled (`openEditClass(cls)`), with a single `saveClass()` that inserts or updates depending on whether an `editingClassId` is set (`openNewClass()` clears it back to create-mode). Ported to Manea 29 Aug (its category/alt-duration/special-class fields carried straight through into the edit form too, since it already had them on create — no need to strip anything down to match BYLA's leaner field set), then to THE A.M and `demo` on 10 Sep in the same session (the `demo` port also added try/catch/finally to `saveClass()`, which THE A.M's version already had but `demo`'s pre-existing `createClass()` didn't — see the async-form-handler rule above). All four clients now have it.

Don't confuse this with the "Assign Instructor" flow above — that's a separate modal/button (the clickable "w/ ..." link) for instructor_id/instructor_id_2/guest_instructor_name specifically, and already existed identically across all three clients before this feature existed. A user comparing Manea's Dashboard to BYLA's and calling it "built completely differently" was pointing at the missing Edit button, not the (already-matching) instructor-assignment link.

## Classes page: show the class title, and description as an expandable toggle

The public `/classes` page card never rendered `classes.title` or `classes.description` at all on THE A.M, `demo`, or BYLA — the data was always saved correctly (the New Class/Edit Class form has always had both fields), just never displayed. Manea already had this right (`ReviewRequestPanel`'s neighbour on the classes card, not a component — just inline JSX): the card header leads with the title (`font-heading text-2xl`, day/date as a smaller line underneath, not the other way around), and if `description` is set it becomes a "Class details ↓" button that expands a paragraph on click, rather than always showing. Fixed on THE A.M and `demo` (10 Sep) to match Manea's exact pattern — shown for *any* class with a description, not gated to `is_special`, since a regular class occasionally having one (e.g. a one-off note) shouldn't be hidden either. **BYLA still has this gap** — not yet fixed there. Needs its own `expandedDescId` state distinct from whatever state already drives that page's "More options" payment-method toggle (`expandedId` on THE A.M/`demo`) — don't reuse the same state for both, they're independent UI elements that can both be open on the same card at once.

## Automatic reminders feature

Built first on THE A.M (`main`), then on `template`: booking reminders (email + push, ~12h before a confirmed class, to registered students only), win-back emails (members inactive 3+ weeks), birthday emails (added 27 Aug, `main` only so far — sent same-day, matched on `birth_date`'s month/day in Sydney time since the year on that column is just a signup placeholder), and automatic first-timer review-request emails (added 27 Aug on `main`, then 3 Sep on BYLA — see the timing note below for why BYLA's version fires on class-end-relative timing rather than a fixed daily time; asks a student for a review after their *first ever* attended class — "first-timer" for a given `attendance` row means the student has no other `attended = true` row, mirroring the existing manual review-candidates check exactly, just run on a schedule instead of on-demand). All four run behind a Supabase `pg_cron` schedule hitting `/api/reminders/booking`, `/api/reminders/winback`, `/api/reminders/birthday`, and `/api/reminders/review-request`, each gated by a `CRON_SECRET` header check, and a `reminder_settings` singleton row toggleable per-type from Marketing > Reminders (admin-only, so needs the `is_admin` column above first — see "Marketing section" below, this used to live on Reports > Settings but moved). All four now exist on THE A.M, BYLA, and Manea (see each client's checklist below) — `demo` deliberately has none (see its checklist: the settings/UI aren't built there since there's no `is_admin` tier to gate Reminders behind, and it isn't a live client anyway), and `template` still only has booking + win-back. When porting:

- **The email copy itself needs a rewrite per client, not a straight copy-paste.** All four templates live in `src/lib/reminder-email.ts` (three of them) and `src/lib/review-email.ts` (the review request), and are currently written in THE A.M's voice specifically — "the dance floor," "Ginny" as the sign-off, `@theamdance` as the Instagram handle, THE A.M's blue/pink color pair. BYLA (urban/reggaeton, black brand, Majo as the instructor-facing name) and Manea (beginner-friendly/confidence-building tone, burgundy brand, Manea herself signs off) each need their own copy in the same voice as their existing member-facing text (compare BYLA's homepage testimonial copy, Manea's instructor bio in `instructor-bios-seed.sql`) — don't just reuse "dance floor" or "Ginny" on either. The *structure* (header band, message, signature, footer band with a CTA) is the reusable part; the words and sign-off aren't.
- **The review-request email specifically is not just a copy change on BYLA — it asks for a different thing.** THE A.M and Manea both point at a real Google Business review link (`GOOGLE_REVIEW_URL`) and say so explicitly ("leave me a Google review"). BYLA's review flow is the in-app one instead (`/api/reviews/submit`, landing in the homepage carousel via `ReviewsCarouselPanel`/`reviews.status = 'pending'`) — its email needs to ask for a "normal" review submitted in the app, not a Google review, and must not link to a Google review URL that doesn't represent what actually happens there. Confirm which kind of review each new client actually wants before writing that one template. (Resolved for BYLA's own build: its automatic version reuses the existing `buildReviewEmailHtml` from `src/lib/review-email.ts`, which already links to `/dashboard`, not Google — no new template needed there. Manea's still needs its own Google-review-flavored template when it's built.)
- The manual review-request tools (`ReviewRequestPanel` — "First-timers by class" and "Any members") are unaffected by the automatic version above and keep working exactly as before; the automatic job is an additional path for the specific first-timer case, not a replacement.
- **Review-request timing is same-day and per-client, unlike the other three — and the right architecture depends on whether the client has one weekly class or several.** THE A.M runs a single Friday class, so a fixed daily cron time works: Friday 8am Sydney (`0 22 * * 4` UTC — Thursday 22:00 UTC, since Friday 8am Sydney falls on the UTC-Thursday side), with email copy naming the time of day ("this morning"). **A client with classes on multiple different days/times (BYLA, and Manea will be the same) can't use one fixed cron time at all** — a single daily time is either wrong for most classes or requires a separate cron entry per class-day, which breaks the moment the schedule changes. Built for BYLA instead as a generic "class end + 1 hour" job: `/api/reminders/review-request` runs every 15 minutes via `pg_cron`, computes each class's real end time in Sydney time (`sydneyDateTimeToUTC` + `duration_minutes`, added to `src/lib/date.ts`), and fires for any first-time attendee whose class ended 45–75 minutes ago — deduped via `attendance.review_reminder_sent_at` so the 15-minute polling can't double-send. This is the same shape as THE A.M's existing booking-reminder job (`/api/reminders/booking`, ~12h-before check every 15 min), just applied to "after" instead of "before." Reuse this generic pattern for Manea's build too rather than trying to pick one fixed daily time for a multi-day schedule — and since the email itself never states a fixed time of day ("thanks for dancing with us tonight" reads fine whenever it fires), it doesn't need the same-day copy rewrite THE A.M's fixed-time version does.
- Birthday and booking-reminder emails end with a compact footer band (colored background, a short line + a small button, table-layout not flex for email-client compatibility) rather than a bare ending — win-back's footer is different in kind (it's the only one stating a recurring day/time, not a CTA) and shouldn't be collapsed into the same pattern. Get the client's actual Instagram handle and any next-step CTA (book a class, etc.) before writing a new client's footer.
- Avoid em dashes in email copy — flagged during THE A.M's build as not matching the desired tone; write around them (a period, or restructure the sentence) rather than swapping in an en dash or other punctuation.
- Push notification infra doesn't exist on `template` or `demo` yet — only `main`, `byla`, and Manea have it (`push_subscriptions` table, `src/lib/push-admin.ts`, `/api/push/*`). Email (Resend) exists on every client already, so it's the one channel that always works; push is a bonus where the infra is present.
- Reuse the Sydney-time conversion helper (see "Timezone-sensitive date math" above) for the "is this class ~12 hours out" check — don't re-derive it inline like the cancel route once did.
- `sendPushToAll` broadcasts to everyone; reminders need a targeted send to specific student IDs only — add a `sendPushToStudents(studentIds, payload)` variant rather than reusing `sendPushToAll` with a workaround.
- The two Supabase extensions (`pg_cron`, `pg_net`) and the cron jobs themselves are enabled via plain SQL in a migration file — no special dashboard toggle, just the usual paste-and-run in the Supabase SQL editor, same as every other migration. Make each `create policy`/`cron.schedule` block idempotent (a `drop policy if exists` right before every `create policy`) — a partial first run followed by a retry is the normal case, not the exception.
- Give each client's cron jobs their own `CRON_SECRET` (don't reuse THE A.M's) and set it in that client's Netlify env vars.
- Same-day date-math bug to watch for: comparing a birthday (or any annual/recurring date) against `new Date()` directly instead of a midnight-normalized "today" silently rolls anyone whose event is *today* forward by a year, since midnight-of-today is always earlier than "right now." This exact bug hid Marketing > Birthdays' same-day entries — see "Timezone-sensitive date math" above for the general pattern; the fix here was normalizing both sides to midnight before comparing, not just the one side.
- **Win-back cadence bug (found 17 Sep, fixed on `main`/`byla`/`demo`/`template`):** the original win-back route re-fired the "we miss you" email every single 21 days, forever, for anyone who stayed inactive — no cap. Fixed to an escalating 3-stage schedule instead: 21 days, then 60, then 120, then nothing further until they attend again (which resets the sequence). Needs a `winback_count` int column on `profiles` (`supabase/add-winback-escalation.sql`, run once per client's real Supabase project) alongside the existing `last_winback_sent_at`. Manea doesn't have reminders built at all yet, so nothing to port there.

## Marketing section (`/marketing`)

Reminder settings started out on Reports > Settings but that's the wrong home — Reports is analytics, reminders/reviews/outreach are marketing actions. They now live on their own `/marketing` page (linked in Navbar next to Reports, visible to any instructor), with a `reminders` tab that's admin-only same as before. Built on `template` first, then ported to THE A.M (`main`) — port this page (and the Navbar link) alongside the reminders feature itself when porting to a new client, don't leave reminder settings sitting on Reports there.

Seven tabs (THE A.M; `template` still has the original four — Merch/Discounts/Reviews-carousel move hasn't been ported there yet): **Review Requests** (the existing first-timers/any-member review-email tool, pulled out into `src/components/ReviewRequestPanel.tsx` so it can be used both here and from its original spot on the instructor dashboard's quick-action button after marking attendance — deliberately left as two separate mounts of the same component rather than threading it through the dashboard's much larger page state), **Reviews** (homepage testimonial-carousel management — approve/add/delete — in `src/components/ReviewsCarouselPanel.tsx`; distinct from Review Requests, which only sends request emails), **Merch** (`src/components/MerchPanel.tsx`) and **Discounts** (`src/components/DiscountsPanel.tsx`), **Birthdays** (moved off Reports, same upcoming-birthdays calc), **Message a Segment** (new: pick a filter — no active pass / inactive 3+ weeks / all members — then send a one-off email via `/api/instructor/broadcast-email`; this is the manual, one-time counterpart to win-back's automatic recurring nudge, no new DB table needed since it doesn't dedupe or reschedule), and **Reminders** (the toggle pair, admin-only).

Merch, Discounts, and the Reviews carousel used to be tabs on the instructor Dashboard (`instructor/page.tsx`) — moved out because they're marketing actions, not day-to-day class-running ones. Each was extracted into its own self-contained panel component (own `useEffect` fetch, own state, own `<Modal>`/`<ConfirmDialog>`) rather than refactored in place, same reasoning as `ReviewRequestPanel`: `instructor/page.tsx` is large, live, and hard to browser-test, so a clean lift-and-shift into an isolated component is lower risk than threading three more features through its shared state. `src/components/Modal.tsx` is a shared copy of the modal shell used by these three panels — `instructor/page.tsx` keeps its own local `Modal` function for its remaining forms untouched, so don't try to consolidate the two into one without checking every remaining caller in that file.

**Note (29 Aug):** the Dashboard's old "Marketing" entry-point card and the header's generic "Send Review Emails" button were later removed as redundant — Marketing is already reachable from the Navbar, and the per-class "Send Review Emails" button that appears on the Dashboard right after marking attendance is the one worth keeping (it's the convenient, in-the-moment version; the Navbar link covers the rest).

### Tab bar & panel styling (29 Aug modernization pass)

Both `/marketing` and the instructor Dashboard's tab row moved from plain underlined tabs to a shared pill style:

```tsx
<div className="overflow-x-auto mb-8 -mx-1 px-1 border-b border-gray-100">
  <div className="inline-flex items-center gap-1 w-max pb-3">
    {tabs.map(tab => {
      const Icon = tab.icon;
      const active = activeTab === tab.key;
      return (
        <button
          key={tab.key}
          onClick={() => setActiveTab(tab.key)}
          className={`flex items-center gap-1.5 font-body text-sm px-4 py-2 rounded-full whitespace-nowrap transition-colors ${
            active ? "bg-[#2041d8] text-white" : "text-gray-500 hover:text-black hover:bg-black/5"
          }`}
        >
          <Icon className="w-3.5 h-3.5" strokeWidth={2} />
          {tab.label}
        </button>
      );
    })}
  </div>
</div>
```

Every tab needs an `icon: LucideIcon` field alongside `key`/`label`. Three things people got wrong building the first version, worth not repeating:
- **No background/border/shadow on the outer wrapper.** An early draft put `bg-white rounded-full border shadow-sm` on the pill row's container — looked like a floating white card, since every page's `<body>` background is the brand's accent color (`#e4c3cc` pink on THE A.M), not white. Pills sit directly on that background; only the *active* pill gets a solid fill.
- **Keep the thin `border-b border-gray-100` under the row.** Without it the pill row and the content below it blur together — the old underline-tab design had this separation for free (each tab's own bottom border), the pill design needs it added back explicitly as one border on the wrapper.
- **`instructor/page.tsx` already imports a `Video` type from `@/lib/supabase`.** Importing the lucide-react `Video` icon for the Videos tab under the same bare name is a duplicate-identifier error (TS2300) — Next's production build doesn't type-check so this ships silently. Alias the icon import: `Video as VideoIcon`. Bit `main` and `demo` both on the first pass (caught by running `npx tsc --noEmit` before push, not by `npm run build`); fix it the same way whenever this tab bar gets ported to Manea/`template`.
- **`border-gray-100` isn't a universal separator color — check the client's actual `<body>` background before reusing it.** It reads fine on THE A.M (`#e4c3cc` pink), but every other client's body is close enough in lightness to `gray-100` that the pill row's bottom border goes effectively invisible while the class sits right there in the code, unnoticed: Manea (`#FCF4E9` pale cream), BYLA (`#e2d0fb` light lavender), and `demo`/Sable Studio (`#f4efe6` pale cream) all had this exact bug — found and fixed on all three now (Manea and `demo` first, then BYLA's Dashboard *and* its new Marketing page's copy of the tab bar in the same pass that built Marketing there). This was a recurring miss, not a one-off — it was fixed once on Manea, then shipped broken again on `demo` in the same session. **Do not trust the "reads fine on X" note from a prior pass; re-verify against the client's real `globals.css` `body {}` rule every single time**, including on branches already believed fixed. The fix is always the same and already sitting in that client's own `Navbar.tsx`, which never used `gray-100` in the first place: Manea → `border-primary/20`, BYLA/THE A.M → `border-[#000000]/20` / `border-[#2041d8]/20` (check the actual file, don't assume), `demo` → `border-[#221f1c]/20`. Whenever porting this tab bar (or a Marketing page's copy of it) to a new client — Manea's still needed on `template`'s eventual build — grep that branch's own `Navbar.tsx` for its border color and reuse it, don't copy `border-gray-100` on faith even if a past session's notes said it was fine.

`/marketing`'s tab content also picked up a `SectionHeader` (icon chip + title + one-line description) at the top of every tab, and panels that used to sit bare on the page background (Review Requests, Message a Segment) now sit inside a `.card` (the existing cream/pink-bordered surface — see `.card` in `globals.css`) for visual weight consistent with how Reports/Instructor already group content. Panels that already render their own grid of `.card` items (Merch, Discounts, Reviews carousel) were deliberately **not** wrapped in an extra outer card — that would nest the same cream/pink-border treatment inside itself and look muddy, not modern.

This same pill-tab treatment (with each client's own accent color swapped in for `#2041d8`) was rolled out to BYLA and `demo`'s Dashboard tab bars too. `demo` doesn't have `/marketing` yet (still on the old 4-tabs-on-Dashboard layout, like `template`), so only its Dashboard tab bar got the pill treatment — nothing to modernize on a Marketing section that doesn't exist there yet. Apply the same pill-bar treatment when `/marketing` eventually gets built on BYLA/Manea/`template`.

### Merch image upload (29 Aug)

Product images in Merch (Marketing > Merch on `main`/`demo`; still an inline Dashboard tab on `byla`/`template`) can now be uploaded straight from the instructor's phone/photo library instead of typing an image URL — same base64 → `/api/instructor/upload-<thing>-image` → Supabase Storage bucket pattern already used for news post images. New route `src/app/api/instructor/upload-merch-image/route.ts`, new public bucket `merch-images` created (idempotently) by `supabase/add-merch-image-upload.sql` — run that once per Supabase project before using this. Shipped on `main` and `demo` (both in `MerchPanel.tsx`, once `demo`'s Marketing section move carried its pre-existing inline version into the panel). Not yet ported to BYLA, Manea, or `template` — when it is, copy the file-input + `uploadMerchImage()`/`readImageAsBase64()` pattern from `MerchPanel.tsx` on `main` or `demo`, or from whichever branch still has it inline if the target also hasn't extracted Merch into its own component yet.

### Bug pattern: stale wording after the Terms & Conditions merge (found 29 Aug)

The standalone Filming Policy page got merged into one combined `/terms-and-conditions` page a while back (see the `#filming` section within it) — signup's checkbox and the Dashboard's re-consent prompt were updated to say "Terms & Conditions" at the time, but the instructor Dashboard's Members list badge (`s.filming_policy_accepted_at && ...`) was missed and still read "Filming policy accepted" with a "Accepted the Filming & Photography Policy on ..." tooltip. Found on THE A.M, and the exact same stale copy was sitting on BYLA, Manea, and `demo` too — fixed on all four to "Terms & Conditions accepted" / "Accepted the Terms & Conditions on ...". The underlying column/state name (`filming_policy_accepted_at`) is intentionally left as-is; this was a display-label-only fix, not a rename. If a new client is forked from any of these branches, check that badge's wording matches whatever `/terms-and-conditions` actually says there before shipping.

### Message a Segment: Push Notification + Send History (26 Nov)

Two gaps found the same day the rate-limit bug (below) was: there was no way to send a one-off push notification without publishing a News post (which permanently adds it to the News feed — wrong for a transient "class tomorrow at 7am" nudge), and no record of who a past broadcast (email or push) actually reached, so after sending in a couple of batches there was no way to tell who'd already gotten it short of checking Resend's own dashboard.

- **Push Notification** — a new section under Message a Segment's existing email form, reusing the exact same segment/recipient picker (`selectedBroadcastIds`) so push and email share one audience-selection UI, but with its own title/body fields and its own send button. New `/api/instructor/broadcast-push` route, calling the existing `sendPushToStudents` helper (already used by the automatic booking reminders) — never touches `news_posts`.
- **Send History** — new `broadcast_sends` / `broadcast_recipients` tables (`supabase/add-broadcast-log.sql`) log every send: subject/title, message/body, and each recipient's name/email with `sent`/`failed` status. Marketing > Message a Segment shows a **Recent Sends** list underneath both send sections, expandable per entry to see exactly who it reached. Both `broadcast-email` and `broadcast-push` write to these tables.
- Shipped on `main`, `byla`, and Manea — all three have push infra (`push_subscriptions`) so both pieces apply fully. `demo` has no push infra, so it only got the Send History half (email only) — see its checklist entry.
- Migration run against THE A.M's and Manea's real Supabase projects. **Still outstanding — no Supabase access from this session (different org):** run `supabase/add-broadcast-log.sql` against BYLA's real project, and against `demo`'s.

### Bug fix: Message a Segment email hit Resend's rate limit (26 Nov)

`broadcast-email` sent the whole recipient list back to back with no pacing — Resend caps at 10 requests/second, so anything over ~10 recipients came back mostly as "Too many requests" failures instead of actually sending. Fixed on `main`, `byla`, `demo`, and Manea: a 150ms delay between each send plus a single retry with a longer backoff for anything still rate limited. `template` not checked — same fix needed if/when its Marketing section gets the modern Merch/Discounts/broadcast layout (see its checklist).

## Members list search (3 Dec)

The Dashboard's Members tab rendered `allStudents.map(...)` with no filtering at all — fine with a handful of members, unusable once a client has dozens (BYLA's case: Majo has enough members that scrolling to find one by eye was the complaint). Added a search input above the list (`memberListSearch` state, new — not the same as the pre-existing `memberSearch` used by the Review Requests recipient picker, which is a separate, unrelated piece of UI state) that filters the already-loaded `allStudents` array client-side by name, email, or phone (case-insensitive substring match), with a "No members match ..." empty state when nothing matches. No new API route or migration — pure client-side filter over data already being fetched. Shipped on `main`, `byla`, and `demo` in the same session. **Not yet ported to Manea or `template`.**

## Reports > Class Breakdown tab (4 Dec)

Virginie asked for "revenue of each class" — e.g. 12 people at last night's class, each showing what they paid (casual $26, or a pass-prorated amount depending on 5-pack vs 10-pack) with a per-class total. Built as a brand-new **Class Breakdown** tab on Reports, not inside Revenue — went through two rounds of correction before landing here, worth remembering both:

- **First attempt nested the breakdown directly under each Revenue by Class row** (click a row, see the attendees underneath). Virginie rejected this: the existing Revenue by Class row/number must never change or sit next to a second number, even a clearly-labeled one — "the fact that it's in the same place as the report, that's not a good thing... it shouldn't count in the real revenue figures." Moved to its own separate tab instead.
- **The dollar figure itself needs real pricing, not guessed numbers.** A pass-funded visit has no real per-class charge to point to (the member paid once, upfront, for the whole pack) — the only honest thing to show is an attribution: the pass's own `amount_paid_cents` (falling back to its `pass_types.price_cents` catalog price, same fallback the Member Profile page's lifetime-value stat uses) divided evenly across the pass's `classes_total`. The very first mock-up used invented round numbers ($20/$18 per class) instead of querying each client's actual `pass_types` table, and Virginie caught it immediately ("les chiffres sont pas bons"). **Always pull real pass prices before building this anywhere** — THE A.M: Casual $24, Double Pass $38, Intro Pass $39/3=$13, 5-Class Pass $100/5=$20, 10-Class Pass $200/10=$20. BYLA: Casual $26, 5-Class Pack $120/5=$24, 10-Class Pack $220/10=$22 (no Double Pass product). Manea: Casual $25, Trial $10, 2-Class Pack $45/2=$22.50, 4-Class Pack $80/4=$20 (no Double Pass either). A $0 comp/birthday pass correctly attributes $0 and is labeled "Comp" rather than its full catalog name.
- Each class row expands (same chevron/`MonthGroup` pattern as the rest of Reports) to a per-attendee list: name, a payment-method badge (Casual/Double Pass → gray, a specific pass name → the client's own accent-tinted pill, Comp → green), and the amount, with a plain **"Total"** at the bottom — deliberately not called "revenue" anywhere on this tab, so it's never confused with the real Revenue tab's numbers.
- Reuses the same `regs` query already run for the rest of Reports, just with one added join: `passes(amount_paid_cents, classes_total, pass_types(name, price_cents, classes_included))`. No new migration — reads data that already exists.
- The Reports tab bar on all three clients had **no `overflow-x-auto` wrapper at all** (unlike every other tab bar on these branches) — harmless with 3 short labels, but adding a 4th, longer one ("Class Breakdown") risked the exact wide-row mobile-overflow bug documented above. Fixed the wrapper on all three while adding the tab.
- Shipped on `main`, `byla`, and Manea in the same session (4 Dec), then `demo` 5 Dec (Sable Studio's real prices: Casual $32, Double Pass $58, Intro Pass $59 ÷ 3 = $19.67/class, 5-Class Pass $145 ÷ 5 = $29/class, 10-Class Pass $265 ÷ 10 = $26.50/class — built with the guest-credit fix below already baked in, not bolted on after). **Not yet ported to `template`** — when porting, pull `template`'s own real pass prices the same way, don't reuse any client's numbers above.
- **Bug found and fixed 5 Dec**: a pass-funded booking that brought a guest consumes extra `classes_remaining` credits beyond the pack's own free allowance (`pass_types.max_guests`) — the same formula the booking route uses to decide how much to deduct — but the attributed amount here never scaled with that, so a pass-holder's guest silently didn't count toward the total. Fixed by multiplying the per-visit amount by `1 + Math.max(0, guest_count - maxGuests)`, the actual credits consumed; needed adding `max_guests` to the existing `pass_types` join. Casual and Double Pass rows were already correct (Stripe's `quantity` already charges per person). Fixed on `main`, `byla`, and Manea the same day; built correctly from the start when `demo` got Class Breakdown the next day.
- **Second bug found and fixed 5 Dec, after the first**: the summary line under each class title (e.g. "11 attendees") came from `c.attendees.length` — registration rows — not real headcount, so the same guest-booking case made a class read one short of who actually came (12 real attendees showing as "11 bookings"). Fixed by summing `1 + guestCount` per row instead, same formula as the `registered`/`attended` counts elsewhere on this tab, and relabeled from "bookings" to "attendees" to match. Fixed on `main`, `byla`, `demo`, and Manea the same day.
- **Third bug found and fixed 4 Dec/same session, after a BYLA screenshot comparison** (Dashboard roll "9/9 attended" vs. Class Breakdown showing only "6 bookings" for the same class): walk-ins were missing entirely. They live in a separate `walk_ins` table with no linked registration row — `loadData()` never queried it at all, so a class with walk-ins undercounted the Class Breakdown headcount/total *and* the Attendance tab's `registered`/`attended` columns, even though the Dashboard's own roll already counted walk-ins correctly (via the `class_registration_counts` view fixed earlier by `add-walkin-capacity-fix.sql`). Fixed by querying `walk_ins` alongside registrations and merging a synthetic `ClassAttendee` per walk-in (`student_id: "walkin-<id>"`, name suffixed `" (Walk-in)"`, `guestCount: 0` — walk-ins have no guest concept) into each class's `attendees` array, plus adding `classWalkIns.length` to both `registered` and `attended` so the Attendance tab stays consistent with the Dashboard. A walk-in has no stored amount of its own (unlike a registration), so it's attributed by its `payment_type`: `"pass"` → same pass-price-÷-classes_total formula as a pass-funded registration (no guest multiplier); `"complimentary"` → $0/"Comp"; anything else (a plain walk-in) → the class's own listed `price_cents`, since they paid cash on the spot at standard price. Fixed on `main` (PR, merged), `byla`, `demo`, and Manea the same session.

## Reopen a cancelled class (5 Dec)

Built for BYLA first (Majo cancelled a few classes after Christmas, then changed her mind and wanted them bookable again — the only way back before this was a direct database change), then ported to `demo` the same session. A cancelled class in the Dashboard's Past list gets a "Reopen" button, shown only while its date is still in the future, calling a new instructor-only `/api/instructor/reopen-class` route that flips `classes.is_cancelled` back to `false`.

This only reverses the cancellation flag. Cancelling a class (`/api/instructor/cancel-class`) already cancels every affected registration and refunds the pass credit used — that part genuinely can't be undone from here: a member who wants back in has to book again, since their credit has already been returned to them. The confirm dialog on Reopen says so explicitly. Not yet ported to THE A.M (`main`) or Manea — do when next touching either.

## Reports > Attendance deep link (5 Dec)

Majo's actual workflow on BYLA: scan Reports > Attendance for a class showing "12 booked, 0 attended" (the teacher forgot to tick the roll), then go fix it. Before this, that meant leaving Reports, finding that date on the Dashboard's Classes tab, and opening Attendance there — slow when correcting several classes across a month.

Each row on Reports > Attendance is now clickable, navigating to `/instructor?tab=attendance&classId=<id>`. The Dashboard reads `classId` off the URL once its own `classes` list has loaded, finds the matching class, and calls the same `loadStudents()` the Classes tab's own "Attendance" button already uses — landing directly on that class's roll instead of the "pick a class" placeholder. Guarded by a `useRef` so it only auto-opens once per page load (doesn't refire if `classes` reloads later, e.g. after marking attendance). Built for BYLA first, then ported to `main`, `demo`, and Manea the same session — purely a navigation shortcut, nothing client-specific in it.

## Member Profile page (30 Oct)

Clicking a member on the instructor Dashboard's Members tab now opens a dedicated page (`/instructor/members/[id]`) instead of a pop-up card — built after the user compared China's current-pass view ("she used one of her pass, the intro pass, doesn't make any sense") to a mock-up and asked for something richer. Replaces `MemberDetailModal.tsx` (deleted, no longer referenced anywhere once ported).

- **Activity Timeline tab** — a single merged, newest-first feed of everything that happened on the account: joined, every pass purchased/assigned (with source — Stripe/cash/card/comp — and price), every class booking with which pass/payment actually funded it, and merch orders. Rendered as a connected vertical rail with small colored dots per event (blue = neutral/pass, green = attended, red = no-show, gray = joined/cancelled/merch) rather than icon bubbles with dividers — the dot-and-rail motif reads as a timeline, icon-bubble rows just read as a list (this was a real round of feedback mid-build: the first version used icon bubbles and the user said it "doesn't look like the mock-up, it's less nice").
- **Stats row** — lifetime value (sum of `passes.amount_paid_cents`, falling back to `pass_types.price_cents` if null, plus paid `merch_orders` — user explicitly chose to include merch), classes attended, no-shows, active pass, last visit.
- **Passes & Purchases tab** — every pass ever held (not just active), each showing source/price/usage/expiry as its own card.
- **Notes tab** — new, private, instructor-only free-text note per member. New `member_notes` table (`student_id` PK, `note`, `updated_at`, `updated_by`) with its own RLS policy restricted to instructors — deliberately NOT a column on `profiles`, because every client's `profiles` SELECT policy is "viewable by authenticated users" with no row restriction, so a notes column there would be readable by the member themselves and every other signed-in member too.
- **Edit Details** — new capability, instructor can fix a member's name/phone/birthday (`/api/instructor/update-member`, server-side phone validation via `isValidPhone`). Nothing like this existed before.
- **Instructor-settable member photo** — new camera-icon affordance on the avatar (`/api/instructor/update-member-photo`), using each client's own `AvatarCropper` component/pattern (prop names and even whether crop-before-upload exists at all differ per client — checked per branch, not assumed). Built because across THE A.M's real data only 2 of 54 members had ever set their own avatar, so most member cards just showed an initial letter.
- **Extend Pass** — added later (`main` commit `5761b82`): an "Extend" button next to any pass that has an expiry shows a modal with +1 week / +1 month / +3 months quick-extend shortcuts plus an exact-date picker, calling `/api/instructor/extend-pass` (instructor-only, converts the picked `YYYY-MM-DD` to end-of-day Sydney time via `sydneyDateTimeToUTC` so the pass doesn't expire hours early). Lets an admin fix/extend a member's pass expiry themselves without needing a DB change run for them. Ported to BYLA 3 Dec (direct push, no PR), then to `demo` 5 Dec in the same pass as Class Breakdown and Reopen Class (direct push, no PR). Not yet ported to Manea — do when next touching it.
- **Bug found and fixed while building this**: `assign-pass`'s complimentary-source passes were recorded at the pass type's full price instead of $0 (the Amount field is hidden client-side for that source specifically, so nothing was being sent, and the API's fallback — `amountPaidCents ?? passType.price_cents` — silently used full price). Fixed to `source === "complimentary" ? 0 : (amountPaidCents ?? passType.price_cents)`. Existing bad rows backfilled on every client where this session had live DB access.
- Shipped on `main` (PR, with a follow-up visual-polish PR after the user compared the live preview to the original mock-up and asked for it to match more closely), then ported to BYLA and `demo` directly (no PR, matching their usual convention) and to Manea. See each client's own checklist entry below for what's still outstanding there (mainly: whether the `member_notes` migration has actually been run against that client's live Supabase project).

## Porting checklist — what's outstanding

State as of 29 Aug. Cross-reference the detailed sections above for how each piece actually works before porting it — this is just the "did we get it all" list for when BYLA and Manea get the full treatment.

### BYLA
- [x] `is_admin` tier — already existed here first, nothing to do.
- [x] Stuck-signup confirmation bug fix + "Resend confirmation email" on login — fixed 27 Aug.
- [x] Dashboard tab bar modernized to the pill style (own `#000000` accent) — 29 Aug.
- [x] Dashboard + Marketing pill-tab separator invisible against BYLA's `#e2d0fb` lavender body (`border-gray-100`, same bug as Manea/`demo`) — fixed to `border-[#000000]/20` on both tab bars, same day the Marketing page shipped.
- [x] Stale "Filming policy accepted" Members badge fixed to "Terms & Conditions accepted" — 29 Aug.
- [x] Marketing section (`/marketing` page + Navbar link) — built, with the pill-tab/`SectionHeader`/card-panel styling from the start. Review Requests and Message a Segment (new `/api/instructor/broadcast-email`, BYLA's own voice/sign-off) open to every instructor, same as the old ungated header button; Reviews carousel, Merch (still behind `MERCH_ENABLED`, currently off), Discounts, Birthdays (moved off Reports, fixing the same-day date-math bug along the way), and Reminders (see below) kept admin-only, preserving the access level they already had as Dashboard/Reports tabs rather than loosening it.
- [x] Merch/Discounts/Reviews-carousel moved off the Dashboard into Marketing — done, extracted into `MerchPanel.tsx`/`DiscountsPanel.tsx`/`ReviewsCarouselPanel.tsx` (new shared `src/components/Modal.tsx`; `instructor/page.tsx` keeps its own local `Modal` for its remaining forms). `DiscountsPanel` keeps BYLA's own "Applies to" pass-type filter (`applicable_pass_type`); `MerchPanel` keeps BYLA's plain image-URL field, not the photo-library upload — that's the separate item below.
- [x] Automatic first-timer review-request emails — built 3 Sep, see "Automatic reminders feature" above for why this uses a generic "class end + 1h" cron (`/api/reminders/review-request`, every 15 min) rather than a fixed daily time, since BYLA runs classes on multiple different days/times. Reuses the existing in-app `buildReviewEmailHtml` template as-is. Migration run against BYLA's real Supabase project.
- [x] Automatic booking reminders, win-back emails, and birthday emails — built and migration run (`supabase/add-booking-winback-birthday-reminders.sql`), reusing the same `reminder_settings` table/CRON_SECRET as review-request. Marketing > Reminders now shows all four toggles, matching THE A.M's layout. Booking reminders also push via the existing `push_subscriptions` infra.
- [ ] Instructor visibility toggle UI (on/off switch in the Instructors tab) — the underlying `show_on_instructors_page` column and the assign-instructor picker's filter on it already exist (BYLA is where that filter pattern came from), but there's no switch in the UI yet — SQL-only right now.
- [ ] Birthday card redesign in Marketing > Birthdays — the tab exists now (see above); a visual redesign of the cards themselves is still open.
- [ ] Merch image upload (photo library instead of URL) — not ported, see "Merch image upload" above.
- [ ] Classes page doesn't show the class title or an expandable description toggle yet, unlike THE A.M/`demo`/Manea — see "Classes page: show the class title, and description as an expandable toggle" above.
- [x] Member Profile page (`/instructor/members/[id]`) — ported 30 Oct, see "Member Profile page" above. BYLA already had `passes.source`/`amount_paid_cents` natively (unlike THE A.M, which was missing them until this session), so no schema-drift fix needed there. The `assign-pass` complimentary-$0 bug existed here too and was fixed. **Still outstanding — this session has no Supabase access to BYLA's project (different org):** (1) run `supabase/add-member-profile-page.sql` against BYLA's real project — the page works without it, only the Notes tab needs it; (2) backfill any complimentary passes with a nonzero `amount_paid_cents` to 0, the same way THE A.M's were.
- [x] Message a Segment: Push Notification + Send History, and the Resend rate-limit fix — ported 26 Nov, see "Message a Segment: Push Notification + Send History" and the rate-limit bug fix above. **Still outstanding — no Supabase access to BYLA's project:** run `supabase/add-broadcast-log.sql` against BYLA's real project — Send History errors until it's run (the Push Notification send itself still works, it just can't log).
- [x] Extend Pass capability on the Member Profile page — ported 3 Dec, see "Extend Pass" under "Member Profile page" above. No migration needed (reuses the existing `passes.expires_at` column), so this one works immediately once deployed — no outstanding DB step.
- [x] Members list search — ported 3 Dec, see "Members list search" above. No migration needed, works immediately once deployed.
- [x] Reports > Class Breakdown tab — ported 4 Dec, see "Reports > Class Breakdown tab" above. Uses BYLA's real pass prices (Casual $26, 5-Class Pack $24/class, 10-Class Pack $22/class, no Double Pass). No migration needed.
- [ ] **`supabase/add-walkin-capacity-fix.sql` still needs to be run against BYLA's real Supabase project** — found 4 Dec from a screenshot showing the Dashboard's class list card "7/30 booked" undercounting a class's 2 walk-ins (registrations alone = 7, real headcount = 9). Confirmed via live Supabase access that THE A.M's and Manea's real projects already have the fixed view; BYLA's is the one still missing it (no live Supabase access to BYLA's project this session — different org). Safe to run anytime, no data migration. **Demo has this same gap** — Virginie ran `pg_get_viewdef` on Demo's real project herself and confirmed it's still on the old registrations-only version too; see Demo's own checklist entry below.

### Manea
- [x] `is_admin` tier — migration run, Manea (the owner) is admin.
- [x] Stuck-signup confirmation bug fix + "Resend confirmation email" on login — fixed earlier this week.
- [x] Instructor visibility toggle UI + assign-instructor picker filter — built and working.
- [x] Security Advisor errors (`pass_types` RLS, `unread_dm_counts`) — fixed.
- [x] Stale "Filming policy accepted" Members badge fixed to "Terms & Conditions accepted" — 29 Aug.
- [x] Class booking flow unified with THE A.M/BYLA — 29 Aug. Manea's primary "Book" button used to only expand a payment-options panel (a redundant extra click to actually pay); now it charges directly like the other two. Also removed a Manea-only pass-holder "pay extra for a longer session" checkbox add-on that neither other app has (the underlying `/api/stripe/pass-addon-checkout` route and webhook handling were left in place, unused, rather than edited — safer than touching live payment-webhook code for a feature with no UI entry point left).
- [x] Marketing section (`/marketing` page + Navbar link) — built 29 Aug, with the pill-tab/`SectionHeader`/card-panel styling from the start. Six tabs (no Reminders tab yet — automatic-reminder infra doesn't exist here): Review Requests (new self-contained `ReviewRequestPanel.tsx`, reusing the existing `/api/instructor/send-review-emails` list/any/send-mode route — Manea's route shape differs from THE A.M's `review-candidates` + `send-review-emails` split, panel was adapted to match, not copy-pasted), Reviews carousel, Merch (now with photo-library image upload, see below), Discounts, Birthdays (moved off Reports — see the birthday-bug note below), Message a Segment (new `/api/instructor/broadcast-email`, matching THE A.M's template structure with Manea's own sign-off/voice already established in `src/lib/email-templates.ts`).
- [x] Merch/Discounts/Reviews-carousel moved off the Dashboard into Marketing — done 29 Aug, extracted into `MerchPanel.tsx`/`DiscountsPanel.tsx`/`ReviewsCarouselPanel.tsx` (new shared `src/components/Modal.tsx` for them to use; `instructor/page.tsx` keeps its own local `Modal` for its remaining forms). These three keep the admin-only gating they already had as Dashboard tabs — not loosened to all-instructors during the move, unlike THE A.M where they're open to everyone.
- [x] Dashboard tab bar modernized to the pill style (own `#6F0D0D` accent, `border-primary/20` separator) — done after the user compared it side-by-side against BYLA's and asked why it hadn't changed too.
- [x] Merch image upload (photo library instead of URL) — built 29 Aug alongside the Marketing section, same pattern as THE A.M/`demo` (`add-merch-image-upload.sql` needs running once against Manea's own Supabase project).
- [x] Bug found in transit: Reports' Birthdays tab compared a birthday against the current moment instead of midnight-normalized "today" — same same-day date-math bug documented above, would silently roll today's birthdays to next year. Fixed in the new Marketing > Birthdays tab (Reports' own copy was deleted, not fixed in place, since it moved).
- [x] `/marketing` pill tab bar's separator line was invisible against Manea's cream background (`border-gray-100` too close in lightness to `#FCF4E9`) — fixed to `border-primary/20`, see "Tab bar & panel styling" above.
- [x] Second instructor / guest teacher now actually shows up on the public Classes page — `instructor_id_2` already existed (Dashboard's Assign Instructor modal already had the second dropdown) but the public classes query only ever fetched the primary instructor's profile, so assigning a co-teacher had no visible effect for members. Added `guest_instructor_name` too (matching BYLA) for a teacher without a Manea account. See "Second instructor / guest teacher on a class" above.
- [x] Edit Class capability added, matching BYLA — 29 Aug, see "Edit Class (Dashboard)" above. THE A.M and `demo` got it too on 10 Sep, so all four clients now have it.
- [x] Automatic reminders — **this checklist previously said "none of the four exist here yet," which was wrong.** All four (`booking`/`winback`/`birthday`/`review-request` routes, the `reminder_settings` table, the Marketing > Reminders toggle UI) are fully built and already in Manea's own voice, signed "Manea." What's actually still outstanding: `supabase/add-reminders.sql` has never been run against Manea's real Supabase project — until it is, the Reminders tab just shows "Reminders aren't set up on this project yet." Also fixed the same win-back-repeats-every-21-days-forever bug here as on main/byla/demo/template (17 Sep) — needs `supabase/add-winback-escalation.sql` run right after `add-reminders.sql`, in that order. Once both are run, the four `cron.schedule` blocks at the bottom of `add-reminders.sql` still need editing with Manea's real app URL and her own `CRON_SECRET`.
- [x] Review-request email already uses a Google review link in code (`process.env.GOOGLE_REVIEW_URL`, same pattern as THE A.M) — just needs the real `GOOGLE_REVIEW_URL` value set in Manea's Netlify env vars once she's live.
- [ ] Birthday card redesign in Marketing > Birthdays — depends on the Marketing section existing first.
- Push notification infra already exists (`push_subscriptions`, `push-admin.ts`) — reminders' push half can use it directly once built, no new infra needed there.
- [x] Message a Segment: Push Notification + Send History, and the Resend rate-limit fix — ported 26 Nov, see "Message a Segment: Push Notification + Send History" and the rate-limit bug fix above. Migration run against Manea's real Supabase project, fully working.
- [ ] Members list search — not yet ported here (separate repo, not attached this session), see "Members list search" above. No migration needed, so this is a pure code port whenever Manea's repo is next touched.
- [x] Reports > Class Breakdown tab — ported 4 Dec (Manea's repo was attached this session). Uses Manea's real pass prices (Casual $25, Trial $10, 2-Class Pack $22.50/class, 4-Class Pack $20/class, no Double Pass). No migration needed.

### `template` (lower priority — not a live client)
- [ ] Marketing section still has the old 4-tab layout — Merch/Discounts/Reviews-carousel move not ported.
- [ ] Dashboard tab bar not yet modernized to the pill style.
- [ ] Reminders: booking + win-back only — birthday and review-request not built.
- [ ] `is_admin` tier not built.
- [ ] Push notification infra doesn't exist at all — reminders here will be email-only until it's added.
- [ ] `add-reminders.sql` is written but has never been run against a real Supabase project (no live deployment in active use).
- [ ] The stuck-signup confirmation bug is worth sweeping into `template` too, so future clients built from it don't inherit the same gap.
- [ ] Same stale "Filming policy accepted" Members badge likely present here too (not yet checked/fixed on `template`) — same fix as the other four branches once confirmed.
- [ ] Merch image upload (photo library instead of URL) — not ported, see "Merch image upload" above.
- [ ] Same-day classes likely not sorted by time either (not yet checked) — see "Same-day classes need a secondary sort by time" above.

### `demo` (sales/preview branch — not a live client either)
- [x] Dashboard tab bar modernized to the pill style (own `#221f1c` accent) — 29 Aug.
- [x] Stale "Filming policy accepted" Members badge fixed to "Terms & Conditions accepted" — 29 Aug.
- [x] Marketing section (`/marketing` page + Navbar link) — built, Merch/Discounts/Reviews-carousel moved off the Dashboard, Birthdays moved off Reports (fixing the same-day date-math bug along the way), plus a new Message a Segment broadcast tool (`/api/instructor/broadcast-email`, Sable Studio's own voice/branding). No `is_admin` column here, so none of the seven tabs are admin-gated (unlike THE A.M) — including Reminders, open to every instructor same as the rest.
- [x] Automatic reminders — all four built (Sable Studio's own voice/branding), with a Reminders tab and the `reminder_settings` toggles fully working, but the `cron.schedule` calls in the migration are deliberately left commented out since `demo` isn't a live client — a prospect can see the feature's settings without it actually sending real scheduled emails. Uncomment + fill in a real CRON_SECRET only if that's ever deliberately wanted here.
- [x] Dashboard + Marketing pill-tab separator invisible against `#f4efe6` cream body (`border-gray-100`, same bug as Manea's) — fixed to `border-[#221f1c]/20` on both tab bars, same day the Marketing page shipped.
- [x] Classes page shows the class title + an expandable "Class details ↓" description toggle, matching Manea — 10 Sep, see "Classes page: show the class title, and description as an expandable toggle" above.
- [x] Edit Class capability — 10 Sep, see "Edit Class (Dashboard)" above.
- Merch image upload (photo library instead of URL) already existed here (inline in `instructor/page.tsx`, not yet in its own panel before this) — carried straight into `MerchPanel.tsx` during the move, nothing new to port.
- [x] Member Profile page (`/instructor/members/[id]`) — ported 30 Oct, see "Member Profile page" above. `passes.source`/`amount_paid_cents` already existed via `add-pass-payment-tracking.sql`, so only the new `member_notes` table was needed. No `is_admin` here, so nothing on the new page is gated. No "Delete pass" button on `demo`'s version since `demo`'s instructor side never had a delete-pass route at all; photo upload uses `demo`'s own plain upload-without-crop pattern (no `AvatarCropper` component on this branch). **Still outstanding — this session has no Supabase access to `demo`'s real project:** run `supabase/add-member-profile-page.sql` against it (the page works without it, only the Notes tab needs it). Note: `demo`'s own `CLAUDE.md` is a short, separate file with no per-client tracker — this checklist only lives on `main`, so update it here when porting to `demo` in future, not there.
- [x] Message a Segment: Send History, and the Resend rate-limit fix — ported 26 Nov, see "Message a Segment: Push Notification + Send History" and the rate-limit bug fix above. `demo` has no push notification infra, so it only got the Send History half (email broadcasts only) — no Push Notification section here, matching the same push-infra gap noted elsewhere in this file. **Still outstanding — no Supabase access to `demo`'s real project:** run `supabase/add-broadcast-log.sql` against it (Send History errors until it's run, the actual email send still works without it).
- [x] Members list search — ported 3 Dec, see "Members list search" above. No migration needed, works immediately once deployed.
- [x] Extend Pass capability on the Member Profile page — ported 5 Dec, see "Extend Pass" under "Member Profile page" above. No migration needed, works immediately once deployed.
- [x] Reports > Class Breakdown tab — ported 5 Dec, see "Reports > Class Breakdown tab" above. Uses `demo`'s real pass prices (Casual $32, Double Pass $58, Intro Pass $19.67/class, 5-Class Pass $29/class, 10-Class Pass $26.50/class). No migration needed. No `is_admin` here, so this tab (like the rest of Reports) isn't gated.
- [x] Reopen Class capability — ported 5 Dec, see "Reopen a cancelled class" above. No migration needed.
- [ ] **`supabase/add-walkin-capacity-fix.sql` still needs to be run against `demo`'s real Supabase project** — Virginie confirmed by running `pg_get_viewdef('public.class_registration_counts', true)` on `demo`'s real project directly that it's still on the old registrations-only version (no walk-ins join at all), same gap as BYLA's. Safe to run anytime, no data migration.

### Shared, whichever client you're doing
- Give each client's cron jobs (all four reminder types) their own `CRON_SECRET`, set in that client's own Netlify env vars — never reuse THE A.M's.
- Make every migration idempotent (`drop policy if exists` right before every `create policy`) from the first draft — assume a partial run and a retry, not a clean one-shot.
- When porting the pill-tab bar to a new branch, swap in that client's own accent color for the active-pill fill (THE A.M `#2041d8`, BYLA/`demo` `#000000`/`#221f1c`) — don't copy THE A.M's blue across verbatim.

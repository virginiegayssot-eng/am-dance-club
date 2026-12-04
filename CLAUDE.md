# Conventions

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

Not every client has this column — it started on BYLA (multi-instructor: Majo is owner/admin, Lucha and Luji are regular instructors) and was later added to THE A.M ahead of hiring a second instructor. `role` stays `'instructor'` for everyone; `is_admin` only gates admin-exclusive UI (e.g. Reports > Settings, who can delete/reassign classes). Before writing code that reads `profile.is_admin` on a given client, check whether `supabase/add-admin-flag.sql` (or equivalent) actually exists and has been run there — it hasn't on Manea or `template`/`demo` yet.

## Member Profile page

Ported from THE A.M (`main`) 30 Oct. Clicking a member in the Members tab now opens a dedicated page (`/instructor/members/[id]`) instead of nothing — BYLA never had a detail pop-up for members before this. Shows a merged activity timeline (joined, every pass bought/assigned with how it was paid, every class booking with which pass/payment funded it, merch orders), lifetime value / classes attended / no-shows / active pass / last visit stats, a Passes & Purchases tab, private instructor-only Notes (new `member_notes` table, its own RLS policy — not a column on `profiles`, since that table's SELECT policy is readable by every signed-in member, not just instructors), an Edit Details action (name/phone/birthday), and lets an instructor set a member's photo directly (camera icon on the avatar, reuses the existing `AvatarCropper`/`/api/profile/avatar` pattern).

Also fixed along the way: `assign-pass` recorded a complimentary pass at full price instead of $0 (the amount field is hidden for that source in the form, but the API still fell back to full price) — same bug as THE A.M had, now fixed in the code here too.

**Still needs doing, can't be done from this session:**
- `supabase/add-member-profile-page.sql` (just the `member_notes` table — BYLA already has `passes.source`/`amount_paid_cents` natively, unlike THE A.M) hasn't been run against BYLA's real Supabase project yet. The page works fine without it except the Notes tab, which will error until it's run.
- Any existing complimentary passes with a nonzero `amount_paid_cents` haven't been backfilled (same fix THE A.M needed): `update passes set amount_paid_cents = 0 where source = 'complimentary' and amount_paid_cents is distinct from 0;`

Both need someone with access to BYLA's actual Supabase project (it's in the "VIA" org, not reachable from this session).

## Extend Pass (3 Dec)

Ported from THE A.M. On the Member Profile page, any pass with an expiry gets an "Extend" button that opens a modal with +1 week / +1 month / +3 months quick-extend shortcuts plus an exact-date picker, calling `/api/instructor/extend-pass` (instructor-only, converts the picked date to end-of-day Sydney time so the pass doesn't expire hours early). Lets Majo fix or extend a member's pass expiry herself, directly in the app, without needing a database change run for her. No migration needed — it only updates the existing `passes.expires_at` column.

## Members list search (3 Dec)

Ported from THE A.M. The Dashboard's Members tab used to render every member with no way to filter the list — fine with a handful, unusable once there are enough that scrolling to find one by eye becomes the actual complaint (Majo's case). A search box above the list now filters by name, email, or phone (case-insensitive), with a "No members match ..." message when nothing matches. Pure client-side filter over data already being fetched — no new API route or migration.

## Reports > Class Breakdown tab (4 Dec)

New tab on Reports, separate from Revenue: for any past class (or today's, once it's happened), expand it to see every attendee, how they paid, and the amount — a specific pass name, "Casual", or "Comp" for a free/complimentary spot. Built because Majo wanted to see a class's full revenue picture including pass-holders, which the Revenue tab's own numbers never have (a pass is paid for once, upfront, not per class it's used for).

- **Deliberately its own tab, not inside Revenue.** The Revenue tab's own "Revenue by Class" number is real charges only (casual/Stripe) and must never change or sit next to a second number — that was tried first and rejected for exactly that reason. Nothing on Class Breakdown feeds into or is labeled as revenue anywhere.
- **The dollar amount for a pass visit is an estimate, not a real charge**: the pass's own `amount_paid_cents` (or its `pass_types.price_cents` catalog price if the pass itself has none recorded) divided evenly across its `classes_total`. BYLA's real prices: Casual $26, 5-Class Pack $120 ÷ 5 = $24/class, 10-Class Pack $220 ÷ 10 = $22/class (no Double Pass product here). A $0 comp pass attributes $0 and shows as "Comp".
- **Bug fixed the same day it shipped**: the tab reused the Attendance tab's "classes strictly before today" filter, which hides a class dated today until midnight — on THE A.M this hid the entire month of December, since today was that month's first class. Class Breakdown now uses its own "up to and including today" filter so a class shows as soon as it's happened; Attendance's own filter is untouched.
- The Reports tab bar here had no `overflow-x-auto` wrapper at all (see "Wide flex rows on mobile" above) — harmless with 3 short tab labels, but risked overflowing on mobile once the longer "Class Breakdown" label was added. Fixed the wrapper while adding the tab.
- **Bug found and fixed same session, flagged by Virginie from a side-by-side Dashboard-vs-Class-Breakdown screenshot comparison** (Alexandria's Tuesday class: Dashboard's attendance-marking roll showed "9/9 attended" — 6 registrations including one +1 guest, plus 2 walk-ins — but Class Breakdown showed only "6 bookings"): walk-ins were entirely missing. They live in a separate `walk_ins` table with no registration row of their own, and `loadData()` never queried it — so any class with a walk-in undercounted both the Class Breakdown headcount/total and the Attendance tab's `registered`/`attended` columns, even though the Dashboard's own attendance-marking roll already counted walk-ins correctly (that figure is computed purely client-side from already-fetched rows, a different code path from the view below). Fixed by querying `walk_ins` and merging a synthetic attendee per walk-in into each class's `attendees` array (always counted as attended, no guest concept), plus adding `walkIns.length` to both `registered` and `attended` so Attendance stays consistent. A walk-in has no stored amount, so it's inferred from its `payment_type`: `"pass"` → same pass-price-÷-classes_total formula as a pass registration; `"complimentary"` → $0/"Comp"; anything else → the class's own listed `price_cents` (cash on the spot). Fixed on `main`, `byla`, `demo`, and Manea the same session.
- **Separate, still-outstanding gap found right after, on the same Alexandria class**: the Dashboard's *class list card* ("7/30 booked") undercounts walk-ins too, but that one isn't a code bug — it reads `registered_count` straight from the `class_registration_counts` Supabase view, and `supabase/add-walkin-capacity-fix.sql` (which already makes that view sum `registrations` *and* `walk_ins`) exists in the repo but has never been run against BYLA's real Supabase project (no live access to BYLA's project this session — different org). Same view also feeds the public `/classes` "spots left" figure and the online booking capacity check, so all three are affected until it's run. Safe to run anytime (a view replacement, no data migration). **Confirmed same day via live Supabase access**: THE A.M's and Manea's real projects already have the fixed version of this view (checked `pg_get_viewdef`) — BYLA's real project is the only one of the three still missing it.

## Reopen a cancelled class (5 Dec)

Majo cancelled a few classes after Christmas, then changed her mind and wanted them bookable again — the only way back before this was asking for a direct database change. A cancelled class in the Dashboard's Past list now gets a "Reopen" button, shown only while its date is still in the future, calling a new instructor-only `/api/instructor/reopen-class` route that flips `classes.is_cancelled` back to `false`.

This only reverses the cancellation flag. Cancelling a class (`/api/instructor/cancel-class`) already cancels every affected registration and refunds the pass credit used — that part genuinely can't be undone from here: a member who wants back in has to book again, since their credit has already been returned to them. The confirm dialog on Reopen says so explicitly, so it isn't mistaken for "put everyone back the way they were."

## Reports > Attendance rows open straight into marking attendance (5 Dec)

Majo's actual workflow: scan Reports > Attendance for a class showing "12 booked, 0 attended" (the teacher forgot to tick the roll), then go fix it. Before this, that meant leaving Reports, finding that date on the Dashboard's Classes tab, and opening Attendance there — slow when correcting several classes across a month.

Each row on Reports > Attendance is now clickable, navigating to `/instructor?tab=attendance&classId=<id>`. The Dashboard reads `classId` off the URL once its own `classes` list has loaded, finds the matching class, and calls the same `loadStudents()` the Classes tab's own "Attendance" button already uses — landing directly on that class's roll instead of the "pick a class" placeholder. Guarded by a `useRef` so it only auto-opens once per page load (doesn't refire if `classes` reloads later, e.g. after marking attendance).

Built for BYLA's reported workflow first, then ported to `main`, `demo`, and Manea the same session — nothing BYLA-specific in the mechanism.

## Automatic reminders feature

Built first on THE A.M (`main`): booking reminders (email + push, ~12h before a confirmed class, to registered students only) and win-back emails (members inactive 3+ weeks), both behind a Supabase `pg_cron` schedule hitting `/api/reminders/booking` and `/api/reminders/winback`, both gated by a `CRON_SECRET` header check, and a `reminder_settings` singleton row toggleable per-type from Reports > Settings (admin-only, so needs the `is_admin` column above first). Not yet on BYLA or Manea — planned next. When porting:

- Push notification infra doesn't exist on `template` or `demo` yet — only `main`, `byla`, and Manea have it (`push_subscriptions` table, `src/lib/push-admin.ts`, `/api/push/*`). Email (Resend) exists on every client already, so it's the one channel that always works; push is a bonus where the infra is present.
- Reuse the Sydney-time conversion helper (see "Timezone-sensitive date math" above) for the "is this class ~12 hours out" check — don't re-derive it inline like the cancel route once did.
- `sendPushToAll` broadcasts to everyone; reminders need a targeted send to specific student IDs only — add a `sendPushToStudents(studentIds, payload)` variant rather than reusing `sendPushToAll` with a workaround.
- The two Supabase extensions (`pg_cron`, `pg_net`) and the cron jobs themselves are enabled via plain SQL in a migration file — no special dashboard toggle, just the usual paste-and-run in the Supabase SQL editor, same as every other migration.
- Give each client's cron jobs their own `CRON_SECRET` (don't reuse THE A.M's) and set it in that client's Netlify env vars.

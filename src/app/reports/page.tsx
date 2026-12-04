"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { createClient } from "@/lib/supabase";
import { formatPrice } from "@/lib/stripe";
import { todayLocal } from "@/lib/date";
import Link from "next/link";
import { Cake, PartyPopper, Calendar, CreditCard, Banknote, Gift, ChevronRight } from "lucide-react";

// Defined at module scope (not inside ReportsPage) so its `open` state
// survives the parent's re-renders instead of being torn down every time —
// an inline component defined in the parent's body gets a fresh identity,
// and therefore fresh state, on every render.
function MonthGroup({ label, subtitle, defaultOpen, children }: { label: string; subtitle: string; defaultOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mb-3 last:mb-0">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between mb-2 px-1 py-1 appearance-none border-0 bg-transparent">
        <span className="inline-flex items-center gap-1.5 font-heading text-sm">
          <ChevronRight className={`w-3.5 h-3.5 text-gray-400 transition-transform ${open ? "rotate-90" : ""}`} strokeWidth={2} />
          <Calendar className="w-3.5 h-3.5 text-[#2041d8]" strokeWidth={1.75} />
          {label}
        </span>
        <span className="font-body text-xs text-gray-400">{subtitle}</span>
      </button>
      {open && <div className="card divide-y divide-gray-50 overflow-hidden">{children}</div>}
    </div>
  );
}

function methodBadgeClass(method: string) {
  if (method === "Comp") return "bg-green-100 text-green-700";
  if (method === "Casual" || method === "Double Pass") return "bg-gray-100 text-gray-700";
  return "bg-[#a3bdfe]/30 text-[#2041d8]";
}

type StudentReport = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  birth_date: string | null;
  classes_attended: number;
  classes_booked: number;
  total_spent: number;
  active_pass: string | null;
  pass_remaining: number;
  last_class: string | null;
};

type ClassAttendee = {
  student_id: string;
  name: string;
  method: string;
  amount: number;
  guestCount: number;
};

type ClassReport = {
  id: string;
  title: string;
  class_date: string;
  capacity: number;
  registered: number;
  attended: number;
  revenue: number;
  attendees: ClassAttendee[];
};

type RevenueRow = {
  month: string;
  casual: number;
  passes: number;
  total: number;
};

export default function ReportsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<"revenue" | "attendance" | "classBreakdown" | "students" | "birthdays">("revenue");
  const [students, setStudents] = useState<StudentReport[]>([]);
  const [classes, setClasses] = useState<ClassReport[]>([]);
  const [revenue, setRevenue] = useState<RevenueRow[]>([]);
  const [passesSold, setPassesSold] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"3m" | "6m" | "12m">("3m");
  const [openClassId, setOpenClassId] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!loading) buildRevenue();
  }, [period, passesSold, loading]);

  async function checkAuth() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/auth/login"); return; }
    const { data: prof } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    if (prof?.role !== "instructor") { router.push("/dashboard"); return; }
    await loadData();
  }

  async function loadData() {
    // Students
    const { data: profiles } = await supabase
      .from("profiles").select("*").eq("role", "student").order("full_name");

    // Registrations — also pulls each registration's pass (when
    // payment_type is "pass") so Revenue by Class can attribute a dollar
    // amount to pass-funded visits, not just casual/double/Stripe ones.
    const { data: regs } = await supabase
      .from("registrations")
      .select("*, classes(class_date, title), passes(amount_paid_cents, classes_total, pass_types(name, price_cents, classes_included, max_guests))")
      .eq("status", "confirmed");

    // Attendance
    const { data: att } = await supabase.from("attendance").select("*");

    // Passes
    const { data: passes } = await supabase
      .from("passes").select("*, pass_types(name, price_cents)");

    // All passes sold (for revenue report)
    const { data: allPasses } = await supabase
      .from("passes")
      .select("*, pass_types(name, price_cents), profiles(full_name, email)")
      .order("created_at", { ascending: false });
    setPassesSold(allPasses ?? []);

    // Walk-ins — a separate table from registrations entirely (someone who
    // showed up without booking ahead). Class Breakdown previously only
    // ever built its attendee list from registrations, so a class with
    // walk-ins silently undercounted both its headcount and its total.
    const { data: walkIns } = await supabase.from("walk_ins").select("*");

    // Classes
    const { data: classData } = await supabase
      .from("classes").select("*").order("class_date", { ascending: true });

    // Build student reports
    const studentRows: StudentReport[] = (profiles ?? []).map(p => {
      const myRegs = (regs ?? []).filter(r => r.student_id === p.id);
      const myAtt = (att ?? []).filter(a => a.student_id === p.id && a.attended);
      const myPasses = (passes ?? []).filter(ps => ps.student_id === p.id);
      const activePasses = myPasses.filter(ps =>
        ps.classes_remaining > 0 && (!ps.expires_at || new Date(ps.expires_at) > new Date())
      );
      const lastClass = myRegs
        .map(r => r.classes?.class_date)
        .filter(Boolean)
        .sort()
        .reverse()[0] ?? null;

      return {
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        phone: p.phone ?? null,
        birth_date: (p as any).birth_date ?? null,
        classes_attended: myAtt.length,
        classes_booked: myRegs.length,
        total_spent: myRegs.reduce((s, r) => s + (r.amount_paid_cents ?? 0), 0),
        active_pass: activePasses[0]?.pass_types?.name ?? null,
        pass_remaining: activePasses[0]?.classes_remaining ?? 0,
        last_class: lastClass,
      };
    });
    setStudents(studentRows);

    const profileById = new Map((profiles ?? []).map(p => [p.id, p]));

    // A pass-funded registration never has its own amount_paid_cents (the
    // member already paid when they bought the pack, not at booking time),
    // so there's no real per-visit charge to point to. We attribute an
    // estimated value instead: the pass's own amount_paid_cents (falling
    // back to its pass_type's catalog price, same fallback the Member
    // Profile page's lifetime-value stat already uses) divided evenly
    // across the pass's classes_total. A $0 complimentary pass correctly
    // attributes $0.
    function attributeRegistration(r: any): { method: string; amount: number } {
      if (r.payment_type === "casual") return { method: "Casual", amount: r.amount_paid_cents ?? 0 };
      if (r.payment_type === "double") return { method: "Double Pass", amount: r.amount_paid_cents ?? 0 };
      if (r.payment_type === "complimentary") return { method: "Comp", amount: 0 };
      if (r.payment_type === "pass") {
        const p = r.passes;
        if (!p) return { method: "Pass", amount: 0 };
        const totalPaid = p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0;
        const classesTotal = p.classes_total || p.pass_types?.classes_included || 1;
        // A comp-sourced or $0 (e.g. birthday) pass: label it "Comp" rather
        // than its full catalog name (the birthday pass_type's name is a
        // long emoji string, not a compact badge label) — same $0 either way.
        const label = totalPaid === 0 ? "Comp" : (p.pass_types?.name ?? "Pass");
        // A guest riding on the same pass consumes extra credits beyond the
        // pack's own free allowance (max_guests) — same formula the booking
        // route uses to decide how many classes_remaining to deduct. The
        // attributed amount needs to scale with that, or a booking with a
        // guest silently attributes the same single-visit value as one
        // with nobody else, undercounting the class's total.
        const maxGuests = p.pass_types?.max_guests ?? 0;
        const creditsUsed = 1 + Math.max(0, (r.guest_count ?? 0) - maxGuests);
        return { method: label, amount: Math.round((totalPaid / classesTotal) * creditsUsed) };
      }
      return { method: r.payment_type ?? "—", amount: r.amount_paid_cents ?? 0 };
    }

    const passById = new Map((allPasses ?? []).map(p => [p.id, p]));

    // A walk-in has no amount/price column of its own — unlike a
    // registration, nothing was stored at the moment they were added, so
    // the dollar value has to be inferred from how they paid: a pass-based
    // walk-in attributes like any other pass visit (no guest concept for
    // walk-ins, so no credits-used multiplier); complimentary is $0/"Comp";
    // anything else is a casual, paid-on-the-spot visit at the class's own
    // listed price.
    function attributeWalkIn(w: any, classPriceCents: number): { method: string; amount: number } {
      if (w.payment_type === "pass") {
        const p = passById.get(w.pass_id);
        if (!p) return { method: "Pass", amount: 0 };
        const totalPaid = p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0;
        const classesTotal = p.classes_total || p.pass_types?.classes_included || 1;
        const label = totalPaid === 0 ? "Comp" : (p.pass_types?.name ?? "Pass");
        return { method: label, amount: Math.round(totalPaid / classesTotal) };
      }
      if (w.payment_type === "complimentary") return { method: "Comp", amount: 0 };
      return { method: "Casual", amount: classPriceCents };
    }

    // Build class reports
    // Headcount includes +guest bookings (a confirmed registration can cover
    // 2 people), matching the same formula the instructor Dashboard already
    // uses for its own "X/Y attended" figure — this report previously just
    // counted registration rows, silently undercounting any class where a
    // member brought a guest.
    const classRows: ClassReport[] = (classData ?? []).map(c => {
      const classRegs = (regs ?? []).filter(r => r.class_id === c.id);
      const classAtt = (att ?? []).filter(a => a.class_id === c.id && a.attended);
      const classWalkIns = (walkIns ?? []).filter(w => w.class_id === c.id);
      const registered = classRegs.reduce((s, r) => s + 1 + (r.guest_count ?? 0), 0);
      const attended = classAtt.reduce((s, a) => {
        const reg = classRegs.find(r => r.student_id === a.student_id);
        return s + 1 + (reg?.guest_count ?? 0);
      }, 0);
      const attendees: ClassAttendee[] = classRegs.map(r => {
        const { method, amount } = attributeRegistration(r);
        const student = profileById.get(r.student_id);
        return {
          student_id: r.student_id,
          name: student?.full_name ?? student?.email ?? "—",
          method,
          amount,
          guestCount: r.guest_count ?? 0,
        };
      });
      // A walk-in has no registration row at all, so it's a completely
      // separate source feeding into the same attendee list — not a
      // guest-count adjustment on an existing one. They're always counted
      // as attended by definition (same as the Dashboard's own roll math).
      const walkInAttendees: ClassAttendee[] = classWalkIns.map(w => {
        const { method, amount } = attributeWalkIn(w, c.price_cents ?? 0);
        return {
          student_id: `walkin-${w.id}`,
          name: `${w.name} (Walk-in)`,
          method,
          amount,
          guestCount: 0,
        };
      });
      return {
        id: c.id,
        title: c.title,
        class_date: c.class_date,
        capacity: c.capacity,
        registered: registered + classWalkIns.length,
        attended: attended + classWalkIns.length,
        // Unchanged from before: only counts real charges recorded at
        // booking time (casual/double/Stripe), same as every other number
        // on this tab — pass-funded visits were never in this figure and
        // still aren't. `attendees` below is the new, separately-labeled
        // breakdown that does attribute an estimated value to those too.
        revenue: classRegs.reduce((s, r) => s + (r.amount_paid_cents ?? 0), 0),
        attendees: [...attendees, ...walkInAttendees],
      };
    });
    setClasses(classRows);

    setLoading(false);
  }

  function buildRevenue() {
    const months = parseInt(period);
    const rows: RevenueRow[] = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("en-AU", { month: "short", year: "numeric" });
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);

      const monthPasses = passesSold.filter(p => {
        const created = new Date(p.created_at);
        return created >= start && created <= end && p.source !== "complimentary";
      });
      const total = monthPasses.reduce((s, p) => s + (p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0), 0);

      rows.push({ month: label, casual: 0, passes: total, total });
    }

    setRevenue(rows);
  }

  // Start of the selected period's window (e.g. "3m" → start of the month
  // 2 months ago), shared by the bar chart and the Pass Sales / Revenue by
  // Class tables below so the whole Revenue tab stays in sync with one
  // period control instead of each section picking its own window.
  function periodStartDate() {
    const months = parseInt(period);
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  }

  function monthKey(dateStr: string) {
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function monthLabel(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-AU", { month: "long", year: "numeric" });
  }

  // Groups already-filtered rows into { key, label, items } buckets by
  // calendar month, newest month first.
  function groupByMonth<T>(items: T[], getDate: (item: T) => string) {
    const groups = new Map<string, { label: string; items: T[] }>();
    for (const item of items) {
      const dateStr = getDate(item);
      const key = monthKey(dateStr);
      if (!groups.has(key)) groups.set(key, { label: monthLabel(dateStr), items: [] });
      groups.get(key)!.items.push(item);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, g]) => ({ key, ...g }));
  }

  function downloadCSV(data: object[], filename: string) {
    if (!data.length) return;
    const keys = Object.keys(data[0]);
    const csv = [
      keys.join(","),
      ...data.map(row =>
        keys.map(k => {
          const val = (row as Record<string, unknown>)[k];
          return typeof val === "string" && val.includes(",") ? `"${val}"` : val ?? "";
        }).join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  const upcomingBirthdays = students
    .filter(s => s.birth_date)
    .map(s => {
      const bd = new Date(s.birth_date!);
      const now = new Date();
      const thisYear = new Date(now.getFullYear(), bd.getMonth(), bd.getDate());
      const next = thisYear < now
        ? new Date(now.getFullYear() + 1, bd.getMonth(), bd.getDate())
        : thisYear;
      const daysUntil = Math.ceil((next.getTime() - now.getTime()) / 86400000);
      return { ...s, daysUntil, nextBirthday: next };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 20);

  const totalRevenue = passesSold
    .filter(p => p.source !== "complimentary")
    .reduce((s, p) => s + (p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0), 0);
  const totalStudents = students.length;
  const activeStudents = students.filter(s => {
    if (!s.last_class) return false;
    const d = new Date(s.last_class);
    d.setDate(d.getDate() + 90);
    return d > new Date();
  }).length;
  // Only past classes have actually had attendance taken — an upcoming
  // class always has 0 attended regardless of how booked it is, so
  // including it here would just drag the average down for no reason.
  const pastClasses = classes.filter(c => c.class_date < todayLocal());
  const avgAttendance = pastClasses.length
    ? Math.round(pastClasses.reduce((s, c) => s + (c.registered > 0 ? c.attended / c.registered : 0), 0) / pastClasses.length * 100)
    : 0;

  // Pass Sales and Revenue by Class both follow the same 3/6/12-month
  // period picker as the chart above, grouped into month sections.
  const periodStart = periodStartDate();
  const passesInPeriod = passesSold.filter(p => new Date(p.created_at) >= periodStart);
  const passesByMonth = groupByMonth(passesInPeriod, p => p.created_at);
  // Only classes that have actually happened — an upcoming class hasn't
  // earned its revenue yet, so leading the list with future months (which
  // sort first since groups are newest-first) was confusing to read as a
  // revenue report.
  const classesInPeriod = classes.filter(c => new Date(c.class_date) >= periodStart && c.class_date < todayLocal());
  const classesByMonth = groupByMonth(classesInPeriod, c => c.class_date);
  // Unlike pastClasses above (strictly before today, used by Attendance —
  // there's nothing to mark yet for a class still hours away), Class
  // Breakdown should include today's class as soon as it's happened: with
  // date-only strings, "< today" hides a class dated today until midnight,
  // so a class that already ran this morning silently vanishes from this
  // tab (and from its whole month, if it's the first class of a new one)
  // until tomorrow. "<= today" shows it right away.
  const classBreakdownClasses = classes.filter(c => c.class_date <= todayLocal());
  const classBreakdownByMonth = groupByMonth(classBreakdownClasses, c => c.class_date);

  const tabs = [
    { key: "revenue", label: "Revenue" },
    { key: "attendance", label: "Attendance" },
    { key: "classBreakdown", label: "Class Breakdown" },
    { key: "students", label: "Members" },
    { key: "birthdays", label: "Birthdays" },
  ] as const;

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#fff8f3]">
      <div className="font-body text-gray-400">Loading reports…</div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-14 w-full">

        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
          <div>
            <p className="font-body text-xs uppercase tracking-[0.3em] text-[#2041d8] mb-2">Instructor</p>
            <h1 className="section-title">Reports</h1>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          {[
            { label: "Total revenue", value: formatPrice(totalRevenue), color: "bg-[#fff8f3]" },
            { label: "Total members", value: totalStudents, color: "bg-[#fff8f3]" },
            { label: "Active (90 days)", value: activeStudents, color: "bg-[#fff8f3]" },
            { label: "Avg attendance", value: `${avgAttendance}%`, color: "bg-[#fff8f3]" },
          ].map(stat => (
            <div key={stat.label} className={`card p-5 ${stat.color}`}>
              <p className="font-heading text-2xl">{stat.value}</p>
              <p className="font-body text-xs text-gray-500 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="overflow-x-auto mb-8 border-b border-gray-200">
          <div className="flex gap-1 w-max">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`font-body text-sm px-4 py-2.5 -mb-px border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.key
                    ? "border-[#2041d8] text-[#2041d8]"
                    : "border-transparent text-gray-500 hover:text-black"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* REVENUE TAB */}
        {activeTab === "revenue" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex gap-2">
                {(["3m","6m","12m"] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`font-body text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      period === p ? "bg-[#2041d8] text-white border-[#2041d8]" : "border-gray-200 text-gray-500 hover:border-[#2041d8]"
                    }`}
                  >
                    {p === "3m" ? "3 months" : p === "6m" ? "6 months" : "12 months"}
                  </button>
                ))}
              </div>
              <button
                onClick={() => downloadCSV(revenue, "revenue-report.csv")}
                className="btn-secondary py-2 px-4 text-xs"
              >
                Export CSV
              </button>
            </div>

            {/* Bar chart */}
            <div className="card p-6 mb-6">
              {revenue.every(r => r.total === 0) ? (
                <p className="font-body text-sm text-gray-400 text-center py-16">No revenue in this period yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-max" style={{ width: `max(100%, ${revenue.length * 64}px)` }}>
                    <div className="flex items-stretch gap-3 h-48 border-b border-gray-100">
                      {revenue.map(row => {
                        const max = Math.max(...revenue.map(r => r.total), 1);
                        const h = Math.max((row.total / max) * 100, row.total > 0 ? 4 : 0);
                        const isCurrent = row.month === revenue[revenue.length - 1].month;
                        return (
                          <div key={row.month} className="group flex-1 flex flex-col items-center justify-end gap-2 h-full">
                            <span className="font-heading text-xs text-gray-600 group-hover:text-[#2041d8] transition-colors whitespace-nowrap">
                              {formatPrice(row.total)}
                            </span>
                            <div
                              className={`w-full rounded-t-lg transition-all ${
                                isCurrent
                                  ? "bg-gradient-to-t from-[#2041d8] to-[#5c74e8]"
                                  : "bg-gradient-to-t from-[#2041d8]/70 to-[#a3bdfe]/70 group-hover:from-[#2041d8] group-hover:to-[#5c74e8]"
                              }`}
                              style={{ height: `${h}%`, minHeight: row.total > 0 ? "6px" : 0 }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex gap-3 mt-3">
                      {revenue.map(row => (
                        <span key={row.month} className="flex-1 text-center font-body text-xs text-gray-400 whitespace-nowrap">{row.month}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pass Sales */}
            <div className="flex items-center justify-between mb-4 mt-8">
              <h3 className="font-heading text-base">Pass Sales</h3>
              <button onClick={() => downloadCSV(
                passesInPeriod.map(p => ({
                  date: new Date(p.created_at).toLocaleDateString("en-AU"),
                  student: p.profiles?.full_name ?? p.profiles?.email ?? "—",
                  pass: p.pass_types?.name ?? p.pass_type_id,
                  source: p.source ?? "stripe",
                  amount_aud: ((p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0) / 100).toFixed(2),
                })),
                "pass-sales.csv"
              )} className="font-body text-xs text-[#2041d8] hover:underline">Export CSV</button>
            </div>
            {passesByMonth.length === 0 ? (
              <div className="card p-10 text-center mb-8">
                <p className="font-body text-sm text-gray-400">No passes sold in this period.</p>
              </div>
            ) : (
              <div className="mb-8">
                {passesByMonth.map((group, i) => {
                  const subtotal = group.items.reduce((s, p) => s + (p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0), 0);
                  return (
                    <MonthGroup
                      key={group.key}
                      label={group.label}
                      subtitle={`${group.items.length} ${group.items.length === 1 ? "pass" : "passes"} · ${formatPrice(subtotal)}`}
                      defaultOpen={i === 0}
                    >
                      {group.items.map(p => {
                        const amount = p.amount_paid_cents ?? p.pass_types?.price_cents ?? 0;
                        const source = p.source ?? "stripe";
                        const SourceIcon = source === "stripe" || source === "card_manual" ? CreditCard : source === "cash" ? Banknote : source === "complimentary" ? Gift : null;
                        const sourceLabel = source === "stripe" ? "Stripe" : source === "cash" ? "Cash" : source === "card_manual" ? "Card" : source === "complimentary" ? "Comp" : source;
                        return (
                          <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-gray-50/50 transition-colors">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-[#2041d8]/10 flex items-center justify-center shrink-0">
                                {SourceIcon ? <SourceIcon className="w-4 h-4 text-[#2041d8]" strokeWidth={1.75} /> : <CreditCard className="w-4 h-4 text-[#2041d8]" strokeWidth={1.75} />}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-sm font-body truncate">{p.profiles?.full_name ?? p.profiles?.email ?? "—"}</p>
                                <p className="text-xs text-gray-400 font-body truncate">
                                  {p.pass_types?.name ?? p.pass_type_id} · {new Date(p.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })} · {sourceLabel}
                                </p>
                              </div>
                            </div>
                            <p className="font-heading text-sm shrink-0">{formatPrice(amount)}</p>
                          </div>
                        );
                      })}
                    </MonthGroup>
                  );
                })}
              </div>
            )}

            {/* Revenue by class */}
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading text-base">Revenue by Class</h3>
              <button onClick={() => downloadCSV(
                classesInPeriod.map(c => ({ date: c.class_date, title: c.title, registered: c.registered, capacity: c.capacity, attended: c.attended, revenue_aud: (c.revenue / 100).toFixed(2) })),
                "class-revenue.csv"
              )} className="font-body text-xs text-[#2041d8] hover:underline">Export CSV</button>
            </div>
            {classesByMonth.length === 0 ? (
              <div className="card p-10 text-center">
                <p className="font-body text-sm text-gray-400">No classes in this period.</p>
              </div>
            ) : (
              classesByMonth.map((group, i) => {
                const subtotal = group.items.reduce((s, c) => s + c.revenue, 0);
                const sortedItems = group.items.slice().sort((a, b) => b.class_date.localeCompare(a.class_date));
                return (
                  <MonthGroup
                    key={group.key}
                    label={group.label}
                    subtitle={`${group.items.length} ${group.items.length === 1 ? "class" : "classes"} · ${formatPrice(subtotal)}`}
                    defaultOpen={i === 0}
                  >
                    {sortedItems.map(c => {
                      const pct = c.capacity > 0 ? Math.min(100, (c.registered / c.capacity) * 100) : 0;
                      return (
                        <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-gray-50/50 transition-colors">
                          <div className="min-w-0">
                            <p className="font-medium text-sm font-body truncate">{c.title}</p>
                            <p className="text-xs text-gray-400 font-body">
                              {new Date(c.class_date + "T00:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-gray-100 overflow-hidden shrink-0">
                                <div className="h-full bg-[#2041d8] rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-xs text-gray-400 font-body whitespace-nowrap">{c.registered}/{c.capacity} booked</span>
                            </div>
                          </div>
                          <p className="font-heading text-sm shrink-0">{formatPrice(c.revenue)}</p>
                        </div>
                      );
                    })}
                  </MonthGroup>
                );
              })
            )}
          </div>
        )}

        {/* ATTENDANCE TAB */}
        {activeTab === "attendance" && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => downloadCSV(
                pastClasses.slice().reverse().map(c => ({ date: c.class_date, title: c.title, registered: c.registered, attended: c.attended, rate: c.registered ? `${Math.round(c.attended/c.registered*100)}%` : "0%" })),
                "attendance-report.csv"
              )} className="btn-secondary py-2 px-4 text-xs">Export CSV</button>
            </div>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-sm font-body">
                <thead className="bg-[#fff8f3] border-b border-gray-100">
                  <tr>
                    <th className="text-left px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Date</th>
                    <th className="text-left px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Class</th>
                    <th className="text-center px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Registered</th>
                    <th className="text-center px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Attended</th>
                    <th className="text-center px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pastClasses.slice().reverse().map(c => {
                    const rate = c.registered > 0 ? Math.round((c.attended / c.registered) * 100) : 0;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => router.push(`/instructor?tab=attendance&classId=${c.id}`)}
                        className="hover:bg-gray-50/50 cursor-pointer"
                        title="Open this class's attendance in the Dashboard"
                      >
                        <td className="px-5 py-3 text-gray-500">
                          {new Date(c.class_date + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                        </td>
                        <td className="px-5 py-3 font-medium">{c.title}</td>
                        <td className="px-5 py-3 text-center">{c.registered}</td>
                        <td className="px-5 py-3 text-center">{c.attended}</td>
                        <td className="px-5 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-16 bg-gray-100 rounded-full h-1.5">
                              <div className="bg-[#2041d8] h-1.5 rounded-full" style={{ width: `${rate}%` }} />
                            </div>
                            <span className={`text-xs font-heading ${rate >= 80 ? "text-green-600" : rate >= 50 ? "text-yellow-600" : "text-red-500"}`}>
                              {rate}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        )}

        {/* CLASS BREAKDOWN TAB — who attended each class and how they paid.
            Deliberately separate from the Revenue tab: those numbers are
            real charges only (casual/double/Stripe) and must never move;
            this tab's per-person amount includes an estimate for
            pass-funded visits (the pack's price divided across its
            classes_total), which is a different, non-authoritative number
            that doesn't belong next to — or counted into — real revenue. */}
        {activeTab === "classBreakdown" && (
          <div>
            {classBreakdownByMonth.length === 0 ? (
              <div className="card p-10 text-center">
                <p className="font-body text-sm text-gray-400">No classes yet.</p>
              </div>
            ) : (
              classBreakdownByMonth.map((group, i) => {
                const sortedItems = group.items.slice().sort((a, b) => b.class_date.localeCompare(a.class_date));
                return (
                  <MonthGroup
                    key={group.key}
                    label={group.label}
                    subtitle={`${group.items.length} ${group.items.length === 1 ? "class" : "classes"}`}
                    defaultOpen={i === 0}
                  >
                    {sortedItems.map(c => {
                      const isOpen = openClassId === c.id;
                      const total = c.attendees.reduce((s, a) => s + a.amount, 0);
                      // A booking with a guest is one row in c.attendees but
                      // two people in the room — count heads, not rows, or
                      // a class a member brought a guest to always reads as
                      // one short of who actually showed up.
                      const headcount = c.attendees.reduce((s, a) => s + 1 + a.guestCount, 0);
                      return (
                        <div key={c.id}>
                          <button
                            onClick={() => setOpenClassId(isOpen ? null : c.id)}
                            className="w-full appearance-none border-0 bg-transparent px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-gray-50/50 transition-colors text-left"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-sm font-body truncate">{c.title}</p>
                              <p className="text-xs text-gray-400 font-body">
                                {new Date(c.class_date + "T00:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })} · {headcount} {headcount === 1 ? "attendee" : "attendees"}
                              </p>
                            </div>
                            <ChevronRight className={`w-3.5 h-3.5 text-gray-400 transition-transform shrink-0 ${isOpen ? "rotate-90" : ""}`} strokeWidth={2} />
                          </button>

                          {isOpen && (
                            <div className="bg-gray-50/70 px-5 pb-4 pt-1">
                              {c.attendees.length === 0 ? (
                                <p className="font-body text-xs text-gray-400 py-3">No bookings for this class.</p>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  {c.attendees.map((a, i) => (
                                    <div key={a.student_id + i} className="flex items-center justify-between gap-3 py-1.5">
                                      <p className="font-body text-xs truncate">
                                        {a.name}{a.guestCount > 0 ? ` +${a.guestCount} guest` : ""}
                                      </p>
                                      <div className="flex items-center gap-3 shrink-0">
                                        <span className={`font-body text-[11px] px-2.5 py-0.5 rounded-full whitespace-nowrap ${methodBadgeClass(a.method)}`}>{a.method}</span>
                                        <span className="font-body text-xs font-semibold w-16 text-right">{formatPrice(a.amount)}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-3 mt-2 pt-2 border-t border-gray-200">
                                <p className="font-body text-xs font-semibold">Total</p>
                                <p className="font-heading text-sm">{formatPrice(total)}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </MonthGroup>
                );
              })
            )}
          </div>
        )}

        {/* STUDENTS TAB */}
        {activeTab === "students" && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => downloadCSV(
                students.map(s => ({
                  name: s.full_name ?? "",
                  email: s.email,
                  phone: s.phone ?? "",
                  birth_date: s.birth_date ?? "",
                  classes_booked: s.classes_booked,
                  classes_attended: s.classes_attended,
                  total_spent_aud: (s.total_spent / 100).toFixed(2),
                  active_pass: s.active_pass ?? "",
                  pass_remaining: s.pass_remaining,
                  last_class: s.last_class ?? "",
                })),
                "students-report.csv"
              )} className="btn-secondary py-2 px-4 text-xs">Export CSV</button>
            </div>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-sm font-body">
                <thead className="bg-[#fff8f3] border-b border-gray-100">
                  <tr>
                    <th className="text-left px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Member</th>
                    <th className="text-left px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Contact</th>
                    <th className="text-center px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Classes</th>
                    <th className="text-left px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Pass</th>
                    <th className="text-right px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Spent</th>
                    <th className="text-center px-5 py-3 font-heading text-xs uppercase tracking-wider text-gray-500">Chat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {students.map(s => (
                    <tr key={s.id} className="hover:bg-gray-50/50">
                      <td className="px-5 py-3">
                        <p className="font-medium">{s.full_name ?? "—"}</p>
                        <p className="text-xs text-gray-400">{s.email}</p>
                      </td>
                      <td className="px-5 py-3 text-gray-500 text-xs">
                        {s.phone && <p>{s.phone}</p>}
                        {s.birth_date && (
                          <p className="inline-flex items-center gap-1"><Cake className="w-3.5 h-3.5 text-[#2041d8]" strokeWidth={1.75} /> {new Date(s.birth_date).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <p>{s.classes_attended}/{s.classes_booked}</p>
                        <p className="text-xs text-gray-400">att/booked</p>
                      </td>
                      <td className="px-5 py-3">
                        {s.active_pass ? (
                          <div>
                            <span className="badge-confirmed">{s.active_pass}</span>
                            <p className="text-xs text-gray-400 mt-0.5">{s.pass_remaining} left</p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">None</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-heading">{formatPrice(s.total_spent)}</td>
                      <td className="px-5 py-3 text-center">
                        <Link href={`/chat?dm=${s.id}`} className="font-body text-xs text-[#2041d8] hover:underline">
                          Message
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        )}

        {/* BIRTHDAYS TAB */}
        {activeTab === "birthdays" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <p className="font-body text-sm text-gray-500">
                {upcomingBirthdays.length} member{upcomingBirthdays.length !== 1 ? "s" : ""} with birthdays on record
              </p>
              <button onClick={() => downloadCSV(
                upcomingBirthdays.map(s => ({
                  name: s.full_name ?? "",
                  email: s.email,
                  phone: s.phone ?? "",
                  birth_date: s.birth_date ?? "",
                  days_until: s.daysUntil,
                })),
                "birthdays.csv"
              )} className="btn-secondary py-2 px-4 text-xs">Export CSV</button>
            </div>

            {upcomingBirthdays.length === 0 ? (
              <div className="card p-10 text-center">
                <Cake className="w-10 h-10 mx-auto mb-3 text-[#2041d8]" strokeWidth={1.5} />
                <p className="font-body text-gray-400">No birthdays on record yet. Encourage members to add their birth date in their profile.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {upcomingBirthdays.map(s => {
                  const isThisWeek = s.daysUntil <= 7;
                  const isToday = s.daysUntil === 0;
                  return (
                    <div key={s.id} className={`card p-5 ${isToday ? "ring-2 ring-[#2041d8] bg-[#a3bdfe]/10" : isThisWeek ? "bg-[#e4c3cc]/10" : ""}`}>
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-heading text-sm">{s.full_name ?? s.email}</p>
                          {s.phone && <p className="font-body text-xs text-gray-400 mt-0.5">{s.phone}</p>}
                        </div>
                        {isToday ? <PartyPopper className="w-6 h-6 text-[#2041d8]" strokeWidth={1.5} /> : isThisWeek ? <Cake className="w-6 h-6 text-[#2041d8]" strokeWidth={1.5} /> : <Calendar className="w-6 h-6 text-gray-300" strokeWidth={1.5} />}
                      </div>
                      <p className="font-body text-xs text-gray-500">
                        {new Date(s.birth_date!).toLocaleDateString("en-AU", { day: "numeric", month: "long" })}
                      </p>
                      <p className={`font-heading text-sm mt-1 ${isToday ? "text-[#2041d8]" : isThisWeek ? "text-[#e4c3cc]" : "text-gray-400"}`}>
                        {isToday ? "Today!" : `In ${s.daysUntil} day${s.daysUntil !== 1 ? "s" : ""}`}
                      </p>
                      <Link
                        href={`/chat?dm=${s.id}`}
                        className="mt-3 font-body text-xs text-[#2041d8] hover:underline block"
                      >
                        Send birthday message →
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

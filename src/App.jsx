import { useState, useEffect, useMemo, useCallback } from "react";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";

// ─── Constants ───────────────────────────────────────────────────────────────
const REFRESH_MS = 30 * 60 * 1000; // 30 minutes
const PAGE_SIZE = 12;
const SOURCE_COLORS = { "Staff Portal": "#0ea5e9", Website: "#10b981", Admin: "#f59e0b" };
const PIE_COLORS = ["#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

// ─── Formatters ──────────────────────────────────────────────────────────────
const fmt = (n) =>
  n >= 10000000
    ? `₹${(n / 10000000).toFixed(2)}Cr`
    : n >= 100000
    ? `₹${(n / 100000).toFixed(1)}L`
    : `₹${Math.round(n).toLocaleString("en-IN")}`;

const fmtShort = (n) =>
  n >= 10000000
    ? `${(n / 10000000).toFixed(1)}Cr`
    : n >= 100000
    ? `${(n / 100000).toFixed(1)}L`
    : Math.round(n).toLocaleString("en-IN");

const fmtDate = (s) => (s ? s.slice(0, 10) : "—");

const fmtTime = (s) => {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return s.slice(0, 16).replace("T", " "); }
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const S = {
  page: { fontFamily: "'DM Sans', sans-serif", background: "#0f172a", minHeight: "100vh", color: "#e2e8f0", padding: "24px 28px" },
  card: { background: "#1e293b", borderRadius: 14, border: "1px solid #334155" },
  label: { fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 4 },
  select: { background: "#0f172a", border: "1px solid #475569", borderRadius: 8, color: "#e2e8f0", padding: "8px 12px", fontSize: 13, cursor: "pointer", outline: "none" },
  input: { background: "#0f172a", border: "1px solid #475569", borderRadius: 8, color: "#e2e8f0", padding: "8px 12px", fontSize: 13, outline: "none" },
  btn: (active) => ({ background: active ? "#0ea5e9" : "#1e293b", border: `1px solid ${active ? "#0ea5e9" : "#334155"}`, borderRadius: 8, color: active ? "#fff" : "#94a3b8", padding: "7px 16px", fontSize: 12, cursor: "pointer", fontWeight: 500, transition: "all 0.15s" }),
  th: { padding: "11px 14px", textAlign: "left", color: "#475569", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em", cursor: "pointer", whiteSpace: "nowrap", userSelect: "none", background: "#0f172a" },
  td: { padding: "10px 14px", fontSize: 12, borderTop: "1px solid #1e3a5f" },
};

// ─── Skeleton loader ─────────────────────────────────────────────────────────
const Skeleton = ({ h = 20, w = "100%", r = 6 }) => (
  <div style={{ height: h, width: w, borderRadius: r, background: "linear-gradient(90deg,#1e293b 25%,#2d3f55 50%,#1e293b 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
);

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [countdown, setCountdown] = useState(REFRESH_MS / 1000);

  // Filters
  const [sourceFilter, setSourceFilter] = useState("All");
  const [itinFilter, setItinFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState("booking_creation_date");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/metabase");
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json.data || []);
      setFetchedAt(json.fetchedAt);
      setCountdown(REFRESH_MS / 1000);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Auto-refresh every 30 min
  useEffect(() => {
    const interval = setInterval(fetchData, REFRESH_MS);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Countdown ticker
  useEffect(() => {
    const tick = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(tick);
  }, [fetchedAt]);

  // ── Derived filter options ─────────────────────────────────────────────────
  const allSources = useMemo(() => ["All", ...Array.from(new Set(data.map((r) => r.booking_source).filter(Boolean))).sort()], [data]);
  const allItins = useMemo(() => ["All", ...Array.from(new Set(data.map((r) => r.itinerary_name).filter(Boolean))).sort()], [data]);
  const allMonths = useMemo(() => ["All", ...Array.from(new Set(data.map((r) => r.booking_creation_date?.slice(0, 7)).filter(Boolean))).sort()], [data]);

  // ── Filtered data ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let d = data;
    if (sourceFilter !== "All") d = d.filter((r) => r.booking_source === sourceFilter);
    if (itinFilter !== "All") d = d.filter((r) => r.itinerary_name === itinFilter);
    if (monthFilter !== "All") d = d.filter((r) => r.booking_creation_date?.startsWith(monthFilter));
    if (search) {
      const q = search.toLowerCase();
      d = d.filter((r) => r.booking_id?.toLowerCase().includes(q) || r.policy_number?.toLowerCase().includes(q));
    }
    return d;
  }, [data, sourceFilter, itinFilter, monthFilter, search]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const av = a[sortCol], bv = b[sortCol];
      if (typeof av === "number") return sortDir === "asc" ? av - bv : bv - av;
      return sortDir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [filtered, sortCol, sortDir]);

  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const totalPremium = filtered.reduce((s, r) => s + r.premium_amount, 0);
  const totalCabin = filtered.reduce((s, r) => s + r.total_refundable_cabin_fare, 0);
  const totalFare = filtered.reduce((s, r) => s + r.request_payload_total_fare, 0);
  const avgPremium = filtered.length ? totalPremium / filtered.length : 0;

  // ── Chart data ─────────────────────────────────────────────────────────────
  const monthlyData = useMemo(() => {
    const m = {};
    filtered.forEach((r) => {
      const k = r.booking_creation_date?.slice(0, 7); if (!k) return;
      if (!m[k]) m[k] = { month: k, premium: 0, count: 0 };
      m[k].premium += r.premium_amount; m[k].count++;
    });
    return Object.values(m).sort((a, b) => a.month.localeCompare(b.month));
  }, [filtered]);

  const sourceData = useMemo(() => {
    const m = {};
    filtered.forEach((r) => {
      const k = r.booking_source || "Unknown";
      if (!m[k]) m[k] = { name: k, premium: 0, count: 0 };
      m[k].premium += r.premium_amount; m[k].count++;
    });
    return Object.values(m);
  }, [filtered]);

  const itinData = useMemo(() => {
    const m = {};
    filtered.forEach((r) => {
      const k = r.itinerary_name || "Unknown";
      if (!m[k]) m[k] = { name: k.replace("Visit ", ""), premium: 0, count: 0 };
      m[k].premium += r.premium_amount; m[k].count++;
    });
    return Object.values(m).sort((a, b) => b.premium - a.premium).slice(0, 8);
  }, [filtered]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const handleSort = (col) => {
    if (sortCol === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortCol(col); setSortDir("desc"); }
    setPage(0);
  };
  const SortArrow = ({ col }) => <span style={{ opacity: 0.5 }}>{sortCol === col ? (sortDir === "asc" ? " ↑" : " ↓") : " ↕"}</span>;
  const resetFilters = () => { setSourceFilter("All"); setItinFilter("All"); setMonthFilter("All"); setSearch(""); setPage(0); };

  const fmtCountdown = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      <style>{`
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        @keyframes spin { to { transform: rotate(360deg) } }
        select:focus, input:focus { border-color: #0ea5e9 !important; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
      `}</style>

      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 6, height: 44, background: "linear-gradient(180deg,#38bdf8,#0284c7)", borderRadius: 99 }} />
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, color: "#f8fafc", letterSpacing: "-0.5px" }}>NEO Insurance Dashboard</h1>
            <p style={{ fontSize: 13, color: "#64748b", marginTop: 2 }}>Cordelia Cruises · Live · CREATE_INSTANT_BOOKING events</p>
          </div>
        </div>
        <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
          <button onClick={fetchData} disabled={loading}
            style={{ ...S.btn(false), display: "flex", alignItems: "center", gap: 6, opacity: loading ? 0.6 : 1 }}>
            <span style={{ display: "inline-block", animation: loading ? "spin 1s linear infinite" : "none" }}>↻</span>
            {loading ? "Refreshing…" : "Refresh Now"}
          </button>
          <div style={{ fontSize: 11, color: "#475569" }}>
            {fetchedAt && <>Last fetched: {fmtTime(fetchedAt)}<br /></>}
            {!loading && <span>Next refresh in <span style={{ color: "#38bdf8", fontFamily: "'DM Mono', monospace" }}>{fmtCountdown(countdown)}</span></span>}
          </div>
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div style={{ background: "#450a0a", border: "1px solid #ef4444", borderRadius: 10, padding: "14px 18px", marginBottom: 20, color: "#fca5a5", fontSize: 13 }}>
          ⚠ Failed to fetch data: {error} &nbsp;
          <button onClick={fetchData} style={{ color: "#f87171", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>Retry</button>
        </div>
      )}

      {/* ── Filters ── */}
      <div style={{ ...S.card, padding: "16px 20px", marginBottom: 22, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
        {[
          { label: "Source", value: sourceFilter, set: (v) => { setSourceFilter(v); setPage(0); }, opts: allSources, w: 160 },
          { label: "Month", value: monthFilter, set: (v) => { setMonthFilter(v); setPage(0); }, opts: allMonths, w: 140 },
        ].map(({ label, value, set, opts, w }) => (
          <div key={label} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <p style={S.label}>{label}</p>
            <select value={value} onChange={(e) => set(e.target.value)} style={{ ...S.select, width: w }}>
              {opts.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        ))}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 220 }}>
          <p style={S.label}>Itinerary</p>
          <select value={itinFilter} onChange={(e) => { setItinFilter(e.target.value); setPage(0); }} style={{ ...S.select, width: "100%" }}>
            {allItins.map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <p style={S.label}>Search</p>
          <input placeholder="Booking ID / Policy #" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            style={{ ...S.input, width: 200 }} />
        </div>
        <button onClick={resetFilters} style={S.btn(false)}>Reset</button>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: loading ? "#f59e0b" : "#10b981", animation: loading ? "none" : "pulse 2s infinite" }} />
          <span style={{ fontSize: 12, color: "#64748b" }}>{filtered.length.toLocaleString()} records</span>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 20 }}>
        {loading
          ? Array(4).fill(0).map((_, i) => (
              <div key={i} style={{ ...S.card, padding: "20px 22px" }}>
                <Skeleton h={11} w={100} r={4} /><br />
                <Skeleton h={28} w={140} r={6} /><br />
                <Skeleton h={11} w={80} r={4} />
              </div>
            ))
          : [
              { label: "Total Premium", value: fmt(totalPremium), sub: `${filtered.length} policies`, accent: "#38bdf8" },
              { label: "Total Cabin Fare", value: fmt(totalCabin), sub: "Refundable", accent: "#34d399" },
              { label: "Total Fare", value: fmt(totalFare), sub: "Request payload", accent: "#a78bfa" },
              { label: "Avg Premium / Booking", value: fmt(avgPremium), sub: "Per booking", accent: "#fb923c" },
            ].map((k) => (
              <div key={k.label} style={{ ...S.card, padding: "20px 22px", position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: k.accent, borderRadius: "14px 0 0 14px" }} />
                <p style={{ ...S.label, paddingLeft: 4 }}>{k.label}</p>
                <p style={{ fontSize: 24, fontWeight: 700, color: "#f8fafc", paddingLeft: 4, marginTop: 4 }}>{k.value}</p>
                <p style={{ fontSize: 12, color: "#475569", paddingLeft: 4, marginTop: 2 }}>{k.sub}</p>
              </div>
            ))}
      </div>

      {/* ── Charts Row ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        {/* Monthly Premium */}
        <div style={{ ...S.card, padding: "20px 20px 12px" }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: "#cbd5e1", marginBottom: 16 }}>Monthly Premium Collection</h3>
          {loading ? <Skeleton h={220} /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} barSize={36}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis tickFormatter={fmtShort} tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip formatter={(v) => fmt(v)} labelFormatter={(l) => `Month: ${l}`}
                  contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "#94a3b8" }} />
                <Bar dataKey="premium" fill="#0ea5e9" radius={[4, 4, 0, 0]} name="Premium" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Source Pie */}
        <div style={{ ...S.card, padding: "20px 20px 12px" }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: "#cbd5e1", marginBottom: 16 }}>Premium by Booking Source</h3>
          {loading ? <Skeleton h={220} /> : (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <ResponsiveContainer width="55%" height={220}>
                <PieChart>
                  <Pie data={sourceData} dataKey="premium" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={48} paddingAngle={3}>
                    {sourceData.map((e, i) => <Cell key={i} fill={SOURCE_COLORS[e.name] || PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ flex: 1 }}>
                {sourceData.map((s, i) => (
                  <div key={s.name} style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 12 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: SOURCE_COLORS[s.name] || PIE_COLORS[i % PIE_COLORS.length], marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>{s.name}</div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>{fmt(s.premium)}</div>
                      <div style={{ fontSize: 11, color: "#475569" }}>{s.count} bookings</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Itinerary Chart */}
      <div style={{ ...S.card, padding: "20px 20px 12px", marginBottom: 22 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "#cbd5e1", marginBottom: 16 }}>Top Itineraries by Premium</h3>
        {loading ? <Skeleton h={200} /> : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={itinData} layout="vertical" barSize={18}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3a5f" horizontal={false} />
              <XAxis type="number" tickFormatter={fmtShort} tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} width={240} />
              <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="premium" fill="#34d399" radius={[0, 4, 4, 0]} name="Premium" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Data Table ── */}
      <div style={{ ...S.card, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #334155", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: "#cbd5e1" }}>Booking Details</h3>
          <span style={{ fontSize: 12, color: "#64748b" }}>Showing {paged.length} of {sorted.length}</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr>
                {[
                  { key: "booking_id", label: "Booking ID" },
                  { key: "policy_number", label: "Policy #" },
                  { key: "booking_source", label: "Source" },
                  { key: "itinerary_name", label: "Itinerary" },
                  { key: "booking_creation_date", label: "Created" },
                  { key: "itinerary_start_time", label: "Sail Date" },
                  { key: "total_refundable_cabin_fare", label: "Cabin Fare" },
                  { key: "premium_amount", label: "Premium" },
                  { key: "request_payload_total_fare", label: "Total Fare" },
                ].map((col) => (
                  <th key={col.key} onClick={() => handleSort(col.key)} style={S.th}>
                    {col.label}<SortArrow col={col.key} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array(8).fill(0).map((_, i) => (
                    <tr key={i}>
                      {Array(9).fill(0).map((__, j) => (
                        <td key={j} style={S.td}><Skeleton h={14} r={4} /></td>
                      ))}
                    </tr>
                  ))
                : paged.map((r, i) => (
                    <tr key={r.booking_id + i} style={{ background: i % 2 === 0 ? "transparent" : "#162032" }}>
                      <td style={S.td}>
                        <span style={{ color: "#38bdf8", fontFamily: "'DM Mono', monospace", fontWeight: 500 }}>{r.booking_id}</span>
                      </td>
                      <td style={{ ...S.td, color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: 11 }}>
                        {r.policy_number?.replace("policy_", "") || "—"}
                      </td>
                      <td style={S.td}>
                        <span style={{
                          padding: "3px 9px", borderRadius: 99, fontSize: 11, fontWeight: 600,
                          background: r.booking_source === "Staff Portal" ? "#0c3a5f" : r.booking_source === "Website" ? "#064e3b" : "#451a03",
                          color: r.booking_source === "Staff Portal" ? "#38bdf8" : r.booking_source === "Website" ? "#34d399" : "#fb923c",
                        }}>{r.booking_source || "—"}</span>
                      </td>
                      <td style={{ ...S.td, color: "#94a3b8", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.itinerary_name || "—"}
                      </td>
                      <td style={{ ...S.td, color: "#64748b", whiteSpace: "nowrap" }}>{fmtDate(r.booking_creation_date)}</td>
                      <td style={{ ...S.td, color: "#64748b", whiteSpace: "nowrap" }}>{fmtDate(r.itinerary_start_time)}</td>
                      <td style={{ ...S.td, color: "#e2e8f0", textAlign: "right", fontWeight: 500 }}>{fmt(r.total_refundable_cabin_fare)}</td>
                      <td style={{ ...S.td, color: "#34d399", textAlign: "right", fontWeight: 600 }}>{fmt(r.premium_amount)}</td>
                      <td style={{ ...S.td, color: "#a78bfa", textAlign: "right", fontWeight: 500 }}>{fmt(r.request_payload_total_fare)}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div style={{ padding: "12px 20px", borderTop: "1px solid #334155", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} style={S.btn(false)}>← Prev</button>
            <div style={{ display: "flex", gap: 6 }}>
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                const p = totalPages <= 7 ? i : page <= 3 ? i : page >= totalPages - 4 ? totalPages - 7 + i : page - 3 + i;
                return (
                  <button key={p} onClick={() => setPage(p)} style={{ ...S.btn(p === page), minWidth: 32, padding: "6px 0", textAlign: "center" }}>
                    {p + 1}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} style={S.btn(false)}>Next →</button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ marginTop: 20, textAlign: "center", fontSize: 11, color: "#334155" }}>
        NEO Insurance · Cordelia Cruises · Auto-refreshes every 30 minutes
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Radar, Sparkles, Image as ImageIcon, Settings2, RefreshCw,
  CheckCircle2, XCircle, ChevronRight, Activity, Clock, Gauge,
  ShieldCheck, Zap, TrendingUp, TrendingDown, Minus, AlertTriangle,
  Download, Link2, ChevronDown, X, ArrowRight, RotateCcw, Layers,
  MousePointerClick, ExternalLink, FileText, Users, Link as LinkIcon,
  Save, Archive, FolderOpen, Trash2, Upload, Send, Instagram, Radio, CalendarClock
} from "lucide-react";

/* ============================================================
   PROJECT NEXT — MISSION CONTROL
   Sense (Signal Fusion Engine) → Create (Reactive Asset Generator)
   → visual draft, running against the FMCG Social Sensor API.
   Four working zones:
     1. Suggestion cards   — ranked signals from POST /api/social-sensor
     2. Action corner       — single, persistent place the user acts
     3. Creative direction  — output of POST /api/creative-generator
     4. Generated content   — gallery from POST /api/creative-generator/image
   ============================================================ */

/* ---------- HUL brand registry (exclusive list for Sense calls) ---------- */
const HUL_BRANDS = [
  { name: "Dove", category: "Skin Cleansing", vertical: "Personal Care" },
  { name: "Lifebuoy", category: "Health & Hygiene", vertical: "Personal Care" },
  { name: "Lux", category: "Skin Cleansing", vertical: "Personal Care" },
  { name: "Pears", category: "Skin Cleansing", vertical: "Personal Care" },
  { name: "Pond's", category: "Skin Care", vertical: "Personal Care" },
  { name: "Vaseline", category: "Skin Care", vertical: "Personal Care" },
  { name: "Simple", category: "Skin Care", vertical: "Personal Care" },
  { name: "Lakmé", category: "Colour Cosmetics", vertical: "Beauty" },
  { name: "Sunsilk", category: "Hair Care", vertical: "Personal Care" },
  { name: "TRESemmé", category: "Hair Care", vertical: "Personal Care" },
  { name: "Clinic Plus", category: "Hair Care", vertical: "Personal Care" },
  { name: "Clear", category: "Hair Care", vertical: "Personal Care" },
  { name: "Indulekha", category: "Hair Care", vertical: "Personal Care" },
  { name: "VWash", category: "Intimate Hygiene", vertical: "Personal Care" },
  { name: "Axe", category: "Deodorants", vertical: "Personal Care" },
  { name: "Rexona", category: "Deodorants", vertical: "Personal Care" },
  { name: "Surf Excel", category: "Fabric Wash", vertical: "Home Care" },
  { name: "Rin", category: "Fabric Wash", vertical: "Home Care" },
  { name: "Wheel", category: "Fabric Wash", vertical: "Home Care" },
  { name: "Comfort", category: "Fabric Conditioners", vertical: "Home Care" },
  { name: "Vim", category: "Dishwash", vertical: "Home Care" },
  { name: "Domex", category: "Home & Hygiene", vertical: "Home Care" },
  { name: "Cif", category: "Surface Care", vertical: "Home Care" },
  { name: "Lipton", category: "Tea", vertical: "Foods & Refreshment" },
  { name: "Brooke Bond", category: "Tea", vertical: "Foods & Refreshment" },
  { name: "Bru", category: "Coffee", vertical: "Foods & Refreshment" },
  { name: "Knorr", category: "Food Solutions", vertical: "Foods & Refreshment" },
  { name: "Kissan", category: "Ketchups & Spreads", vertical: "Foods & Refreshment" },
  { name: "Hellmann's", category: "Sauces & Dressings", vertical: "Foods & Refreshment" },
  { name: "Horlicks", category: "Health Food Drinks", vertical: "Foods & Refreshment" },
  { name: "Boost", category: "Health Food Drinks", vertical: "Foods & Refreshment" },
  { name: "Glucon-D", category: "Health Food Drinks", vertical: "Foods & Refreshment" },
  { name: "Pureit", category: "Water Purifiers", vertical: "Home Care" },
];

const MARKETS = ["India"];
const FORMATS = ["Instagram Post", "Instagram Reel", "Instagram Story", "YouTube Short", "Facebook Post"];
const OBJECTIVES = ["Brand awareness", "Consideration", "Engagement", "Trial / Conversion", "Purchase intent"];
const DEFAULT_API_BASE = "http://127.0.0.1:8000";

const STAGES = [
  { id: "sense", label: "Sense", icon: Radar, desc: "Signal Fusion Engine", live: true },
  { id: "strategize", label: "Strategize", icon: ShieldCheck, desc: "AI Copilot", live: true },
  { id: "create", label: "Create", icon: Sparkles, desc: "Reactive Asset Generator", live: true },
  { id: "localize", label: "Localize", icon: Link2, desc: "Instant Market Adaptation", live: true },
  { id: "activate", label: "Activate", icon: Zap, desc: "Publish to Instagram (Buffer)", live: true },
/*--- { id: "measure", label: "Measure", icon: Gauge, desc: "Closed-Loop Insight Feedback", live: false }, ---*/
];

/* ---------- helpers ---------- */
function normalizeTrends(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  // Known shapes first, cheapest check: a direct array under a common key.
  for (const key of ["opportunities", "trends", "signals", "results", "insights", "data"]) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  // Real shape seen from the live API: { insights: { opportunities: [...] } }.
  // Recurse a few levels looking for an array whose items actually look like
  // trend/opportunity objects (has a "trend" or "opportunity_score" key),
  // rather than just grabbing the largest array anywhere in the payload
  // (which previously matched the unrelated top-level "sources" array).
  function looksLikeTrendArray(arr) {
    return arr.length > 0 && arr.every((item) => item && typeof item === "object" && ("trend" in item || "opportunity_score" in item || "what_is_happening" in item));
  }
  function search(obj, depth) {
    if (depth > 4 || !obj || typeof obj !== "object") return null;
    for (const value of Object.values(obj)) {
      if (Array.isArray(value) && looksLikeTrendArray(value)) return value;
    }
    for (const value of Object.values(obj)) {
      if (value && typeof value === "object") {
        const found = search(value, depth + 1);
        if (found) return found;
      }
    }
    return null;
  }
  const deep = search(payload, 0);
  if (deep) return deep;

  // Last resort: largest array anywhere at the top level.
  const arrays = Object.values(payload).filter((v) => Array.isArray(v));
  if (arrays.length) return arrays.sort((a, b) => b.length - a.length)[0];
  return [];
}
function urgencyTone(u) {
  const v = (u || "").toLowerCase();
  if (v === "high" || v === "critical") return { tone: "hot", Icon: TrendingUp };
  if (v === "low") return { tone: "cool", Icon: TrendingDown };
  return { tone: "warm", Icon: Minus };
}
function fmtTime(d) { return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
function uid() { return Math.random().toString(36).slice(2, 9); }

/* ---------- campaign persistence (browser localStorage) ---------- */
const CAMPAIGNS_KEY = "project_next_campaigns_v1";
function loadCampaigns() {
  try {
    const raw = localStorage.getItem(CAMPAIGNS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function persistCampaigns(list) {
  try {
    localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function trendKey(t) { return t.__id; }
function stripInternal(t) { const { __id, ...rest } = t; return rest; }
// Sensor responses aren't guaranteed to use the exact field names from the spec example —
// try a few reasonable alternates before falling back.
function getField(t, keys, fallback = undefined) {
  for (const k of keys) {
    const v = t?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return fallback;
}
function trendTitle(t, idx) { return getField(t, ["trend", "title", "headline", "signal", "name", "trend_name"], `Signal ${idx + 1}`); }
function trendRank(t, idx) { return getField(t, ["rank", "opportunity_rank", "position"], idx + 1); }
function trendWhatIsHappening(t) { return getField(t, ["what_is_happening", "description", "summary", "details"], ""); }
function trendScore(t) { return getField(t, ["opportunity_score", "score", "relevance_score", "opportunity"], null); }
function trendUrgency(t) { return getField(t, ["urgency", "urgency_level"], ""); }
function trendConfidence(t) { return getField(t, ["confidence", "confidence_level"], ""); }
function trendTiming(t) { return getField(t, ["timing", "time_horizon"], ""); }
function trendBrandConnection(t) { return getField(t, ["brand_connection", "relevance_to_brand", "connection"], ""); }
function trendConsumerRelevance(t) { return getField(t, ["consumer_relevance", "relevance", "consumer_insight"], ""); }

// Creative-generator responses aren't guaranteed to be flat either — unwrap
// common nesting shapes (e.g. { creative: { creative_direction, visual_prompt } })
// before falling back to the top level.
function normalizeCreative(payload) {
  if (!payload || typeof payload !== "object") return payload;
  const hasDirect = "visual_prompt" in payload || "creative_direction" in payload;
  if (hasDirect) return payload;
  for (const key of ["creative", "draft", "output", "result", "data", "asset"]) {
    const nested = payload[key];
    if (nested && typeof nested === "object" && ("visual_prompt" in nested || "creative_direction" in nested)) {
      return { ...payload, ...nested };
    }
  }
  return payload;
}
function trendEvidence(t) { return getField(t, ["evidence", "supporting_evidence", "sources"], []); }
function brandHue(name) {
  if (!name) return 220;
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash) % 360;
}
function brandColor(name) {
  if (!name) return "#9AA6C0";
  return `hsl(${brandHue(name)}, 58%, 44%)`;
}
function brandGradient(name) {
  const h = brandHue(name);
  return `linear-gradient(135deg, hsl(${h},62%,54%), hsl(${h},70%,30%))`;
}
function brandInitials(name) {
  if (!name) return "?";
  const clean = name.replace(/['’]/g, "");
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}
// Converts a brand name to the filename slug used to look up its logo in /public/brand-logos.
// e.g. "Surf Excel" -> "surf-excel", "Pond's" -> "ponds", "TRESemmé" -> "tresemme"
function brandSlug(name) {
  if (!name) return "";
  return name
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // strip accents (é, etc.)
    .replace(/['’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
const LOGO_EXTENSIONS = ["svg", "png", "webp", "jpg", "jpeg"];

function BrandChip({ name, size = 28 }) {
  const [extIndex, setExtIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const slug = brandSlug(name);

  // Reset attempt state whenever the brand this chip represents changes.
  useEffect(() => { setExtIndex(0); setFailed(false); }, [slug]);

  if (name && slug && !failed) {
    const ext = LOGO_EXTENSIONS[extIndex];
    return (
      <img
        className="brand-chip brand-chip-img"
        style={{ width: size, height: size }}
        src={`/brand-logos/${slug}.${ext}`}
        alt={name}
        onError={() => {
          if (extIndex < LOGO_EXTENSIONS.length - 1) setExtIndex((i) => i + 1);
          else setFailed(true);
        }}
      />
    );
  }
  return (
    <span className="brand-chip" style={{ width: size, height: size, background: brandGradient(name), fontSize: Math.round(size * 0.4) }}>
      {brandInitials(name)}
    </span>
  );
}

/* ---------- reusable bits ---------- */
function Pill({ children, tone = "neutral" }) { return <span className={`pill pill-${tone}`}>{children}</span>; }

function ScoreRing({ value = 0 }) {
  const pct = Math.max(0, Math.min(10, value)) / 10;
  const deg = pct * 360;
  return (
    <div className="score-ring" style={{ background: `conic-gradient(var(--coral) ${deg}deg, #EDEAE2 0deg)` }}>
      <div className="score-ring-inner">{value?.toFixed ? value.toFixed(1) : value}</div>
    </div>
  );
}

function BrandPicker({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    function onDoc(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const grouped = HUL_BRANDS.reduce((acc, b) => { (acc[b.vertical] = acc[b.vertical] || []).push(b); return acc; }, {});
  return (
    <div className="brand-picker" ref={ref}>
      <button type="button" className="brand-trigger" disabled={disabled} onClick={() => setOpen((o) => !o)}>
        <BrandChip name={value?.name} size={30} />
        <span className="brand-trigger-text">
          {value ? value.name : "Select an HUL brand"}
          {value && <span className="brand-trigger-sub">{value.category}</span>}
        </span>
        <ChevronDown size={16} className={`chev ${open ? "chev-open" : ""}`} />
      </button>
      {open && (
        <div className="brand-menu" role="listbox">
          {Object.entries(grouped).map(([vertical, brands]) => (
            <div key={vertical} className="brand-group">
              <div className="brand-group-label">{vertical}</div>
              {brands.map((b) => (
                <button type="button" key={b.name}
                  className={`brand-option ${value?.name === b.name ? "brand-option-active" : ""}`}
                  onClick={() => { onChange(b); setOpen(false); }}>
                  <BrandChip name={b.name} size={24} />
                  <span className="brand-option-name">{b.name}</span>
                  <span className="brand-option-cat">{b.category}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================ APP ============================================================ */
export default function App() {
  const [apiBase, setApiBase] = useState(DEFAULT_API_BASE);
  const [apiBaseDraft, setApiBaseDraft] = useState(DEFAULT_API_BASE);
  const [showSettings, setShowSettings] = useState(false);
  const [showCampaigns, setShowCampaigns] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignNameDraft, setCampaignNameDraft] = useState("");
  const [campaignSaveMsg, setCampaignSaveMsg] = useState(null);
  const [health, setHealth] = useState("unknown");
  const [channel, setChannel] = useState(null); // { id, name, service } from /api/buffer/test-channel
  const [channelStatus, setChannelStatus] = useState("unknown"); // unknown | checking | ok | down

  const [brand, setBrand] = useState(HUL_BRANDS[13]);
  const [market, setMarket] = useState("India");
  const [format, setFormat] = useState("Instagram Post");
  const [objective, setObjective] = useState("Brand awareness");
  const [focusRank, setFocusRank] = useState(1);

  const [sensing, setSensing] = useState(false);
  const [senseError, setSenseError] = useState(null);
  const [trends, setTrends] = useState([]);
  const [senseSummary, setSenseSummary] = useState(null); // { summary, overall_assessment } from insights.*
  const [dismissed, setDismissed] = useState(() => new Set());
  const [lastSensedAt, setLastSensedAt] = useState(null);

  const [selectedTrend, setSelectedTrend] = useState(null); // gate 1
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [creative, setCreative] = useState(null);
  const [creativeApproved, setCreativeApproved] = useState(false); // gate 2

  const [imaging, setImaging] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [gallery, setGallery] = useState([]); // generated-content history
  const [lightbox, setLightbox] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  const [log, setLog] = useState([]);
  const [actionCornerOpen, setActionCornerOpen] = useState(true);
  const suggestionsRef = useRef(null);
  const creativeRef = useRef(null);
  const galleryRef = useRef(null);

  const pushLog = useCallback((message, tone = "info") => {
    setLog((l) => [{ id: uid(), time: new Date(), message, tone }, ...l].slice(0, 60));
  }, []);

  const checkHealth = useCallback(async () => {
    setHealth("checking");
    try {
      const res = await fetch(`${apiBase}/health`);
      setHealth(res.ok ? "ok" : "down");
      pushLog(res.ok ? "Health check passed." : `Health check returned ${res.status}.`, res.ok ? "success" : "error");
    } catch (e) {
      setHealth("down");
      pushLog(`Health check failed: ${e.message}`, "error");
    }
  }, [apiBase, pushLog]);
  const checkChannel = useCallback(async () => {
    setChannelStatus("checking");
    try {
      const res = await fetch(`${apiBase}/api/buffer/test-channel`);
      if (!res.ok) throw new Error(`returned ${res.status}`);
      const data = await res.json();
      const ch = data?.data?.channel || null;
      setChannel(ch);
      setChannelStatus(ch ? "ok" : "down");
      pushLog(ch ? `Buffer channel connected: @${ch.name} (${ch.service}).` : "Buffer channel check returned no channel.", ch ? "success" : "error");
    } catch (e) {
      setChannel(null);
      setChannelStatus("down");
      pushLog(`Buffer channel check failed: ${e.message}`, "error");
    }
  }, [apiBase, pushLog]);
  useEffect(() => { checkHealth(); checkChannel(); /* eslint-disable-next-line */ }, [apiBase]);
  useEffect(() => { setCampaigns(loadCampaigns()); }, []);

  const visibleTrends = useMemo(
    () => trends.filter((t) => !dismissed.has(trendKey(t))),
    [trends, dismissed]
  );

  async function runSense() {
    setSensing(true);
    setSenseError(null);
    setTrends([]);
    setSenseSummary(null);
    setDismissed(new Set());
    setSelectedTrend(null);
    setCreative(null);
    setCreativeApproved(false);
    pushLog(`Signal Fusion Engine triggered for ${brand.name} (${brand.category}).`, "info");
    try {
      const body = { brand: brand.name, category: brand.category, market, opportunity_rank: Number(focusRank) || 1, format, objective };
      const res = await fetch(`${apiBase}/api/social-sensor`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Sensor API returned ${res.status}`);
      const data = await res.json();
      const normalized = normalizeTrends(data)
        .slice()
        .sort((a, b) => (trendRank(a, 0) ?? 99) - (trendRank(b, 0) ?? 99))
        .map((t, i) => ({ ...t, __id: i }));
      setTrends(normalized);
      setSenseSummary({
        summary: getField(data, ["summary"], null) ?? getField(data.insights || {}, ["summary"], null),
        overall_assessment: getField(data, ["overall_assessment"], null) ?? getField(data.insights || {}, ["overall_assessment"], null),
      });
      setLastSensedAt(new Date());
      pushLog(`Signal Fusion Engine returned ${normalized.length} ranked signal${normalized.length === 1 ? "" : "s"}.`, "success");
    } catch (e) {
      setSenseError(e.message || "Sensing failed.");
      pushLog(`Sensing failed: ${e.message}`, "error");
    } finally { setSensing(false); }
  }

  function selectTrend(t) {
    setSelectedTrend(t);
    setCreative(null);
    setCreativeApproved(false);
    pushLog(`Gate 1 — signal selected: "${trendTitle(t, t.__id ?? 0)}".`, "gate");
    // Auto-advance: fire the Reactive Asset Generator call immediately on selection,
    // passing the trend directly since `selectedTrend` state hasn't re-rendered yet.
    runCreate(t);
  }
  function dismissTrend(t) {
    setDismissed((prev) => new Set(prev).add(trendKey(t)));
    pushLog(`Signal dismissed: "${trendTitle(t, t.__id)}".`, "reject");
  }

  async function runCreate(trendOverride) {
    const trendForCall = trendOverride || selectedTrend;
    if (!trendForCall) return;
    setCreating(true);
    setCreateError(null);
    pushLog("Reactive Asset Generator triggered on approved signal.", "info");
    try {
      const body = { ...stripInternal(trendForCall), brand: brand.name, category: brand.category, market, format, objective };
      const res = await fetch(`${apiBase}/api/creative-generator`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Creative Generator API returned ${res.status}`);
      const data = await res.json();
      const normalizedCreative = normalizeCreative(data);
      setCreative(normalizedCreative);
      if (!normalizedCreative?.visual_prompt) {
        pushLog("Creative direction received, but no visual_prompt field was found in the response — image rendering will fail until this is confirmed.", "error");
      }
      pushLog("Draft creative direction received — awaiting gate 2 approval.", "success");
      requestAnimationFrame(() => creativeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setCreateError(e.message || "Creative generation failed.");
      pushLog(`Creative generation failed: ${e.message}`, "error");
    } finally { setCreating(false); }
  }

  async function runImage() {
    if (!creative) return;
    if (!creative.visual_prompt) {
      setImageError("No visual_prompt available from the creative direction response — check the audit log / raw response shape.");
      pushLog("Image render blocked: creative.visual_prompt is missing.", "error");
      return;
    }
    setImaging(true);
    setImageError(null);
    pushLog("Rendering visual draft from approved creative direction.", "info");
    try {
      const body = { brand: brand.name, category: brand.category, visual_prompt: creative.visual_prompt };
      const res = await fetch(`${apiBase}/api/creative-generator/image`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Image API returned ${res.status}`);
      const data = await res.json();
      const rawUrl = data?.image?.image_url;
      const url = rawUrl ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : `${apiBase}${rawUrl}`) : null;
      const entry = {
        id: uid(),
        time: new Date(),
        brand: data.brand || brand.name,
        category: data.category || brand.category,
        format,
        trend: selectedTrend ? trendTitle(selectedTrend, selectedTrend.__id ?? 0) : null,
        prompt: creative.visual_prompt,
        imageSrc: url,
        filename: data?.image?.filename || null,
        cloudinaryPublicId: data?.image?.cloudinary_public_id || null,
        // Carried over so this exact draft can be published later without re-fetching the creative call.
        headline: creative.headline || null,
        body_copy: creative.body_copy || null,
        cta: creative.cta || null,
        hashtags: creative.hashtags || [],
        publishStatus: "idle", // idle | publishing | published | error
        publishResult: null,
        publishError: null,
        scheduleInput: "", // datetime-local string; empty = publish immediately
      };
      setGallery((g) => [entry, ...g]);
      pushLog("Visual draft rendered and added to generated content.", "success");
      requestAnimationFrame(() => galleryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setImageError(e.message || "Image rendering failed.");
      pushLog(`Image rendering failed: ${e.message}`, "error");
    } finally { setImaging(false); }
  }

  /* ---------- Activate: publish an approved visual draft to Instagram via Buffer ---------- */
  function updateGalleryEntry(id, patch) {
    setGallery((g) => g.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));
  }

  async function publishPost(entry) {
    if (!entry.imageSrc) return;
    let scheduledIso = null;
    if (entry.scheduleInput) {
      const d = new Date(entry.scheduleInput);
      if (isNaN(d.getTime())) {
        updateGalleryEntry(entry.id, { publishStatus: "error", publishError: "Invalid scheduled time." });
        pushLog("Publish blocked: scheduled time is invalid.", "error");
        return;
      }
      if (d.getTime() <= Date.now()) {
        updateGalleryEntry(entry.id, { publishStatus: "error", publishError: "Scheduled time must be in the future." });
        pushLog("Publish blocked: scheduled time is in the past.", "error");
        return;
      }
      scheduledIso = d.toISOString();
    }
    updateGalleryEntry(entry.id, { publishStatus: "publishing", publishError: null });
    pushLog(
      scheduledIso
        ? `Scheduling "${entry.headline || entry.brand}" for ${new Date(scheduledIso).toLocaleString()}.`
        : `Publishing "${entry.headline || entry.brand}" to Instagram now via Buffer.`,
      "info"
    );
    try {
      const body = {
        brand: entry.brand,
        category: entry.category,
        format: entry.format || format,
        creative: {
          headline: entry.headline,
          body_copy: entry.body_copy,
          cta: entry.cta,
          hashtags: entry.hashtags || [],
        },
        image: { image_url: entry.imageSrc },
        ...(scheduledIso ? { scheduled_at: scheduledIso } : {}),
      };
      const res = await fetch(`${apiBase}/api/social/publish`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Publish API returned ${res.status}`);
      const data = await res.json();
      const post = data?.buffer_response?.post || null;
      updateGalleryEntry(entry.id, {
        publishStatus: "published",
        publishResult: {
          platform: data.platform || "instagram",
          caption: data.caption || null,
          postId: post?.id || null,
          dueAt: post?.dueAt || null,
          status: post?.status || data.status || "sent",
          scheduled: !!scheduledIso,
        },
      });
      pushLog(
        scheduledIso
          ? `Scheduled on ${data.platform || "Instagram"} — Buffer post ${post?.status || "queued"} for ${new Date(post?.dueAt || scheduledIso).toLocaleString()}.`
          : `Published to ${data.platform || "Instagram"} — Buffer post ${post?.status || "queued"}.`,
        "success"
      );
    } catch (e) {
      updateGalleryEntry(entry.id, { publishStatus: "error", publishError: e.message || "Publish failed." });
      pushLog(`Publish failed: ${e.message}`, "error");
    }
  }

  function approveCreative() { setCreativeApproved(true); pushLog("Gate 2 — creative direction approved.", "gate"); }
  function rejectCreative() { setCreative(null); setCreativeApproved(false); pushLog("Gate 2 — creative direction rejected. Returning to signal.", "reject"); }
  function startOver() {
    setSelectedTrend(null); setCreative(null); setCreativeApproved(false);
    pushLog("Reset to signal selection for a fresh creative cycle.", "info");
    requestAnimationFrame(() => suggestionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function clearAll() {
    const ok = window.confirm("Clear all signals, the creative draft, and every generated image from this session? Saved campaigns in the Archive are not affected.");
    if (!ok) return;
    setTrends([]);
    setDismissed(new Set());
    setSenseSummary(null);
    setLastSensedAt(null);
    setSenseError(null);
    setSelectedTrend(null);
    setCreative(null);
    setCreativeApproved(false);
    setCreateError(null);
    setGallery([]);
    setLightbox(null);
    setImageError(null);
    setCampaignNameDraft("");
    setLog([{ id: uid(), time: new Date(), message: "Session cleared — starting new.", tone: "info" }]);
    setShowCampaigns(false);
    setShowSettings(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- campaign save / load / delete / export ---------- */
  function currentSnapshot(name) {
    return {
      id: uid(),
      name: name || `${brand.name} — ${new Date().toLocaleDateString()}`,
      savedAt: new Date().toISOString(),
      brand, market, format, objective, focusRank,
      trends, dismissedIds: Array.from(dismissed),
      selectedTrend, creative, creativeApproved,
      gallery: gallery.map((g) => ({ ...g, time: g.time.toISOString() })),
    };
  }

  function saveCampaign() {
    const name = campaignNameDraft.trim() || `${brand.name} — ${new Date().toLocaleString()}`;
    const snapshot = currentSnapshot(name);
    const next = [snapshot, ...campaigns];
    setCampaigns(next);
    const ok = persistCampaigns(next);
    setCampaignNameDraft("");
    if (ok) {
      setCampaignSaveMsg(`Saved "${name}".`);
      pushLog(`Campaign saved: "${name}".`, "success");
    } else {
      setCampaignSaveMsg("Save failed — browser storage may be full or unavailable.");
      pushLog("Campaign save failed.", "error");
    }
    setTimeout(() => setCampaignSaveMsg(null), 3500);
  }

  function loadCampaign(snapshot) {
    setBrand(snapshot.brand);
    setMarket(snapshot.market);
    setFormat(snapshot.format);
    setObjective(snapshot.objective);
    setFocusRank(snapshot.focusRank);
    setTrends(snapshot.trends || []);
    setDismissed(new Set(snapshot.dismissedIds || []));
    setSelectedTrend(snapshot.selectedTrend || null);
    setCreative(snapshot.creative || null);
    setCreativeApproved(!!snapshot.creativeApproved);
    setGallery((snapshot.gallery || []).map((g) => ({ ...g, time: new Date(g.time) })));
    setShowCampaigns(false);
    pushLog(`Campaign loaded: "${snapshot.name}".`, "info");
    requestAnimationFrame(() => suggestionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function deleteCampaign(id) {
    const next = campaigns.filter((c) => c.id !== id);
    setCampaigns(next);
    persistCampaigns(next);
    pushLog("Campaign deleted.", "reject");
  }

  function exportCampaign(snapshot) {
    const safeName = snapshot.name.replace(/[^a-z0-9]+/gi, "_").toLowerCase();
    downloadJson(`${safeName || "campaign"}.json`, snapshot);
  }

  /* ---------- action corner: single source of truth for "what does the user do next" ---------- */
  const action = useMemo(() => {
    if (sensing) return { key: "sensing", title: "Sensing in progress", body: `Pulling ranked signals for ${brand.name}…`, spinner: true };
    if (!trends.length) return { key: "idle", title: "Ready to sense", body: `Run signal fusion for ${brand.name} to surface ranked suggestion cards.`, cta: { label: "Run signal fusion", onClick: runSense, icon: Radar } };
    if (!selectedTrend) return {
      key: "pick", title: "Pick a signal", body: `${visibleTrends.length} suggestion card${visibleTrends.length === 1 ? "" : "s"} waiting — selecting one immediately drafts a creative direction for it.`,
      cta: { label: "Jump to suggestions", onClick: () => suggestionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), icon: MousePointerClick },
    };
    if (!creative) return {
      key: "create",
      title: creating ? "Drafting creative…" : "Signal approved",
      body: creating
        ? `Reactive Asset Generator is drafting a direction for "${trendTitle(selectedTrend, selectedTrend.__id ?? 0)}".`
        : `"${trendTitle(selectedTrend, selectedTrend.__id ?? 0)}" is locked in. Retry if drafting stalled.`,
      spinner: creating,
      cta: creating ? null : { label: "Retry creative draft", onClick: () => runCreate(selectedTrend), icon: Sparkles },
    };
    if (!creativeApproved) return {
      key: "review", title: "Review the creative", body: "Approve to move to image rendering, or reject to pick a different signal.",
      dual: [
        { label: "Approve", onClick: approveCreative, icon: CheckCircle2, tone: "approve" },
        { label: "Reject", onClick: rejectCreative, icon: XCircle, tone: "reject" },
      ],
    };
    return {
      key: "render", title: "Creative approved", body: "Render the visual draft, or start a fresh cycle from another signal.",
      dual: [
        { label: imaging ? "Rendering…" : "Render visual draft", onClick: runImage, icon: ImageIcon, tone: "approve", disabled: imaging, spinner: imaging },
        { label: "Start over", onClick: startOver, icon: RotateCcw, tone: "neutral" },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sensing, trends.length, selectedTrend, creative, creativeApproved, imaging, creating, visibleTrends.length, brand.name]);

  return (
    <div className="mc-root">
      <style>{CSS}</style>
      <div className="pulse-track" aria-hidden="true"><div className="pulse-line" /></div>

      <header className="mc-topbar">
        <div className="brand-mark">
          <span className="brand-mark-emblem-frame">
            <img
              className="brand-mark-emblem"
              src="https://res.cloudinary.com/ashw9xo7/image/upload/v1787251152/hindustan-unilever-hul-color-codes.svg"
              alt="Hindustan Unilever"
              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/hul-logo.png"; }}
            />
          </span>
          <div className="brand-mark-text">
            <span className="brand-mark-org">Hindustan Unilever</span>
            <span className="brand-mark-title">Project NEXT — Mission Control</span>
          </div>
        </div>
        <div className="topbar-right">
          <button className={`health-pill health-${health}`} onClick={checkHealth} title="Re-check API health">
            <span className="health-dot" />
            {health === "checking" ? "Checking…" : health === "ok" ? "API online" : health === "down" ? "API unreachable" : "Unknown"}
          </button>
          <button className={`health-pill health-${channelStatus}`} onClick={checkChannel} title="Re-check connected Instagram channel">
            <Instagram size={12} />
            {channelStatus === "checking" ? "Checking…" : channelStatus === "ok" ? `@${channel?.name}` : channelStatus === "down" ? "No channel" : "Unknown"}
          </button>
          <button className="icon-btn" onClick={() => { setShowCampaigns((s) => !s); setShowSettings(false); }} title="Saved campaigns">
            <Archive size={17} />
            {campaigns.length > 0 && <span className="icon-btn-badge">{campaigns.length}</span>}
          </button>
          <button className="icon-btn icon-btn-danger" onClick={clearAll} title="Clear all & start new"><Trash2 size={17} /></button>
          <button className="icon-btn" onClick={() => { setShowSettings((s) => !s); setShowCampaigns(false); }} title="API settings"><Settings2 size={17} /></button>
        </div>
      </header>

      {showSettings && (
        <div className="settings-drawer">
          <div className="settings-row">
            <label>API base URL</label>
            <input value={apiBaseDraft} onChange={(e) => setApiBaseDraft(e.target.value)} placeholder="http://127.0.0.1:8000" />
            <button className="btn-primary" onClick={() => { setApiBase(apiBaseDraft.replace(/\/$/, "")); setShowSettings(false); }}>Save</button>
          </div>
          <p className="settings-hint">Points at the FMCG Social Sensor FastAPI service. Keep this on <code>http://127.0.0.1:8000</code> unless deployed elsewhere.</p>
        </div>
      )}

      {showCampaigns && (
        <div className="campaigns-drawer">
          <div className="campaigns-save-row">
            <input
              value={campaignNameDraft}
              onChange={(e) => setCampaignNameDraft(e.target.value)}
              placeholder={`Name this campaign (e.g. "${brand.name} — Quick-commerce push")`}
            />
            <button className="btn-primary" onClick={saveCampaign}><Save size={14} /> Save current session</button>
          </div>
          {campaignSaveMsg && <p className="campaigns-save-msg">{campaignSaveMsg}</p>}

          {campaigns.length === 0 ? (
            <p className="settings-hint">No saved campaigns yet. Build up a signal → creative → visual draft, then save the whole session here — it's stored locally in this browser.</p>
          ) : (
            <div className="campaigns-list">
              {campaigns.map((c) => (
                <div className="campaign-row" key={c.id}>
                  <div className="campaign-row-info">
                    <BrandChip name={c.brand?.name} size={22} />
                    <div className="campaign-row-text">
                      <span className="campaign-row-name">{c.name}</span>
                      <span className="campaign-row-meta">
                        {c.brand?.name} · {new Date(c.savedAt).toLocaleString()} · {c.gallery?.length || 0} draft{(c.gallery?.length || 0) === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                  <div className="campaign-row-actions">
                    <button className="campaign-btn" onClick={() => loadCampaign(c)} title="Load"><FolderOpen size={14} /></button>
                    <button className="campaign-btn" onClick={() => exportCampaign(c)} title="Export as JSON"><Download size={14} /></button>
                    <button className="campaign-btn campaign-btn-danger" onClick={() => deleteCampaign(c.id)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mc-body">
        <nav className="stage-rail">
          {STAGES.map((s, i) => (
            <div key={s.id} className={`stage-item ${s.live ? "stage-live" : "stage-dim"}`}>
              <div className="stage-icon-wrap"><s.icon size={16} /></div>
              <div className="stage-copy">
                <span className="stage-label">{i + 1}. {s.label}</span>
                <span className="stage-desc">{s.desc}</span>
              </div>
              {s.live ? <span className="stage-tag stage-tag-live">LIVE</span> : <span className="stage-tag">CONFIG</span>}
            </div>
          ))}
          <div className="stage-rail-note">Sense, Create and Activate are wired to the FMCG Social Sensor API. Strategize, Localize and Measure are shown per the Project NEXT architecture but are configuration-only here.</div>
        </nav>

        <main className="mc-main">
          {/* Sense config */}
          <section className="panel config-panel">
            <div className="panel-head"><Radar size={16} /><h2>Sense — Signal Fusion Engine</h2></div>
            <div className="config-grid">
              <div className="field">
                <label>HUL brand <span className="req">required</span></label>
                <BrandPicker value={brand} onChange={setBrand} disabled={sensing} />
              </div>
              <div className="field"><label>Category</label><input value={brand?.category || ""} disabled /></div>
              <div className="field">
                <label>Market</label>
                <select value={market} onChange={(e) => setMarket(e.target.value)} disabled={sensing}>{MARKETS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              </div>
              <div className="field">
                <label>Focus rank</label>
                <input type="number" min={1} max={5} value={focusRank} onChange={(e) => setFocusRank(e.target.value)} disabled={sensing} />
              </div>
              <div className="field">
                <label>Format</label>
                <select value={format} onChange={(e) => setFormat(e.target.value)} disabled={sensing}>{FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}</select>
              </div>
              <div className="field">
                <label>Objective</label>
                <select value={objective} onChange={(e) => setObjective(e.target.value)} disabled={sensing}>{OBJECTIVES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
              </div>
            </div>
            <div className="panel-actions">
              <button className="btn-primary btn-wide" onClick={runSense} disabled={sensing || !brand}>
                {sensing ? <RefreshCw size={15} className="spin" /> : <Radar size={15} />}
                {sensing ? "Sensing…" : "Run signal fusion"}
              </button>
              {lastSensedAt && <span className="micro-note">Last run {fmtTime(lastSensedAt)}</span>}
            </div>
            {senseError && <div className="error-banner"><AlertTriangle size={14} /> {senseError}</div>}
          </section>

          {/* ZONE 1 — Suggestion cards */}
          <section className="panel" ref={suggestionsRef}>
            <div className="panel-head">
              <Layers size={16} /><h2>Suggestion cards</h2>
              {visibleTrends.length > 0 && <Pill tone="neutral">{visibleTrends.length} live</Pill>}
            </div>
            <p className="panel-subtext">Ranked, corroborated signals returned by the Social Sensor call for {brand.name}. Pick one to advance it to gate 1.</p>

            {senseSummary && (senseSummary.summary || senseSummary.overall_assessment) && (
              <div className="sense-summary">
                {senseSummary.summary && <p><strong>Landscape summary.</strong> {senseSummary.summary}</p>}
                {senseSummary.overall_assessment && <p><strong>Overall assessment.</strong> {senseSummary.overall_assessment}</p>}
              </div>
            )}

            {sensing && <div className="skeleton-grid">{[0, 1, 2].map((i) => <div className="skeleton-card" key={i} />)}</div>}

            {!sensing && trends.length === 0 && !senseError && (
              <div className="empty-state"><Radar size={22} /><p>No suggestion cards yet. Run signal fusion above to populate this feed.</p></div>
            )}

            {!sensing && trends.length > 0 && visibleTrends.length === 0 && (
              <div className="empty-state"><X size={22} /><p>All suggestions dismissed. Re-run signal fusion for a fresh batch.</p></div>
            )}

            <div className="suggestion-grid">
              {visibleTrends.map((t, idx) => {
                const key = trendKey(t);
                const urgencyVal = trendUrgency(t);
                const { tone, Icon } = urgencyTone(urgencyVal);
                const scoreVal = trendScore(t);
                const confidenceVal = trendConfidence(t);
                const timingVal = trendTiming(t);
                const whatHappening = trendWhatIsHappening(t);
                const consumerRelevance = trendConsumerRelevance(t);
                const brandConnection = trendBrandConnection(t);
                const evidenceList = trendEvidence(t);
                const isSelected = selectedTrend && trendKey(selectedTrend) === key;
                return (
                  <div key={key} className={`suggestion-card ${isSelected ? "suggestion-card-selected" : ""}`}>
                    <button className="suggestion-dismiss" onClick={() => dismissTrend(t)} title="Dismiss suggestion"><X size={13} /></button>

                    <div className="suggestion-top">
                      {typeof scoreVal === "number" && <ScoreRing value={scoreVal} />}
                      <div className="suggestion-top-text">
                        <span className="suggestion-rank">Rank #{trendRank(t, idx)}{typeof scoreVal === "number" && <span className="suggestion-score-inline"> · opportunity {scoreVal.toFixed(1)}/10</span>}</span>
                        <span className="suggestion-title">{trendTitle(t, idx)}</span>
                      </div>
                    </div>

                    <div className="trend-tags">
                      {urgencyVal && <Pill tone={tone}><Icon size={11} /> {urgencyVal} urgency</Pill>}
                      {confidenceVal && <Pill tone="neutral">{confidenceVal} confidence</Pill>}
                      {timingVal && <Pill tone="neutral"><Clock size={11} /> {timingVal}</Pill>}
                    </div>

                    {whatHappening && (
                      <div className="suggestion-block">
                        <span className="suggestion-block-label"><Activity size={11} /> What's happening</span>
                        <p className="suggestion-block-text">{whatHappening}</p>
                      </div>
                    )}

                    {consumerRelevance && (
                      <div className="suggestion-block">
                        <span className="suggestion-block-label"><Users size={11} /> Consumer relevance</span>
                        <p className="suggestion-block-text">{consumerRelevance}</p>
                      </div>
                    )}

                    {brandConnection && (
                      <div className="suggestion-callout">
                        <span className="suggestion-callout-label">{brand.name} connection</span>
                        <p className="suggestion-callout-text">{brandConnection}</p>
                      </div>
                    )}

                    {evidenceList.length > 0 && (
                      <details className="suggestion-evidence">
                        <summary><FileText size={11} /> {evidenceList.length} supporting source{evidenceList.length === 1 ? "" : "s"}</summary>
                        <ul>
                          {evidenceList.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      </details>
                    )}

                    <button className={`suggestion-select ${isSelected ? "suggestion-select-active" : ""}`} onClick={() => selectTrend(t)}>
                      {isSelected ? <><CheckCircle2 size={13} /> Selected for gate 1</> : <>Advance to gate 1 <ArrowRight size={13} /></>}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ZONE 3 — Creative direction */}
          {creative && (
            <section className="panel creative-panel" ref={creativeRef}>
              <div className="panel-head">
                <Sparkles size={16} /><h2>Creative direction</h2>
                {creativeApproved ? <Pill tone="success"><CheckCircle2 size={11} /> Approved</Pill> : <Pill tone="gate">Awaiting gate 2</Pill>}
              </div>
              <p className="panel-subtext">Output of the Reactive Asset Generator call, grounded in the signal you approved at gate 1.</p>

              {(creative.headline || creative.body_copy || creative.cta || (creative.hashtags && creative.hashtags.length > 0)) && (
                <div className="post-preview">
                  <span className="post-preview-badge">{format} preview</span>
                  {creative.headline && <p className="post-headline">{creative.headline}</p>}
                  {creative.body_copy && <p className="post-body">{creative.body_copy}</p>}
                  {creative.hashtags && creative.hashtags.length > 0 && (
                    <p className="post-hashtags">{creative.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</p>
                  )}
                  {creative.cta && <span className="post-cta">{creative.cta}</span>}
                </div>
              )}

              <div className="creative-columns">
                <div className="creative-col">
                  <span className="creative-label">Creative direction</span>
                  <p className="creative-text">{creative.creative_direction}</p>
                  <span className="creative-label">Visual prompt</span>
                  <p className="creative-text creative-mono">{creative.visual_prompt}</p>
                </div>
                {creative.source_insight && (
                  <div className="creative-col creative-source">
                    <span className="creative-label">Source signal</span>
                    <p className="creative-text creative-source-title">{trendTitle(creative.source_insight, 0)}</p>
                    {trendScore(creative.source_insight) != null && (
                      <div className="creative-source-meta">
                        <ScoreRing value={trendScore(creative.source_insight)} />
                        <div className="trend-tags">
                          {trendUrgency(creative.source_insight) && <Pill tone={urgencyTone(trendUrgency(creative.source_insight)).tone}>{trendUrgency(creative.source_insight)}</Pill>}
                          {trendConfidence(creative.source_insight) && <Pill tone="neutral">{trendConfidence(creative.source_insight)}</Pill>}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {imageError && <div className="error-banner"><AlertTriangle size={14} /> {imageError}</div>}
            </section>
          )}

          {/* ZONE 4 — Generated content */}
          <section className="panel gallery-panel" ref={galleryRef}>
            <div className="panel-head">
              <ImageIcon size={16} /><h2>Generated content</h2>
              {gallery.length > 0 && <Pill tone="neutral">{gallery.length} draft{gallery.length === 1 ? "" : "s"}</Pill>}
            </div>
            <p className="panel-subtext">Every visual draft rendered this session, newest first — nothing here is publish-ready without downstream localization and activation.</p>

            {gallery.length === 0 && (
              <div className="empty-state"><ImageIcon size={22} /><p>No generated content yet. Approve a creative direction in the action corner, then render a visual draft.</p></div>
            )}

            {gallery.length > 0 && (
              <div className="content-grid">
                {gallery.map((g) => (
                  <div className="content-card" key={g.id}>
                    <button className="content-frame" onClick={() => g.imageSrc && setLightbox(g)}>
                      {g.imageSrc ? <img src={g.imageSrc} alt={`${g.brand} draft`} /> : <div className="image-fallback"><ImageIcon size={20} /><span>No image URL</span></div>}
                    </button>
                    <div className="content-meta">
                      <span className="content-brand" style={{ color: brandColor(g.brand) }}>{g.brand}</span>
                      {g.headline && <span className="content-headline">{g.headline}</span>}
                      <span className="content-trend">{g.trend || "—"}</span>
                      <span className="content-time">{fmtTime(g.time)}{g.filename && <span className="content-filename"> · {g.filename}</span>}</span>
                    </div>
                    <div className="content-actions">
                      {g.imageSrc && (
                        <a className="content-open" href={g.imageSrc} target="_blank" rel="noreferrer" download={g.filename || undefined}><ExternalLink size={12} /> Open</a>
                      )}
                      {(g.publishStatus === "idle" || g.publishStatus === "error") && (
                        <div className="content-schedule">
                          <label className="content-schedule-label"><CalendarClock size={11} /> Schedule (optional)</label>
                          <input
                            type="datetime-local"
                            className="content-schedule-input"
                            value={g.scheduleInput || ""}
                            onChange={(e) => updateGalleryEntry(g.id, { scheduleInput: e.target.value })}
                          />
                        </div>
                      )}
                      {g.publishStatus === "idle" && (
                        <button className="content-publish" onClick={() => publishPost(g)}>
                          {g.scheduleInput ? <><CalendarClock size={12} /> Schedule post</> : <><Send size={12} /> Publish now</>}
                        </button>
                      )}
                      {g.publishStatus === "publishing" && (
                        <span className="content-publish content-publish-pending" aria-disabled="true"><RefreshCw size={12} className="spin" /> {g.scheduleInput ? "Scheduling…" : "Publishing…"}</span>
                      )}
                      {g.publishStatus === "published" && (
                        <span className="content-published">
                          <CheckCircle2 size={12} /> {g.publishResult?.scheduled ? "Scheduled" : "Published"}
                          {g.publishResult?.dueAt && <span className="content-published-time"><CalendarClock size={10} /> {new Date(g.publishResult.dueAt).toLocaleString()}</span>}
                        </span>
                      )}
                      {g.publishStatus === "error" && (
                        <button className="content-publish content-publish-retry" onClick={() => publishPost(g)} title={g.publishError}>
                          <AlertTriangle size={12} /> {g.publishError?.includes("time") ? "Fix time & retry" : "Retry"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>

        <aside className="audit-rail">
          <div className="audit-head"><ShieldCheck size={15} /><h3>Audit log</h3></div>
          <div className="audit-list">
            {log.length === 0 && <p className="audit-empty">Actions across the pipeline appear here, immutably, as they happen.</p>}
            {log.map((entry) => (
              <div key={entry.id} className={`audit-entry audit-${entry.tone}`}>
                <span className="audit-time">{fmtTime(entry.time)}</span>
                <span className="audit-msg">{entry.message}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <footer className="mc-footer">
        <span className="mc-footer-line" />
        <p>An internal creative-operations concept built for Hindustan Unilever's FMCG brand portfolio. Brand names, categories, and colors are used for illustrative purposes only.</p>
      </footer>

      {/* ZONE 2 — Action corner: one persistent place the user always knows to look */}
      <div className={`action-corner ${actionCornerOpen ? "" : "action-corner-collapsed"}`}>
        <button className="action-corner-toggle" onClick={() => setActionCornerOpen((o) => !o)}>
          {actionCornerOpen ? <ChevronDown size={14} /> : <MousePointerClick size={14} />}
          {!actionCornerOpen && <span>Action needed</span>}
        </button>
        {actionCornerOpen && (
          <div className="action-corner-body">
            <span className="action-corner-eyebrow">Your move</span>
            <h4 className="action-corner-title">{action.title}</h4>
            <p className="action-corner-copy">{action.body}</p>
            {senseError && action.key === "idle" && <p className="action-corner-error"><AlertTriangle size={12} /> {senseError}</p>}
            {createError && action.key === "create" && <p className="action-corner-error"><AlertTriangle size={12} /> {createError}</p>}

            {action.cta && (
              <button className="btn-primary btn-wide" onClick={action.cta.onClick} disabled={action.cta.disabled}>
                {action.cta.spinner ? <RefreshCw size={14} className="spin" /> : <action.cta.icon size={14} />}
                {action.cta.label}
              </button>
            )}
            {action.dual && (
              <div className="action-corner-dual">
                {action.dual.map((d) => (
                  <button key={d.label} className={`btn-${d.tone === "approve" ? "approve" : d.tone === "reject" ? "reject" : "secondary-flat"}`} onClick={d.onClick} disabled={d.disabled}>
                    {d.spinner ? <RefreshCw size={14} className="spin" /> : <d.icon size={14} />}
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setLightbox(null)}><X size={18} /></button>
            {lightbox.imageSrc && <img src={lightbox.imageSrc} alt={lightbox.brand} />}
            <div className="lightbox-meta">
              <strong>{lightbox.brand}</strong> — {lightbox.trend}
              <p>{lightbox.prompt}</p>
              {lightbox.cloudinaryPublicId && (
                <div className="lightbox-asset-row">
                  <span className="lightbox-asset-id">{lightbox.cloudinaryPublicId}</span>
                  <button
                    className="lightbox-copy-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(lightbox.cloudinaryPublicId);
                      setCopiedId(true);
                      setTimeout(() => setCopiedId(false), 1800);
                    }}
                  >
                    {copiedId ? "Copied" : "Copy asset ID"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================ CSS ============================================================ */
const CSS = `
:root{
  /* HUL corporate blue family (Pantone 286-adjacent) as the anchor, deepened for a premium dark UI */
  --navy:#041B4D; --navy-deep:#020F2E; --blue:#0033A0; --blue-bright:#3E6FE0;
  --gold:#B98A2E; --gold-soft:#E8C877; --coral:#D94A2B;
  --cream:#F7F3EA; --paper:#FFFFFF; --ink:#0E1A33; --ink-soft:#5C6478; --line:#E4DFD2;
  --success:#1C8A5A; --danger:#B93A26;
}
*{box-sizing:border-box;}
.mc-root{
  font-family:'IBM Plex Sans','Inter',system-ui,sans-serif;color:var(--ink);min-height:100vh;position:relative;padding-bottom:48px;
  background:
    radial-gradient(1100px 480px at 12% -8%, rgba(0,51,160,0.05), transparent 60%),
    radial-gradient(900px 420px at 100% 0%, rgba(185,138,46,0.06), transparent 55%),
    var(--cream);
}
.spin{animation:spin 1s linear infinite;} @keyframes spin{to{transform:rotate(360deg);}}
.pulse-track{height:3px;width:100%;background:linear-gradient(90deg,var(--navy-deep),var(--navy));overflow:hidden;position:relative;}
.pulse-line{position:absolute;top:0;left:-30%;width:30%;height:100%;background:linear-gradient(90deg,transparent,var(--gold-soft),transparent);animation:sweep 3.2s ease-in-out infinite;}
@keyframes sweep{0%{left:-30%;}100%{left:100%;}}

.mc-topbar{display:flex;align-items:center;justify-content:space-between;padding:16px 28px;background:linear-gradient(120deg,var(--navy-deep) 0%,var(--navy) 55%,#0A2668 100%);color:#fff;border-bottom:1px solid rgba(232,200,119,0.25);box-shadow:0 6px 24px rgba(2,15,46,0.28);}
.brand-mark{display:flex;align-items:center;gap:13px;}
.brand-mark-emblem-frame{flex-shrink:0;width:38px;height:38px;border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;padding:5px;box-shadow:0 2px 8px rgba(0,0,0,0.28);}
.brand-mark-emblem{width:100%;height:100%;object-fit:contain;}
.brand-mark-text{display:flex;flex-direction:column;line-height:1.18;}
.brand-mark-title{font-family:Georgia,'Fraunces',serif;font-size:16.5px;letter-spacing:0.2px;}
.brand-mark-org{font-size:9.5px;letter-spacing:1.6px;text-transform:uppercase;color:var(--gold-soft);font-weight:600;margin-top:1px;}
.topbar-right{display:flex;align-items:center;gap:10px;}
.health-pill{display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.06);color:#fff;border-radius:999px;padding:6px 12px;font-size:12px;cursor:pointer;}
.health-dot{width:7px;height:7px;border-radius:50%;background:#9AA6C0;}
.health-ok .health-dot{background:#38D67A;} .health-down .health-dot{background:#FF5A5A;}
.health-checking .health-dot{background:#E8C547;animation:pulse 1s infinite;} @keyframes pulse{0%,100%{opacity:1;}50%{opacity:0.3;}}
.icon-btn{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.2);color:#fff;border-radius:8px;padding:7px;cursor:pointer;display:flex;}
.icon-btn:hover{background:rgba(255,255,255,0.16);}

.settings-drawer{background:#0F2657;color:#fff;padding:14px 28px;}
.settings-row{display:flex;gap:10px;align-items:center;max-width:720px;}
.settings-row label{font-size:12px;color:#B9C4E0;white-space:nowrap;}
.settings-row input{flex:1;padding:8px 10px;border-radius:6px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.08);color:#fff;font-size:13px;}
.settings-hint{font-size:11.5px;color:#93A2C4;margin:8px 0 0;max-width:720px;}
.settings-hint code{background:rgba(255,255,255,0.1);padding:1px 5px;border-radius:4px;}

.icon-btn{position:relative;}
.icon-btn-badge{position:absolute;top:-5px;right:-5px;background:var(--coral);color:#fff;font-size:9px;font-weight:800;min-width:16px;height:16px;border-radius:999px;display:flex;align-items:center;justify-content:center;padding:0 3px;}
.icon-btn-danger:hover{background:rgba(255,90,90,0.22);border-color:rgba(255,90,90,0.4);color:#FF9E8C;}

.campaigns-drawer{background:#0F2657;color:#fff;padding:16px 28px 20px;}
.campaigns-save-row{display:flex;gap:10px;max-width:720px;}
.campaigns-save-row input{flex:1;padding:9px 11px;border-radius:7px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.08);color:#fff;font-size:13px;}
.campaigns-save-row .btn-primary{white-space:nowrap;}
.campaigns-save-msg{font-size:11.5px;color:#8FE3B0;margin:8px 0 0;}
.campaigns-list{display:flex;flex-direction:column;gap:8px;margin-top:14px;max-height:280px;overflow-y:auto;}
.campaign-row{display:flex;align-items:center;justify-content:space-between;gap:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:10px 12px;}
.campaign-row-info{display:flex;align-items:center;gap:10px;min-width:0;}
.campaign-row-swatch{width:9px;height:9px;border-radius:50%;flex-shrink:0;}
.campaign-row-text{display:flex;flex-direction:column;gap:1px;min-width:0;}
.campaign-row-name{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.campaign-row-meta{font-size:10.5px;color:#93A2C4;}
.campaign-row-actions{display:flex;gap:6px;flex-shrink:0;}
.campaign-btn{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#fff;border-radius:7px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;cursor:pointer;}
.campaign-btn:hover{background:rgba(255,255,255,0.16);}
.campaign-btn-danger:hover{background:rgba(255,90,90,0.2);border-color:rgba(255,90,90,0.4);color:#FF9E8C;}

.mc-body{display:grid;grid-template-columns:230px 1fr 260px;gap:20px;padding:22px 28px;align-items:start;}
@media (max-width:1100px){.mc-body{grid-template-columns:1fr;}}

.stage-rail{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:6px;position:sticky;top:16px;box-shadow:0 1px 2px rgba(4,27,77,0.04);}
.stage-item{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:10px;transition:background .15s;}
.stage-live{background:linear-gradient(90deg,#EEF3FF,#F7F9FF);box-shadow:inset 2px 0 0 var(--blue);}
.stage-icon-wrap{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--navy),var(--blue));color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 2px 5px rgba(4,27,77,0.25);}
.stage-dim .stage-icon-wrap{background:#DADFE9;color:#7B8399;box-shadow:none;}
.stage-copy{display:flex;flex-direction:column;line-height:1.2;flex:1;min-width:0;}
.stage-label{font-size:12.5px;font-weight:600;} .stage-desc{font-size:10.5px;color:var(--ink-soft);}
.stage-tag{font-size:9px;font-weight:700;letter-spacing:0.5px;color:#9AA1B3;} .stage-tag-live{color:var(--success);}
.stage-rail-note{font-size:10.5px;color:var(--ink-soft);border-top:1px dashed var(--line);margin-top:6px;padding-top:10px;line-height:1.5;}

.mc-main{display:flex;flex-direction:column;gap:18px;min-width:0;}
.panel{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:20px 22px;box-shadow:0 1px 3px rgba(4,27,77,0.05),0 10px 30px -18px rgba(4,27,77,0.18);}
.panel-head{display:flex;align-items:center;gap:9px;margin-bottom:6px;color:var(--navy);}
.panel-head h2{font-family:Georgia,'Fraunces',serif;font-size:17px;margin:0;flex:1;font-weight:600;}
.panel-subtext{font-size:12px;color:var(--ink-soft);margin:0 0 14px;line-height:1.5;}
.sense-summary{background:linear-gradient(135deg,#F8F5EC,#F2EFE4);border:1px solid var(--line);border-radius:11px;padding:13px 15px;margin:0 0 16px;display:flex;flex-direction:column;gap:7px;}
.sense-summary p{margin:0;font-size:12.5px;line-height:1.55;color:var(--ink);}
.sense-summary strong{color:var(--navy);font-weight:700;}

.config-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;}
@media (max-width:760px){.config-grid{grid-template-columns:1fr 1fr;}}
.field{display:flex;flex-direction:column;gap:6px;}
.field label{font-size:11.5px;font-weight:600;color:var(--ink-soft);text-transform:uppercase;letter-spacing:0.4px;}
.field .req{color:var(--coral);text-transform:none;font-weight:500;}
.field select,.field input{padding:9px 10px;border-radius:8px;border:1px solid var(--line);font-size:13.5px;background:#fff;color:var(--ink);transition:border-color .15s;}
.field select:focus,.field input:focus{outline:none;border-color:var(--blue-bright);}
.field select:disabled,.field input:disabled{background:#F2F1EC;color:#8C93A3;}

.panel-actions{display:flex;align-items:center;gap:12px;margin-top:16px;}
.btn-wide{flex:0 0 auto;}
.btn-primary{display:flex;align-items:center;gap:8px;background:linear-gradient(135deg,var(--navy),var(--blue));color:#fff;border:none;border-radius:9px;padding:10px 18px;font-size:13.5px;font-weight:600;cursor:pointer;box-shadow:0 2px 8px rgba(0,51,160,0.25);transition:transform .1s,box-shadow .15s;}
.btn-primary:hover:not(:disabled){box-shadow:0 4px 14px rgba(0,51,160,0.35);transform:translateY(-1px);}
.btn-primary:disabled{opacity:0.55;cursor:not-allowed;box-shadow:none;}
.micro-note{font-size:11.5px;color:var(--ink-soft);}
.error-banner{display:flex;align-items:center;gap:8px;background:#FDEDEA;color:var(--danger);border:1px solid #F3C3BA;border-radius:8px;padding:9px 12px;font-size:12.5px;margin-top:12px;}

.brand-picker{position:relative;}
.brand-trigger{display:flex;align-items:center;gap:11px;width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:#fff;cursor:pointer;text-align:left;transition:border-color .15s,box-shadow .15s;}
.brand-trigger:hover:not(:disabled){border-color:var(--blue-bright);box-shadow:0 2px 10px rgba(0,51,160,0.08);}
.brand-trigger:disabled{background:#F2F1EC;cursor:not-allowed;}
.brand-chip{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;border-radius:8px;color:#fff;font-family:Georgia,'Fraunces',serif;font-weight:700;letter-spacing:0.2px;box-shadow:0 2px 6px rgba(4,27,77,0.28),inset 0 1px 0 rgba(255,255,255,0.25);}
.brand-chip-img{object-fit:contain;background:#fff;padding:3px;box-shadow:0 2px 6px rgba(4,27,77,0.18),0 0 0 1px var(--line);}
.brand-trigger-text{flex:1;font-size:13.5px;display:flex;flex-direction:column;line-height:1.2;}
.brand-trigger-sub{font-size:10.5px;color:var(--ink-soft);}
.chev{transition:transform .15s;color:var(--ink-soft);} .chev-open{transform:rotate(180deg);}
.brand-menu{position:absolute;top:calc(100% + 8px);left:0;right:0;max-height:360px;overflow-y:auto;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px rgba(4,27,77,0.18);z-index:20;padding:9px;}
.brand-group{margin-bottom:7px;}
.brand-group-label{font-size:10px;text-transform:uppercase;letter-spacing:0.8px;color:var(--gold);padding:7px 8px 3px;font-weight:700;}
.brand-option{display:flex;align-items:center;gap:10px;width:100%;padding:8px 9px;border:none;background:none;border-radius:8px;cursor:pointer;text-align:left;transition:background .1s;}
.brand-option:hover{background:#F2F4FA;} .brand-option-active{background:linear-gradient(90deg,#EEF3FF,#F7F9FF);box-shadow:inset 2px 0 0 var(--blue);}
.brand-option-name{font-size:13px;font-weight:600;flex:1;} .brand-option-cat{font-size:10.5px;color:var(--ink-soft);}

.pill{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:999px;letter-spacing:0.3px;text-transform:uppercase;}
.pill-neutral{background:#EFEEE8;color:#6B7286;} .pill-hot{background:#FDECE7;color:#C0432A;}
.pill-warm{background:#FFF4E0;color:#A8761E;} .pill-cool{background:#E9F3FF;color:#2A5FA8;}
.pill-gate{background:#FCF3D9;color:#8A6D12;} .pill-success{background:#E5F6EC;color:var(--success);}

.skeleton-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;}
.skeleton-card{height:170px;border-radius:12px;background:linear-gradient(90deg,#EFEEE8,#F7F6F1,#EFEEE8);background-size:200% 100%;animation:shimmer 1.4s infinite;}
@keyframes shimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}

.empty-state{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;color:var(--ink-soft);padding:34px 20px;border:1px dashed var(--line);border-radius:10px;}
.empty-state p{font-size:12.5px;max-width:340px;margin:0;}

/* Suggestion cards (Zone 1) */
.suggestion-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px;align-items:start;}
.suggestion-card{position:relative;border:1px solid var(--line);border-radius:14px;padding:16px;background:#FCFBF8;display:flex;flex-direction:column;gap:11px;box-shadow:0 1px 2px rgba(4,27,77,0.04);transition:box-shadow .15s,transform .1s;}
.suggestion-card:hover{box-shadow:0 8px 22px -10px rgba(4,27,77,0.25);}
.suggestion-card-selected{border-color:var(--navy);background:#EEF3FF;box-shadow:0 0 0 2px rgba(14,59,140,0.12);}
.suggestion-dismiss{position:absolute;top:10px;right:10px;background:#fff;border:1px solid var(--line);border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--ink-soft);z-index:1;}
.suggestion-dismiss:hover{color:var(--danger);border-color:#E3B3AA;}
.suggestion-top{display:flex;align-items:center;gap:11px;padding-right:20px;}
.suggestion-top-text{display:flex;flex-direction:column;gap:2px;min-width:0;}
.suggestion-rank{font-size:10.5px;font-weight:700;color:var(--coral);text-transform:uppercase;letter-spacing:0.4px;}
.suggestion-score-inline{color:var(--ink-soft);font-weight:600;text-transform:none;letter-spacing:0;}
.suggestion-title{font-weight:650;font-size:15px;line-height:1.3;}
.trend-tags{display:flex;gap:6px;flex-wrap:wrap;}

.suggestion-block{display:flex;flex-direction:column;gap:3px;}
.suggestion-block-label{display:flex;align-items:center;gap:5px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#9AA1B3;}
.suggestion-block-text{font-size:12.5px;color:var(--ink-soft);margin:0;line-height:1.55;}

.suggestion-callout{border-left:3px solid var(--coral);background:#FFF4EF;border-radius:0 8px 8px 0;padding:9px 12px;}
.suggestion-callout-label{display:block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#C0432A;margin-bottom:3px;}
.suggestion-callout-text{font-size:12.5px;color:var(--ink);margin:0;line-height:1.55;}

.suggestion-evidence{border-top:1px dashed var(--line);padding-top:9px;}
.suggestion-evidence summary{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:var(--navy);cursor:pointer;list-style:none;}
.suggestion-evidence summary::-webkit-details-marker{display:none;}
.suggestion-evidence summary:before{content:"›";display:inline-block;transition:transform .15s;font-size:14px;line-height:1;}
.suggestion-evidence[open] summary:before{transform:rotate(90deg);}
.suggestion-evidence ul{margin:8px 0 0;padding-left:16px;display:flex;flex-direction:column;gap:5px;}
.suggestion-evidence li{font-size:11.5px;color:var(--ink-soft);line-height:1.5;}

.suggestion-select{margin-top:auto;display:flex;align-items:center;justify-content:center;gap:6px;background:#fff;border:1px solid var(--navy);color:var(--navy);border-radius:8px;padding:8px 10px;font-size:12px;font-weight:700;cursor:pointer;}
.suggestion-select:hover{background:#EEF3FF;}
.suggestion-select-active{background:var(--navy);color:#fff;}

.score-ring{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.score-ring-inner{width:36px;height:36px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:800;color:var(--navy);}

.gate-panel{border-color:var(--gold);background:#FFFDF6;}

/* Creative direction (Zone 3) */
.creative-panel{border-color:var(--blue-bright);}
.creative-columns{display:grid;grid-template-columns:1.6fr 1fr;gap:18px;}
@media (max-width:760px){.creative-columns{grid-template-columns:1fr;}}
.creative-col{display:flex;flex-direction:column;gap:5px;}

.post-preview{border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin-bottom:18px;background:#FCFBF8;position:relative;}
.post-preview-badge{position:absolute;top:-10px;left:14px;background:var(--navy);color:#fff;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;padding:3px 10px;border-radius:999px;}
.post-headline{font-family:Georgia,'Fraunces',serif;font-size:17px;font-weight:600;margin:6px 0 8px;color:var(--ink);line-height:1.35;}
.post-body{font-size:13.5px;line-height:1.6;color:var(--ink);margin:0 0 10px;}
.post-hashtags{font-size:12.5px;color:var(--blue-bright);font-weight:600;margin:0 0 12px;line-height:1.6;}
.post-cta{display:inline-flex;align-items:center;background:var(--coral);color:#fff;font-size:12px;font-weight:700;padding:8px 16px;border-radius:8px;}
.creative-source{background:#F6F4EF;border-radius:10px;padding:14px;}
.creative-source-title{font-weight:600;}
.creative-source-meta{display:flex;align-items:center;gap:12px;margin-top:4px;}
.creative-label{font-size:10.5px;text-transform:uppercase;letter-spacing:0.5px;color:var(--ink-soft);font-weight:700;margin-top:10px;}
.creative-label:first-child{margin-top:0;}
.creative-text{font-size:13.5px;line-height:1.6;margin:5px 0 0;}
.creative-mono{background:#F6F4EF;border-radius:8px;padding:10px 12px;font-family:'IBM Plex Mono',monospace;font-size:12px;}

/* Generated content gallery (Zone 4) */
.gallery-panel{border-color:var(--coral);}
.content-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;}
.content-card{display:flex;flex-direction:column;gap:8px;}
.content-frame{border-radius:10px;overflow:hidden;border:1px solid var(--line);background:#F2F1EC;padding:0;cursor:pointer;min-height:160px;display:flex;align-items:center;justify-content:center;}
.content-frame img{width:100%;display:block;}
.image-fallback{display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--ink-soft);padding:30px;font-size:12px;}
.content-meta{display:flex;flex-direction:column;gap:1px;}
.content-brand{font-size:12px;font-weight:700;}
.content-trend{font-size:11.5px;color:var(--ink-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.content-time{font-size:10.5px;color:#9AA1B3;font-family:'IBM Plex Mono',monospace;}
.content-filename{color:#B7BECC;}
.content-open{align-self:flex-start;display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:var(--navy);text-decoration:none;}
.content-headline{font-size:12px;font-weight:600;color:var(--ink);line-height:1.3;}
.content-actions{display:flex;flex-direction:column;gap:6px;align-items:stretch;}
.content-schedule{display:flex;flex-direction:column;gap:3px;}
.content-schedule-label{display:flex;align-items:center;gap:4px;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;color:#9AA1B3;}
.content-schedule-input{font-size:11.5px;padding:6px 8px;border-radius:6px;border:1px solid var(--line);background:#fff;color:var(--ink);}
.content-publish{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--navy);color:var(--navy);border-radius:7px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;}
.content-publish:hover{background:#EEF3FF;}
.content-publish-pending{border-color:var(--line);color:var(--ink-soft);cursor:default;}
.content-publish-retry{border-color:#E3B3AA;color:var(--danger);}
.content-publish-retry:hover{background:#FDEDEA;}
.content-published{align-self:flex-start;display:inline-flex;flex-direction:column;gap:2px;background:#E5F6EC;color:var(--success);border-radius:7px;padding:6px 10px;font-size:11px;font-weight:700;}
.content-published>svg{display:inline;margin-right:4px;vertical-align:-2px;}
.content-published-time{display:flex;align-items:center;gap:4px;font-size:10px;font-weight:600;color:#3E9E6F;margin-top:1px;}

/* Action corner (Zone 2) */
.action-corner{position:fixed;right:22px;bottom:22px;width:290px;background:linear-gradient(160deg,var(--navy-deep),var(--navy) 70%);color:#fff;border-radius:18px;box-shadow:0 20px 48px rgba(2,15,46,0.4);z-index:40;overflow:hidden;border:1px solid rgba(232,200,119,0.2);}
.action-corner-collapsed{width:auto;}
.action-corner-toggle{width:100%;display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(255,255,255,0.06);border:none;color:#fff;padding:9px 16px;font-size:11.5px;font-weight:700;cursor:pointer;}
.action-corner-body{padding:16px 18px 18px;}
.action-corner-eyebrow{font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--coral);font-weight:700;}
.action-corner-title{font-family:Georgia,'Fraunces',serif;font-size:16.5px;margin:5px 0 6px;}
.action-corner-copy{font-size:12.5px;color:#C7CFE3;line-height:1.5;margin:0 0 14px;}
.action-corner-error{font-size:11px;color:#FFB3A1;display:flex;align-items:center;gap:6px;margin:-6px 0 12px;}
.action-corner .btn-primary{width:100%;justify-content:center;}
.action-corner-dual{display:flex;gap:9px;}
.btn-approve{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;background:var(--success);color:#fff;border:none;border-radius:9px;padding:10px 12px;font-size:12.5px;font-weight:700;cursor:pointer;}
.btn-reject{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(255,255,255,0.08);color:#FF9E8C;border:1px solid rgba(255,158,140,0.4);border-radius:9px;padding:10px 12px;font-size:12.5px;font-weight:700;cursor:pointer;}
.btn-secondary-flat{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:9px;padding:10px 12px;font-size:12.5px;font-weight:700;cursor:pointer;}

/* Lightbox */
.lightbox{position:fixed;inset:0;background:rgba(10,15,30,0.78);display:flex;align-items:center;justify-content:center;z-index:60;padding:30px;}
.lightbox-inner{background:#fff;border-radius:14px;max-width:640px;width:100%;overflow:hidden;position:relative;}
.lightbox-inner img{width:100%;display:block;}
.lightbox-close{position:absolute;top:10px;right:10px;background:rgba(10,26,61,0.7);color:#fff;border:none;border-radius:50%;width:30px;height:30px;display:flex;align-items:center;justify-content:center;cursor:pointer;}
.lightbox-meta{padding:14px 18px;font-size:12.5px;color:var(--ink-soft);}
.lightbox-meta strong{color:var(--ink);}
.lightbox-meta p{margin:6px 0 0;line-height:1.5;}
.lightbox-asset-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:10px;border-top:1px dashed var(--line);}
.lightbox-asset-id{font-family:'IBM Plex Mono',monospace;font-size:10.5px;color:var(--ink-soft);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.lightbox-copy-btn{flex-shrink:0;background:var(--navy);color:#fff;border:none;border-radius:6px;padding:5px 10px;font-size:10.5px;font-weight:700;cursor:pointer;}

.audit-rail{background:linear-gradient(160deg,var(--navy-deep),var(--navy) 75%);color:#fff;border-radius:16px;padding:16px;position:sticky;top:16px;max-height:calc(100vh - 100px);display:flex;flex-direction:column;box-shadow:0 10px 28px rgba(2,15,46,0.22);}
.audit-head{display:flex;align-items:center;gap:8px;margin-bottom:10px;}
.audit-head h3{font-family:Georgia,'Fraunces',serif;font-size:14.5px;margin:0;font-weight:600;}
.audit-list{overflow-y:auto;display:flex;flex-direction:column;gap:9px;padding-right:4px;}
.audit-empty{font-size:11.5px;color:#93A2C4;line-height:1.5;}
.audit-entry{border-left:2px solid rgba(255,255,255,0.18);padding-left:9px;display:flex;flex-direction:column;gap:2px;}
.audit-time{font-size:10px;color:#8A98BE;font-family:'IBM Plex Mono',monospace;}
.audit-msg{font-size:11.5px;line-height:1.4;color:#E7EBF7;}
.audit-gate{border-left-color:var(--gold-soft);} .audit-success{border-left-color:#38D67A;}
.audit-error{border-left-color:#FF5A5A;} .audit-reject{border-left-color:#FF8A5A;}

.mc-footer{max-width:1400px;margin:8px 28px 0;padding-top:18px;}
.mc-footer-line{display:block;width:64px;height:2px;background:linear-gradient(90deg,var(--gold),transparent);margin-bottom:10px;}
.mc-footer p{font-size:10.5px;color:var(--ink-soft);line-height:1.6;margin:0;max-width:640px;}
`;
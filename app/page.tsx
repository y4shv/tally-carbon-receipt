"use client";

import { Camera, Check, ClipboardCopy, ListPlus, RotateCcw, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Receipt from "@/components/Receipt";
import { estimateList, SAMPLES } from "@/lib/estimate";
import { CATEGORY_LABEL, type Analysis, type AnalyzeResponse, type Category, type Mode, type Source } from "@/lib/types";

interface HistoryEntry {
  id: string;
  date: string;
  store: string;
  before: number;
  after: number;
  sample?: boolean;
}

const HKEY = "tally-history-v1";
const SAMPLE_HISTORY: HistoryEntry[] = [
  { id: "s1", date: "Nov 13", store: "Greenway Market", before: 61.2, after: 61.2, sample: true },
  { id: "s2", date: "Nov 20", store: "Greenway Market", before: 54.8, after: 41.3, sample: true },
  { id: "s3", date: "Nov 27", store: "Corner Shop", before: 23.5, after: 23.5, sample: true },
  { id: "s4", date: "Dec 4", store: "Greenway Market", before: 48.9, after: 30.6, sample: true },
];

const fmt = (n: number, d = 1) => n.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
const today = () => new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const shortDate = () => new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Downscale a photo in the browser so uploads stay small and fast. */
async function toBase64Jpeg(file: File, maxSide = 1568): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.86).split(",")[1];
}

export default function Home() {
  const [analysis, setAnalysis] = useState<Analysis>(() => estimateList(SAMPLES[0].text, SAMPLES[0].store));
  const [source, setSource] = useState<Source>("sample");
  const [sampleKey, setSampleKey] = useState<string | null>(SAMPLES[0].key);
  const [mode, setMode] = useState<Mode>("demo");
  const [swapped, setSwapped] = useState<Set<number>>(new Set([0]));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const [draft, setDraft] = useState("");
  const [printKey, setPrintKey] = useState("initial");
  const [history, setHistory] = useState<HistoryEntry[]>(SAMPLE_HISTORY);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then((s: { mode: Mode }) => setMode(s.mode)).catch(() => setMode("demo"));
    try {
      const raw = localStorage.getItem(HKEY);
      if (raw) {
        const saved = JSON.parse(raw) as HistoryEntry[];
        if (Array.isArray(saved) && saved.length) setHistory(saved);
      }
    } catch {
      /* private mode: history just won't persist */
    }
  }, []);

  const persist = (h: HistoryEntry[]) => {
    setHistory(h);
    try {
      localStorage.setItem(HKEY, JSON.stringify(h));
    } catch {
      /* ignore */
    }
  };

  const { items, store, tip } = analysis;
  const before = useMemo(() => items.reduce((s, i) => s + i.kg, 0), [items]);
  const after = useMemo(() => items.reduce((s, i, idx) => s + (swapped.has(idx) && i.swap ? i.swap.kg : i.kg), 0), [items, swapped]);
  const saved = before - after;
  const swapIdx = items.map((it, i) => (it.swap ? i : -1)).filter((i) => i >= 0);

  const cats = useMemo(() => {
    const m = new Map<Category | "swaps", number>();
    items.forEach((it, idx) => {
      const sw = swapped.has(idx) && it.swap;
      const key = sw ? "swaps" : it.category;
      m.set(key, (m.get(key) ?? 0) + (sw ? it.swap!.kg : it.kg));
    });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items, swapped]);
  const catMax = Math.max(...cats.map((c) => c[1]), 0.01);

  const load = (a: Analysis, src: Source, key: string | null) => {
    setAnalysis(a);
    setSource(src);
    setSampleKey(key);
    setSwapped(new Set());
    setSavedId(null);
    setPrintKey(`${Date.now()}`);
  };

  const pickSample = (key: string) => {
    const s = SAMPLES.find((x) => x.key === key)!;
    setNotice(null);
    setError(null);
    load(estimateList(s.text, s.store), "sample", key);
  };

  const analyze = useCallback(async (payload: { text?: string; image?: { data: string; mediaType: "image/jpeg" } }) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = (await r.json()) as AnalyzeResponse & { error?: string };
      if (!r.ok) throw new Error(data.error ?? "Tally couldn't read that. Try again.");
      load({ store: data.store, items: data.items, tip: data.tip }, data.source, data.source === "sample" ? SAMPLES[0].key : null);
      if (data.mode === "demo") setMode("demo");
      if (data.notice) setNotice(data.notice);
      if (data.source === "claude") {
        const id = `${Date.now()}`;
        const total = data.items.reduce((s, i) => s + i.kg, 0);
        setHistory((h) => {
          const next = [...h.filter((x) => !x.sample), { id, date: shortDate(), store: data.store, before: total, after: total }].slice(-12);
          try { localStorage.setItem(HKEY, JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
        setSavedId(id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  const onFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image. Use a photo or screenshot of the receipt.");
      return;
    }
    try {
      const data = await toBase64Jpeg(file);
      await analyze({ image: { data, mediaType: "image/jpeg" } });
    } catch {
      setError("Couldn't open that image. Try a JPEG or PNG.");
    }
  };

  // Keep the saved history entry in step with swaps the person toggles.
  useEffect(() => {
    if (!savedId) return;
    setHistory((h) => {
      const next = h.map((x) => (x.id === savedId ? { ...x, after: Math.round(after * 100) / 100 } : x));
      try { localStorage.setItem(HKEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, [after, savedId]);

  const saveToHistory = () => {
    const id = `${Date.now()}`;
    persist([...history.filter((x) => !x.sample), { id, date: shortDate(), store, before: Math.round(before * 100) / 100, after: Math.round(after * 100) / 100 }].slice(-12));
    setSavedId(id);
  };

  const toggle = (i: number) =>
    setSwapped((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const copySummary = async () => {
    const top = [...items].sort((a, b) => b.kg - a.kg).slice(0, 3);
    const lines = [
      `My ${store} shop: ${fmt(after)} kg CO2e${saved > 0.05 ? ` (down from ${fmt(before)} with ${swapped.size} swap${swapped.size === 1 ? "" : "s"})` : ""}.`,
      `Biggest lines: ${top.map((t) => `${t.name} ${fmt(t.kg)} kg`).join(", ")}.`,
      `That's like driving ${fmt(after / 0.17, 0)} km. Priced with Tally.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  };

  const histMax = Math.max(...history.map((h) => h.before), 0.01);
  const sourceLine =
    source === "claude" ? "Read and priced by Claude" : source === "estimate" ? "Priced with built-in factors" : "Sample basket, priced with built-in factors";

  return (
    <>
      <header className="wrap top">
        <div className="brand">
          <h1>Tally</h1>
          <p>Your groceries, priced in carbon</p>
        </div>
        <div className="actions">
          <span className={`badge ${mode === "demo" ? "demo" : ""}`} title={mode === "live" ? "Receipts are read by Claude Opus 5.5" : "No Anthropic credentials on this server: typed lists use built-in factors and photos can't be read"}>
            <i aria-hidden />
            {mode === "live" ? "Claude reads receipts" : "Demo mode"}
          </span>
          <button className="btn" onClick={() => setDialog(true)} disabled={busy}>
            <ListPlus size={18} /> Type a list
          </button>
          <button className="btn primary" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Camera size={18} /> Scan a receipt
          </button>
          <input ref={fileRef} id="receipt-file" type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </header>

      <div className="wrap">
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="notice err" role="alert">{error}</p>}
      </div>

      <section
        className={`aisle ${drag ? "drop" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]); }}
      >
        <div className="wrap aisle-grid">
          <Receipt store={store} items={items} swapped={swapped} printKey={printKey} busy={busy} dateLabel={today()} />

          <div className="side">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="seg" role="group" aria-label="Sample baskets">
                {SAMPLES.map((s) => (
                  <button key={s.key} aria-pressed={sampleKey === s.key} onClick={() => pickSample(s.key)} disabled={busy}>
                    {s.label}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{sourceLine}</span>
            </div>

            <div className="tag" aria-live="polite">
              <span className="lbl">This basket</span>
              <span className="num">
                {fmt(after)}
                <small>kg CO2e</small>
              </span>
              {saved > 0.005 ? (
                <span className="was">
                  Was <s>{fmt(before)}</s>
                  <b>−{Math.round((saved / before) * 100)}%</b>
                </span>
              ) : (
                <span className="was">{items.length} items</span>
              )}
            </div>

            <div className="equiv">
              <div className="eq"><b>{fmt(after / 0.17, 0)} km</b><span>driven in an average petrol car</span></div>
              <div className="eq"><b>{fmt(after / 0.0083, 0)}</b><span>smartphone charges</span></div>
              <div className="eq"><b>{fmt(after / (22 / 12), 0)}</b><span>months for one tree to absorb</span></div>
            </div>

            <div className="panel">
              <h2>{swapIdx.length ? `${swapIdx.length} swaps worth trying` : "No easy swaps here"}</h2>
              <p className="sub">{swapIdx.length ? "Tick one to reprint the receipt with it." : "This basket is already light. Nice."}</p>
              <ul className="swaps">
                {swapIdx.map((i) => {
                  const it = items[i];
                  const on = swapped.has(i);
                  return (
                    <li key={i}>
                      <button className="swap" aria-pressed={on} onClick={() => toggle(i)}>
                        <span className="box" aria-hidden>{on && <Check size={15} strokeWidth={3} />}</span>
                        <span className="t">{it.name} to {it.swap!.name.charAt(0).toLowerCase() + it.swap!.name.slice(1)}</span>
                        <span className="d">−{fmt(it.kg - it.swap!.kg)} kg</span>
                        <span className="w">{it.swap!.why}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {swapIdx.length > 1 && (
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn" onClick={() => setSwapped(new Set(swapIdx))}>Apply all swaps</button>
                  {swapped.size > 0 && <button className="btn" onClick={() => setSwapped(new Set())}><RotateCcw size={16} /> Reset</button>}
                </div>
              )}
            </div>

            <div className="panel">
              <h2>Where it comes from</h2>
              <div className="cats">
                {cats.map(([c, kg], i) => (
                  <div className="cat" key={c}>
                    <span>{c === "swaps" ? "Your swaps" : CATEGORY_LABEL[c]}</span>
                    <span className="track" aria-hidden><span className={`fill ${c === "swaps" ? "ok" : i === 0 ? "hot" : ""}`} style={{ display: "block", width: `${(kg / catMax) * 100}%` }} /></span>
                    <span className="v">{fmt(kg)} kg</span>
                  </div>
                ))}
              </div>
              <p className="tip" style={{ marginTop: 12 }}>{tip}</p>
            </div>

            <div className="row">
              <button className="btn" onClick={saveToHistory} disabled={Boolean(savedId)}>
                {savedId ? <><Check size={16} /> Saved to history</> : <><Save size={16} /> Save to history</>}
              </button>
              <button className="btn" onClick={copySummary}>
                {copied ? <><Check size={16} /> Copied</> : <><ClipboardCopy size={16} /> Copy summary</>}
              </button>
            </div>
          </div>
        </div>
      </section>

      <main className="wrap lower">
        <div>
          <h2>If this were every week</h2>
          <p className="sub">Your basket scaled to a year of the same shop.</p>
          <div className="year">
            <div><b>{fmt((after * 52) / 1000, 2)} t</b><span>CO2e a year</span></div>
            <div><b>{fmt(saved * 52, 0)} kg</b><span>saved a year by the swaps you ticked</span></div>
            <div><b>{fmt((after * 52) / 0.17, 0)} km</b><span>of driving, for comparison</span></div>
          </div>
          <p className="method">
            How it's estimated: each line is matched to a typical lifecycle emission factor (farm to shelf) from the global medians in Poore &amp; Nemecek (2018), via{" "}
            <a href="https://ourworldindata.org/environmental-impacts-of-food">Our World in Data</a>. Real figures vary with farm, origin and season, so read every number as roughly ±30%. Equivalents use 0.17 kg per car-km, 8.3 g per phone charge and 22 kg absorbed per tree per year.
          </p>
        </div>
        <div>
          <h2>Your receipts</h2>
          <p className="sub">{history.some((h) => h.sample) ? "Sample weeks shown until you save your own." : "Black is what you bought; green is what the swaps saved."}</p>
          <div className="hist">
            {history.map((h) => (
              <div className="hrow" key={h.id}>
                <span>{h.date}</span>
                <span className="track" aria-label={`${fmt(h.after)} kg, saved ${fmt(h.before - h.after)} kg`}>
                  <i style={{ width: `${(h.after / histMax) * 100}%` }} />
                  <i className="s" style={{ width: `${((h.before - h.after) / histMax) * 100}%` }} />
                </span>
                <span className="v">{fmt(h.after)} kg</span>
              </div>
            ))}
          </div>
          {!history.some((h) => h.sample) && history.length > 0 && (
            <button className="btn" style={{ marginTop: 14 }} onClick={() => { persist(SAMPLE_HISTORY); setSavedId(null); }}>
              Clear history
            </button>
          )}
        </div>
      </main>

      <footer className="wrap">
        <span>Tally never stores your receipt photos; history stays in this browser. Built with Claude Code and the Claude API.</span>
        <a href="https://github.com/y4shv/tally-carbon-receipt">Source on GitHub</a>
      </footer>

      {dialog && (
        <div className="scrim" onClick={() => setDialog(false)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="list-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="list-title">Type or paste your shopping</h2>
            <label htmlFor="list" style={{ fontSize: 15, color: "var(--muted)" }}>
              One item per line. Weights and counts help, for example "Beef mince 500g", "Milk 4 pints" or "Eggs x12".
            </label>
            <textarea id="list" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={SAMPLES[0].text.split("\n").slice(0, 5).join("\n")} autoFocus />
            <div className="row">
              <button className="btn" onClick={() => setDraft(SAMPLES[0].text)}>Fill with an example</button>
              <span className="grow" />
              <button className="btn" onClick={() => setDialog(false)}>Cancel</button>
              <button className="btn primary" disabled={draft.trim().length < 3} onClick={() => { setDialog(false); analyze({ text: draft }); }}>
                Price my list
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

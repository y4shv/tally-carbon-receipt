"use client";

import type { Item } from "@/lib/types";

export function heat(kg: number, max: number) {
  const k = kg / Math.max(max, 0.01);
  return k > 0.45 ? "#d7362a" : k > 0.15 ? "#c98a00" : "#2f2f2f";
}

/** Seeded barcode so each basket prints its own. */
function Barcode({ seed }: { seed: number }) {
  let s = Math.max(1, Math.floor(seed * 1000) % 2147483647);
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 200) {
    const w = 1 + Math.floor(rnd() * 3);
    if (rnd() > 0.35) bars.push({ x, w });
    x += w + 1 + Math.floor(rnd() * 2);
  }
  return (
    <svg className="barcode" viewBox="0 0 200 46" preserveAspectRatio="none" aria-hidden>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={46} fill="#1a1a1a" />
      ))}
    </svg>
  );
}

interface Props {
  store: string;
  items: Item[];
  swapped: Set<number>;
  printKey: string;
  busy: boolean;
  dateLabel: string;
}

export default function Receipt({ store, items, swapped, printKey, busy, dateLabel }: Props) {
  const max = Math.max(...items.map((i) => i.kg), 0.01);
  const before = items.reduce((s, i) => s + i.kg, 0);
  const after = items.reduce((s, i, idx) => s + (swapped.has(idx) && i.swap ? i.swap.kg : i.kg), 0);
  const saved = before - after;

  return (
    <div className="receipt-wrap">
      <div className="receipt" aria-label="Carbon receipt">
        <div className="r-head">
          <strong>{store}</strong>
          <span>{dateLabel}, carbon receipt</span>
        </div>
        <div className="r-cols">
          <span>Item</span>
          <span>kg CO2e</span>
        </div>
        <ul className="r-list" key={printKey}>
          {items.map((it, i) => {
            const on = swapped.has(i) && it.swap;
            return (
              <li key={`${it.name}-${i}`}>
                <div className={`r-line ${on ? "struck" : ""}`} style={{ animationDelay: `${i * 55}ms` }}>
                  <span className="nm">
                    {it.name} <span className="q">{it.qty}</span>
                  </span>
                  <span className="kg">{it.kg.toFixed(2)}</span>
                  <span className="bar" aria-hidden>
                    <i style={{ width: `${(it.kg / max) * 100}%`, background: heat(it.kg, max) }} />
                  </span>
                </div>
                {on && it.swap && (
                  <div className="r-swap">
                    <span>
                      ↳ {it.swap.name} <span style={{ fontWeight: 400 }}>{it.swap.qty}</span>
                    </span>
                    <span className="kg">{it.swap.kg.toFixed(2)}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="r-tot">
          <div>
            <span>{items.length} items</span>
            <span>{before.toFixed(2)}</span>
          </div>
          {saved > 0.005 && (
            <div className="saved">
              <span>Swaps saved</span>
              <span>−{saved.toFixed(2)}</span>
            </div>
          )}
          <div className="grand">
            <span>Total kg CO2e</span>
            <span>{after.toFixed(2)}</span>
          </div>
        </div>
        <Barcode seed={before + items.length} />
        <div className="r-foot">Estimates, ±30%. Keep this receipt for your records.</div>
        {busy && (
          <div className="scan" role="status">
            <span className="scan-line" />
            <span>Reading the receipt and pricing every line in carbon</span>
          </div>
        )}
      </div>
    </div>
  );
}

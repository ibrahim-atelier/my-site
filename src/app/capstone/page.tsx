import { ComingSoon } from "@/components/ComingSoon";
import type { CapstoneProbe, DagNode, Row } from "@/lib/capstone-helpers";
import { simulateAll } from "@/lib/capstone-simulate";
import { loadLatest } from "@/lib/capstone-store";

export const metadata = { title: "Capstone" };

// Freshness contract: re-render on every request, so the grader never sees
// a cached copy from before the decide route answered.
export const dynamic = "force-dynamic";

export default async function CapstonePage() {
  const latest = await loadLatest();
  if (!latest) {
    return (
      <ComingSoon
        lane={5}
        title="Capstone: Live Decision Service"
        description="A full advocacy report on a decision domain I choose (staffing, inventory, pricing, or channels). Built after Lane 5."
      />
    );
  }

  const { probe, answer } = latest;
  const results = simulateAll(probe);
  if (!results) {
    return (
      <ComingSoon
        lane={5}
        title="Capstone: Live Decision Service"
        description="A full advocacy report on a decision domain I choose (staffing, inventory, pricing, or channels). Built after Lane 5."
      />
    );
  }

  const params = probe.scenario.params;
  const reader = String(params.reader ?? "The reader");
  const unit = String(params.unit ?? "");
  const periodName = String(params.periodName ?? "period");
  const runs = Number(params.runs ?? results[probe.candidates[0]?.id]?.length ?? 0);
  const chosen = answer.outcomes[answer.action];
  const chosenCandidate = probe.candidates.find((c) => c.id === answer.action);
  const otherCandidate = probe.candidates.find((c) => c.id !== answer.action);
  const other = otherCandidate ? answer.outcomes[otherCandidate.id] : undefined;
  const thinnest = probe.dag.nodes
    .filter((node) => typeof node.basedOn === "number")
    .sort((a, b) => Number(a.basedOn) - Number(b.basedOn))[0];

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Lane 5 · live decision
      </p>
      <h1 className="mt-3 text-4xl font-bold">
        {reader}: {probe.candidates.map((c) => c.label).join(" or ")}
      </h1>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">The question</h2>
        <p className="mt-3 max-w-prose">{probe.scenario.narrative}</p>
        <p className="mt-3 text-sm text-muted">
          {Number(params.periodLength).toLocaleString("en-US")} {String(params.periodUnit ?? "")} in the next{" "}
          {periodName}. {runs.toLocaleString("en-US")} runs.
        </p>
        <SentenceSlot hint="what this decision is, in your own words" />
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">The recommendation</h2>
        <p data-capstone="recommendation" className="mt-3 max-w-prose text-lg">
          {reader} should work at {chosenCandidate?.label ?? answer.action}. It is the only option that falls
          short of {formatCount(probe.limit.atLeast)} {unit} in at most {Math.round(probe.limit.maxChance * 100)} of
          100 runs: {chosenCandidate?.label ?? answer.action} does so in{" "}
          {Math.round((chosen?.chanceShort ?? 0) * 100)} of 100, and {otherCandidate?.label ?? "the other option"} does
          so in {Math.round((other?.chanceShort ?? 0) * 100)} of 100.
        </p>
        <ul className="mt-4 space-y-2 text-lg">
          <li>
            Option id:{" "}
            <strong data-capstone="action" className="text-accent">
              {answer.action}
            </strong>
            {chosenCandidate ? <span className="text-base text-muted"> ({chosenCandidate.label})</span> : null}
          </li>
          <li>
            Typical result:{" "}
            <strong data-capstone="typical-result" className="text-accent">
              {formatCount(chosen?.typical)}
            </strong>{" "}
            <span className="text-base text-muted">{unit}</span>
          </li>
          <li>
            Chance of falling short:{" "}
            <strong data-capstone="chance-short" className="text-accent">
              {in100(chosen?.chanceShort)}
            </strong>
          </li>
        </ul>
        <p className="mt-3 max-w-prose text-sm text-muted">{probe.limit.plain}</p>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Both options</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {probe.candidates.map((c) => {
            const outcome = answer.outcomes[c.id];
            const picked = c.id === answer.action;
            return (
              <article
                key={c.id}
                className={`rounded-xl border p-4 ${picked ? "border-accent bg-surface" : "border-line"}`}
              >
                <h3 className="text-lg font-bold">{c.label}</h3>
                <p className="mt-2 text-sm text-muted">
                  Typical {formatCount(outcome?.typical)} {unit}
                </p>
                <p className="text-sm text-muted">
                  Likely range {formatCount(outcome?.low)} to {formatCount(outcome?.high)} {unit}
                </p>
                <p className="text-sm text-muted">Falls short {in100(outcome?.chanceShort)}</p>
                <SentenceSlot hint={`one sentence on ${c.label}`} />
              </article>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-muted">
          The recommended option comes out ahead in {in100(answer.chanceActionBeatsOther)} runs.
        </p>
        <SentenceSlot hint="how often the chosen option beats the other" />
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Past days</h2>
        <SentenceSlot hint="what the past days show" />
        <div className="mt-4" data-capstone="all-data-chart" data-points={probe.history.length}>
          <HistoryChart history={probe.history} unit={unit} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">
          {runs.toLocaleString("en-US")} possible {periodName}s
        </h2>
        <SentenceSlot hint="how to read the two charts and the limit line" />
        <div className="mt-4" data-capstone="outcome-chart">
          <OutcomeChart
            candidates={probe.candidates}
            results={results}
            atLeast={probe.limit.atLeast}
            unit={unit}
            chosenId={answer.action}
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">The recipe</h2>
        <SentenceSlot hint="how the recipe turns past days into a quarter" />
        <div className="mt-4" data-capstone="dag" data-nodes={probe.dag.nodes.length}>
          <RecipeDag probe={probe} chosenId={answer.action} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">How sure</h2>
        <p data-capstone="uncertainty" className="mt-3 max-w-prose">
          In 90 of 100 runs, {chosenCandidate?.label ?? answer.action} lands between {formatCount(chosen?.low)} and{" "}
          {formatCount(chosen?.high)} {unit}, and {otherCandidate?.label ?? "the other option"} lands between{" "}
          {formatCount(other?.low)} and {formatCount(other?.high)}. {chosenCandidate?.label ?? answer.action} is ahead
          in the same run {Math.round(answer.chanceActionBeatsOther * 100)} of 100 times.
          {thinnest
            ? ` The thinnest record behind these runs is ${thinnest.basedOn} past days: ${shortLabel(thinnest.plain)}.`
            : ""}
        </p>
      </section>
    </main>
  );
}

function SentenceSlot({ hint }: { hint: string }) {
  return (
    <p className="mt-3 rounded-lg border border-dashed border-line bg-surface px-3 py-2 text-sm text-muted">
      [Your sentence: {hint}]
    </p>
  );
}

function formatCount(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("en-US");
}

function in100(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${Math.round(value * 100)} in 100`;
}

function OutcomeChart({
  candidates,
  results,
  atLeast,
  unit,
  chosenId,
}: {
  candidates: { id: string; label: string }[];
  results: Record<string, number[]>;
  atLeast: number;
  unit: string;
  chosenId: string;
}) {
  const series = candidates.map((c) => results[c.id] ?? []);
  const flat = series.flat();
  if (flat.length === 0) return null;

  const bins = 36;
  const rawMin = Math.min(...flat);
  const rawMax = Math.max(...flat);
  const slack = (rawMax - rawMin) * 0.04 || 1;
  const min = Math.min(rawMin, atLeast) - slack;
  const max = Math.max(rawMax, atLeast) + slack;
  const span = max - min || 1;

  const counts = series.map((values) => {
    const tally = Array.from({ length: bins }, () => 0);
    for (const value of values) {
      let index = Math.floor(((value - min) / span) * bins);
      if (index < 0) index = 0;
      if (index >= bins) index = bins - 1;
      tally[index] += 1;
    }
    return tally;
  });
  const yMax = Math.max(1, ...counts.flat());

  const width = 720;
  const panelH = 128;
  const gap = 36;
  const plotX = 44;
  const plotW = width - plotX - 16;
  const top = 36;
  const height = top + candidates.length * panelH + (candidates.length - 1) * gap + 36;
  const xOf = (value: number) => plotX + ((value - min) / span) * plotW;
  const limitX = xOf(atLeast);
  const limitLabel = `${atLeast.toLocaleString("en-US")}${unit ? ` ${unit}` : ""}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Both options across ${flat.length / candidates.length} runs, with a line at ${limitLabel}`}
      className="h-auto w-full"
    >
      <line x1={limitX} y1={top - 8} x2={limitX} y2={height - 28} stroke="var(--ink)" strokeDasharray="4 3" />
      <text
        x={limitX}
        y={16}
        textAnchor={limitX > width - 140 ? "end" : limitX < 140 ? "start" : "middle"}
        fill="var(--ink)"
        fontSize="13"
      >
        {limitLabel}
      </text>
      {candidates.map((candidate, seriesIndex) => {
        const panelTop = top + seriesIndex * (panelH + gap);
        const fill = candidate.id === chosenId ? "var(--accent)" : "var(--ink)";
        return (
          <g key={candidate.id}>
            <text x={plotX} y={panelTop + 14} fill="var(--ink)" fontSize="14" fontWeight="700">
              {candidate.label}
            </text>
            {counts[seriesIndex].map((count, bin) => {
              const barH = (count / yMax) * (panelH - 28);
              const barW = Math.max(1, plotW / bins - 1.5);
              const x = plotX + (bin / bins) * plotW;
              const y = panelTop + panelH - barH;
              return <rect key={bin} x={x} y={y} width={barW} height={barH} fill={fill} opacity={0.8} />;
            })}
          </g>
        );
      })}
      {[rawMin, atLeast, rawMax].map((tick) => (
        <text key={tick} x={xOf(tick)} y={height - 8} textAnchor="middle" fill="var(--muted)" fontSize="12">
          {Math.round(tick).toLocaleString("en-US")}
        </text>
      ))}
    </svg>
  );
}

function HistoryChart({ history, unit }: { history: Row[]; unit: string }) {
  const groups = historyGroups(history);
  const values = groups.flatMap((group) => group.values);
  if (values.length === 0) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 720;
  const height = 340;
  const plotX = 48;
  const plotY = 28;
  const plotW = width - plotX - 12;
  const plotH = 230;
  const laneW = plotW / groups.length;
  const yOf = (value: number) => plotY + plotH - ((value - min) / span) * plotH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Every past day" className="h-auto w-full">
      {[min, (min + max) / 2, max].map((tick) => (
        <g key={tick}>
          <line
            x1={plotX}
            x2={width - 12}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke="var(--line)"
          />
          <text x={plotX - 8} y={yOf(tick) + 4} textAnchor="end" fill="var(--muted)" fontSize="11">
            {Math.round(tick).toLocaleString("en-US")}
          </text>
        </g>
      ))}
      <text x={14} y={plotY + plotH / 2} fill="var(--muted)" fontSize="11" transform={`rotate(-90 14 ${plotY + plotH / 2})`}>
        {unit || "value"}
      </text>
      {groups.map((group, groupIndex) => {
        const left = plotX + groupIndex * laneW;
        return (
          <g key={group.label}>
            {group.values.map((value, index) => {
              const cx = left + ((index + 0.5) / group.values.length) * (laneW - 16) + 8;
              return (
                <circle
                  key={`${group.label}-${index}`}
                  cx={cx}
                  cy={yOf(value)}
                  r={3.5}
                  fill={groupIndex % 2 === 0 ? "var(--accent)" : "var(--ink)"}
                  opacity={0.8}
                />
              );
            })}
            {wrapLabel(group.label, 16).map((line, lineIndex) => (
              <text
                key={line}
                x={left + laneW / 2}
                y={plotY + plotH + 28 + lineIndex * 14}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize="12"
              >
                {line}
              </text>
            ))}
            <text
              x={left + laneW / 2}
              y={plotY + plotH + 28 + wrapLabel(group.label, 16).length * 14 + 4}
              textAnchor="middle"
              fill="var(--muted)"
              fontSize="11"
            >
              {group.values.length}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function historyGroups(rows: Row[]): { label: string; values: number[] }[] {
  if (rows.length === 0) return [];
  const sample = rows[0];
  if ("shop" in sample && "patrick" in sample && "cars" in sample) {
    const defs = [
      { shop: 1, patrick: 1, label: "Shop 1 with Patrick" },
      { shop: 1, patrick: 0, label: "Shop 1 without Patrick" },
      { shop: 2, patrick: 1, label: "Shop 2 with Patrick" },
      { shop: 2, patrick: 0, label: "Shop 2 without Patrick" },
    ];
    const groups = defs.map((def) => ({
      label: def.label,
      values: rows
        .filter((row) => Number(row.shop) === def.shop && Number(row.patrick) === def.patrick)
        .map((row) => Number(row.cars)),
    }));
    const placed = groups.reduce((sum, group) => sum + group.values.length, 0);
    if (placed < rows.length) {
      groups.push({
        label: "Other days",
        values: rows
          .filter((row) => !defs.some((def) => Number(row.shop) === def.shop && Number(row.patrick) === def.patrick))
          .map((row) => Number(row.cars)),
      });
    }
    return groups.filter((group) => group.values.length > 0);
  }

  const keys = Object.keys(sample);
  const numericKeys = keys.filter((key) => rows.every((row) => typeof row[key] === "number"));
  const measure =
    numericKeys
      .map((key) => ({ key, distinct: new Set(rows.map((row) => row[key])).size }))
      .sort((a, b) => b.distinct - a.distinct)[0]?.key ?? numericKeys[0];
  if (!measure) return [];
  const categories = keys.filter((key) => key !== measure);
  const grouped = new Map<string, number[]>();
  for (const row of rows) {
    const label = categories.map((key) => `${key} ${row[key]}`).join(", ") || measure;
    const list = grouped.get(label) ?? [];
    list.push(Number(row[measure]));
    grouped.set(label, list);
  }
  return [...grouped.entries()].map(([label, values]) => ({ label, values }));
}

function RecipeDag({ probe, chosenId }: { probe: CapstoneProbe; chosenId: string }) {
  const layout = layoutDag(probe);
  const boxW = 168;
  const boxH = 100;
  const gapX = 14;
  const gapY = 48;
  const padX = 8;
  const padY = 8;
  const columns = Math.max(1, ...layout.rows.map((row) => row.length));
  const width = padX * 2 + columns * boxW + (columns - 1) * gapX;
  const height = padY * 2 + layout.rows.length * boxH + (layout.rows.length - 1) * gapY;

  const pos = new Map<string, { x: number; y: number; n: number }>();
  const mid = layout.rows[1] ?? [];
  mid.forEach((node, index) => {
    pos.set(node.id, { x: padX + index * (boxW + gapX), y: padY + (boxH + gapY), n: 0 });
  });

  const once = layout.rows[0] ?? [];
  once.forEach((node) => {
    const child = layout.childOf.get(node.id);
    const childPos = child ? pos.get(child) : undefined;
    const index = once.indexOf(node);
    pos.set(node.id, {
      x: childPos?.x ?? padX + index * (boxW + gapX),
      y: padY,
      n: 0,
    });
  });

  const results = layout.rows[2] ?? [];
  results.forEach((node) => {
    const parents = layout.parentsOf.get(node.id) ?? [];
    const parentXs = parents.map((id) => pos.get(id)?.x).filter((x): x is number => x !== undefined);
    const center =
      parentXs.length > 0
        ? (Math.min(...parentXs) + Math.max(...parentXs) + boxW) / 2
        : padX + boxW / 2;
    pos.set(node.id, {
      x: center - boxW / 2,
      y: padY + 2 * (boxH + gapY),
      n: 0,
    });
  });

  const numbered = [...(layout.rows[0] ?? []), ...(layout.rows[1] ?? []), ...(layout.rows[2] ?? [])];
  numbered.forEach((node, index) => {
    const place = pos.get(node.id);
    if (place) place.n = index + 1;
  });

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="The recipe" className="h-auto w-full">
        <defs>
          <marker id="capstone-dag-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0,0 L7,3 L0,6 Z" fill="var(--ink)" />
          </marker>
        </defs>
        {probe.dag.edges.map(([from, to]) => {
          const a = pos.get(from);
          const b = pos.get(to);
          if (!a || !b || a.y >= b.y) return null;
          return (
            <line
              key={`${from}-${to}`}
              x1={a.x + boxW / 2}
              y1={a.y + boxH}
              x2={b.x + boxW / 2}
              y2={b.y}
              stroke="var(--ink)"
              strokeWidth="1.25"
              markerEnd="url(#capstone-dag-arrow)"
            />
          );
        })}
        {numbered.map((node) => {
          const place = pos.get(node.id);
          if (!place) return null;
          const lines = wrapLabel(shortLabel(node.plain), 24);
          const picked = node.option === chosenId;
          return (
            <g key={node.id}>
              <rect
                x={place.x}
                y={place.y}
                width={boxW}
                height={boxH}
                rx="8"
                fill="var(--surface)"
                stroke={picked ? "var(--accent)" : "var(--line)"}
                strokeWidth={picked ? 2 : 1}
              />
              <text x={place.x + 10} y={place.y + 16} fill="var(--accent)" fontSize="12" fontWeight="700">
                {place.n}
              </text>
              {lines.map((line, lineIndex) => (
                <text
                  key={line}
                  x={place.x + boxW / 2}
                y={place.y + 36 + lineIndex * 14}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize="10.5"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
        {numbered.map((node) => (
          <li key={node.id}>{node.plain}</li>
        ))}
      </ol>
    </div>
  );
}

function shortLabel(plain: string): string {
  const sentence = plain.split(/(?<=\.)\s/)[0] ?? plain;
  return sentence.replace(/\.$/, "");
}

function wrapLabel(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function layoutDag(probe: CapstoneProbe): {
  rows: DagNode[][];
  parentsOf: Map<string, string[]>;
  childOf: Map<string, string>;
} {
  const byId = new Map(probe.dag.nodes.map((node) => [node.id, node]));
  const parentsOf = new Map<string, string[]>(probe.dag.nodes.map((node) => [node.id, []]));
  const childOf = new Map<string, string>();
  for (const [from, to] of probe.dag.edges) {
    parentsOf.get(to)?.push(from);
    if (!childOf.has(from)) childOf.set(from, to);
  }

  const once = probe.dag.nodes.filter((node) => node.repeat === "once");
  const mid = probe.dag.nodes.filter((node) => node.repeat === "daily" || node.repeat === "weekly");
  const result = probe.dag.nodes.filter((node) => node.repeat === "result");
  const resultOrder = [...result].sort((a, b) => {
    const ai = probe.candidates.findIndex((c) => c.id === a.option);
    const bi = probe.candidates.findIndex((c) => c.id === b.option);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });

  const midOrder: DagNode[] = [];
  const usedMid = new Set<string>();
  for (const node of resultOrder) {
    for (const parentId of parentsOf.get(node.id) ?? []) {
      const parent = byId.get(parentId);
      if (!parent || usedMid.has(parent.id)) continue;
      if (parent.repeat !== "daily" && parent.repeat !== "weekly") continue;
      midOrder.push(parent);
      usedMid.add(parent.id);
    }
  }
  for (const node of mid) {
    if (!usedMid.has(node.id)) midOrder.push(node);
  }

  const onceOrder: DagNode[] = [];
  const usedOnce = new Set<string>();
  for (const node of midOrder) {
    for (const parentId of parentsOf.get(node.id) ?? []) {
      const parent = byId.get(parentId);
      if (!parent || parent.repeat !== "once" || usedOnce.has(parent.id)) continue;
      onceOrder.push(parent);
      usedOnce.add(parent.id);
    }
  }
  for (const node of once) {
    if (!usedOnce.has(node.id)) onceOrder.push(node);
  }

  return { rows: [onceOrder, midOrder, resultOrder], parentsOf, childOf };
}

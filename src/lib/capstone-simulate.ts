import { RUNS, draw, seededRandom, type CapstoneProbe } from "@/lib/capstone-helpers";

export function simulateRun(probe: CapstoneProbe, rand: () => number): Record<string, number> | null {
  const period = Number(probe.scenario.params.periodLength);

  // --- OPTION A: STAFFING (Patrick's shops) ---
  if (probe.domain === "staffing") {
    const avg1With = draw(probe, rand, "avg-shop-1-with");
    const avg1Without = draw(probe, rand, "avg-shop-1-without");
    const avg2With = draw(probe, rand, "avg-shop-2-with");
    const avg2Without = draw(probe, rand, "avg-shop-2-without");

    let total1 = 0;
    let total2 = 0;
    for (let d = 0; d < period; d++) {
      total1 += draw(probe, rand, "cars-shop-1-with", avg1With) + draw(probe, rand, "cars-shop-2-without", avg2Without);
      total2 += draw(probe, rand, "cars-shop-2-with", avg2With) + draw(probe, rand, "cars-shop-1-without", avg1Without);
    }
    return { "shop-1": total1, "shop-2": total2 };
  }

  // --- OPTION B: INVENTORY (Bakery) ---
  // Note: Check exact node IDs in your my-problem.json if using inventory/pricing/channels
  if (probe.domain === "inventory") {
    const onceNode = probe.dag.nodes.find((n) => n.repeat === "once")!;
    const dailyNode = probe.dag.nodes.find((n) => n.repeat === "daily")!;
    const avgDemand = draw(probe, rand, onceNode.id);
    const salePrice = Number(probe.scenario.params.salePrice ?? probe.scenario.params.price);
    const leftoverValue = Number(probe.scenario.params.leftoverValue ?? probe.scenario.params.salvageValue ?? 0);
    const bakeCost = Number(probe.scenario.params.bakeCost ?? probe.scenario.params.unitCost);

    const out: Record<string, number> = {};
    for (const c of probe.candidates) out[c.id] = 0;

    for (let d = 0; d < period; d++) {
      const demand = draw(probe, rand, dailyNode.id, avgDemand);
      for (const c of probe.candidates) {
        const q = Number(c.id.replace("qty-", ""));
        const sold = Math.min(demand, q);
        const leftover = Math.max(0, q - demand);
        out[c.id] += sold * salePrice + leftover * leftoverValue - q * bakeCost;
      }
    }
    return out;
  }

  // --- OPTION C: PRICING (SaaS) ---
  if (probe.domain === "pricing") {
    const unitCost = Number(probe.scenario.params.unitCost);
    const out: Record<string, number> = {};
    for (const c of probe.candidates) {
      const price = Number(c.id.replace("price-", ""));
      const onceNode = probe.dag.nodes.find((n) => n.repeat === "once" && n.id.includes(String(price)))!;
      const dailyNode = probe.dag.nodes.find((n) => n.repeat === "daily" && n.id.includes(String(price)))!;
      const avgSignups = draw(probe, rand, onceNode.id);
      let totalSignups = 0;
      for (let d = 0; d < period; d++) {
        totalSignups += draw(probe, rand, dailyNode.id, avgSignups);
      }
      out[c.id] = totalSignups * (price - unitCost);
    }
    return out;
  }

  // --- OPTION D: CHANNELS (Marketing) ---
  const extraBudget = Number(probe.scenario.params.extraBudget);
  const out: Record<string, number> = {};
  for (const c of probe.candidates) {
    const ch = c.id.replace("channel-", "");
    const onceNode = probe.dag.nodes.find((n) => n.repeat === "once" && n.id.includes(ch))!;
    const weeklyNode = probe.dag.nodes.find((n) => n.repeat === "weekly" && n.id.includes(ch))!;
    const avgGain = draw(probe, rand, onceNode.id);
    let netGain = 0;
    for (let w = 0; w < period; w++) {
      netGain += draw(probe, rand, weeklyNode.id, avgGain) - extraBudget;
    }
    out[c.id] = netGain;
  }
  return out;
}

export function simulateAll(probe: CapstoneProbe): Record<string, number[]> | null {
  const rand = seededRandom(probe.probeId);
  const results: Record<string, number[]> = {};
  for (const c of probe.candidates) results[c.id] = [];
  for (let i = 0; i < RUNS; i++) {
    const run = simulateRun(probe, rand);
    if (run === null) return null;
    for (const c of probe.candidates) {
      const v = run[c.id];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        throw new Error(`simulateRun() gave no number for ${c.id} (Step 4b of the build guide)`);
      }
      results[c.id].push(v);
    }
  }
  return results;
}

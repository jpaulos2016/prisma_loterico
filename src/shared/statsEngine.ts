import { BRAZILIAN_MONTHS, QUADRANT_META } from './modalities';
import type {
  ConsecutiveBlock,
  CycleAnalysis,
  EvenOddBucket,
  LotteryDraw,
  ModalityConfig,
  NumberStat,
  ParsedDrawInput,
  QuadrantCode,
  QuadrantSummary,
  SliceAnalysis,
  StatisticalAnalysis,
  SuggestedGame,
} from './types';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatNumbers(nums: number[]): string {
  return nums.map(pad2).join(' - ');
}

export function combinationKey(nums: number[]): string {
  return [...nums].sort((a, b) => a - b).join('-');
}

export function extractConsecutiveInfo(sortedNums: number[]): {
  pairs: number;
  maxRun: number;
  blocks: number[][];
} {
  const sorted = [...sortedNums].sort((a, b) => a - b);
  let pairs = 0;
  let maxRun = sorted.length > 0 ? 1 : 0;
  const blocks: number[][] = [];
  let current: number[] = sorted.length > 0 ? [sorted[0]] : [];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      pairs++;
      current.push(sorted[i]);
    } else {
      if (current.length >= 2) {
        blocks.push(current);
      }
      if (current.length > maxRun) {
        maxRun = current.length;
      }
      current = [sorted[i]];
    }
  }
  if (current.length >= 2) {
    blocks.push(current);
  }
  if (current.length > maxRun) {
    maxRun = current.length;
  }

  return { pairs, maxRun, blocks };
}

function getAllSequencesForDraw(draw: LotteryDraw, modality: ModalityConfig): number[][] {
  if (modality.hasSecondDraw && draw.secondDrawNumbers && draw.secondDrawNumbers.length > 0) {
    return [draw.numbers, draw.secondDrawNumbers];
  }
  return [draw.numbers];
}

function partitionQuadrants(
  totalNumbers: number,
  sortedStats: Array<{ number: number; frequency: number }>,
): Record<number, QuadrantCode> {
  const map: Record<number, QuadrantCode> = {};
  const qSizeBase = Math.floor(totalNumbers / 4);
  const remainder = totalNumbers % 4;
  // Distribute remainder to Q1, Q2, Q3 sequentially so every number gets a quadrant
  const cut1 = qSizeBase + (remainder > 0 ? 1 : 0);
  const cut2 = cut1 + qSizeBase + (remainder > 1 ? 1 : 0);
  const cut3 = cut2 + qSizeBase + (remainder > 2 ? 1 : 0);

  sortedStats.forEach((item, index) => {
    if (index < cut1) map[item.number] = 'Q1';
    else if (index < cut2) map[item.number] = 'Q2';
    else if (index < cut3) map[item.number] = 'Q3';
    else map[item.number] = 'Q4';
  });

  return map;
}

function buildEvenOddDistribution(sequences: number[][]): {
  evenAvg: number;
  oddAvg: number;
  buckets: EvenOddBucket[];
} {
  if (sequences.length === 0) {
    return { evenAvg: 0, oddAvg: 0, buckets: [] };
  }

  const counts = new Map<string, { even: number; odd: number; count: number }>();
  let totalEven = 0;
  let totalOdd = 0;

  for (const seq of sequences) {
    const even = seq.filter((n) => n % 2 === 0).length;
    const odd = seq.length - even;
    totalEven += even;
    totalOdd += odd;
    const key = `${even}-${odd}`;
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { even, odd, count: 1 });
  }

  const buckets: EvenOddBucket[] = Array.from(counts.values())
    .sort((a, b) => a.odd - b.odd)
    .map((item) => ({
      even: item.even,
      odd: item.odd,
      label: `${item.odd}I/${item.even}P`,
      count: item.count,
      percentage: Number(((item.count / sequences.length) * 100).toFixed(1)),
    }));

  return {
    evenAvg: Number((totalEven / sequences.length).toFixed(2)),
    oddAvg: Number((totalOdd / sequences.length).toFixed(2)),
    buckets,
  };
}

function analyzeSlice(
  draws: LotteryDraw[],
  modality: ModalityConfig,
  quadrantMap: Record<number, QuadrantCode>,
): SliceAnalysis {
  const allSequences: number[][] = [];
  const freqMap = new Map<number, number>();
  for (let n = 1; n <= modality.totalNumbers; n++) {
    freqMap.set(n, 0);
  }

  const quadrantDistribution: Record<QuadrantCode, number> = {
    Q1: 0,
    Q2: 0,
    Q3: 0,
    Q4: 0,
  };

  let totalConsecutivePairs = 0;
  let totalMaxRun = 0;
  const consecutiveBlocks: ConsecutiveBlock[] = [];

  for (const draw of draws) {
    const seqs = getAllSequencesForDraw(draw, modality);
    for (const seq of seqs) {
      allSequences.push(seq);
      for (const n of seq) {
        freqMap.set(n, (freqMap.get(n) ?? 0) + 1);
        const q = quadrantMap[n];
        if (q) quadrantDistribution[q] += 1;
      }
      const cInfo = extractConsecutiveInfo(seq);
      totalConsecutivePairs += cInfo.pairs;
      totalMaxRun += cInfo.maxRun;
      for (const block of cInfo.blocks) {
        if (block.length >= (modality.drawSize >= 10 ? 3 : 2)) {
          consecutiveBlocks.push({
            sequence: block,
            formatted: block.map(pad2).join('-'),
            length: block.length,
            contestNumber: draw.contestNumber,
          });
        }
      }
    }
  }

  const ranking = Array.from(freqMap.entries()).map(([number, count]) => ({
    number,
    count,
  }));

  const mostDrawn = [...ranking]
    .sort((a, b) => b.count - a.count || a.number - b.number)
    .slice(0, Math.min(10, modality.totalNumbers));

  const leastDrawn = [...ranking]
    .sort((a, b) => a.count - b.count || a.number - b.number)
    .slice(0, Math.min(10, modality.totalNumbers));

  const evenOdd = buildEvenOddDistribution(allSequences);
  const seqCount = allSequences.length || 1;

  return {
    drawCount: draws.length,
    contestNumbers: draws.map((d) => d.contestNumber),
    mostDrawn,
    leastDrawn,
    evenAvg: evenOdd.evenAvg,
    oddAvg: evenOdd.oddAvg,
    evenOddDistribution: evenOdd.buckets,
    quadrantDistribution,
    quadrantAveragePerDraw: {
      Q1: Number((quadrantDistribution.Q1 / seqCount).toFixed(2)),
      Q2: Number((quadrantDistribution.Q2 / seqCount).toFixed(2)),
      Q3: Number((quadrantDistribution.Q3 / seqCount).toFixed(2)),
      Q4: Number((quadrantDistribution.Q4 / seqCount).toFixed(2)),
    },
    avgConsecutiveCount: Number((totalConsecutivePairs / seqCount).toFixed(2)),
    maxConsecutiveRunAvg: Number((totalMaxRun / seqCount).toFixed(2)),
    consecutiveBlocks: consecutiveBlocks.slice(0, 16),
  };
}

function analyzeCycle(
  drawsAsc: LotteryDraw[],
  modality: ModalityConfig,
): CycleAnalysis {
  const seen = new Set<number>();
  let completedCycles = 0;
  let cycleStartContest: number | null = drawsAsc.length > 0 ? drawsAsc[0].contestNumber : null;
  let drawsInCurrentCycle = 0;
  let isJustClosed = false;

  for (const draw of drawsAsc) {
    if (seen.size === 0) {
      cycleStartContest = draw.contestNumber;
      drawsInCurrentCycle = 0;
    }
    drawsInCurrentCycle += 1;
    const seqs = getAllSequencesForDraw(draw, modality);
    for (const seq of seqs) {
      for (const n of seq) {
        if (n >= 1 && n <= modality.totalNumbers) {
          seen.add(n);
        }
      }
    }
    if (seen.size >= modality.totalNumbers) {
      completedCycles += 1;
      isJustClosed = true;
      seen.clear();
    } else {
      isJustClosed = false;
    }
  }

  const drawnInCurrentCycle = Array.from(seen).sort((a, b) => a - b);
  const missingNumbers: number[] = [];
  for (let n = 1; n <= modality.totalNumbers; n++) {
    if (!seen.has(n)) {
      missingNumbers.push(n);
    }
  }

  const progressPercentage = isJustClosed
    ? 100
    : Number(((drawnInCurrentCycle.length / modality.totalNumbers) * 100).toFixed(1));

  return {
    currentCycleNumber: completedCycles + 1,
    completedCycles,
    cycleStartContest: isJustClosed ? null : cycleStartContest,
    drawnInCurrentCycle,
    missingNumbers: isJustClosed ? [] : missingNumbers,
    progressPercentage,
    drawsInCurrentCycle: isJustClosed ? 0 : drawsInCurrentCycle,
    isJustClosed,
  };
}

export function runStatisticalAnalysis(
  draws: LotteryDraw[],
  modality: ModalityConfig,
): StatisticalAnalysis {
  const sortedAsc = [...draws].sort((a, b) => a.contestNumber - b.contestNumber);
  const sortedDesc = [...sortedAsc].reverse();

  const freqMap = new Map<number, number>();
  const lastSeenMap = new Map<number, number | null>();
  for (let n = 1; n <= modality.totalNumbers; n++) {
    freqMap.set(n, 0);
    lastSeenMap.set(n, null);
  }

  const allSequences: number[][] = [];
  let totalConsecutivePairs = 0;
  const blockLengthCounts = new Map<number, number>();

  for (const draw of sortedAsc) {
    const seqs = getAllSequencesForDraw(draw, modality);
    for (const seq of seqs) {
      allSequences.push(seq);
      for (const n of seq) {
        if (n >= 1 && n <= modality.totalNumbers) {
          freqMap.set(n, (freqMap.get(n) ?? 0) + 1);
          lastSeenMap.set(n, draw.contestNumber);
        }
      }
      const cInfo = extractConsecutiveInfo(seq);
      totalConsecutivePairs += cInfo.pairs;
      for (const block of cInfo.blocks) {
        blockLengthCounts.set(block.length, (blockLengthCounts.get(block.length) ?? 0) + 1);
      }
    }
  }

  const latestContest = sortedDesc[0]?.contestNumber ?? null;
  const oldestContest = sortedAsc[0]?.contestNumber ?? null;
  const totalDraws = sortedAsc.length;
  const totalSeqs = allSequences.length;

  // Sort by frequency desc, then number asc to assign Q1..Q4
  const rankingForQuadrants = Array.from({ length: modality.totalNumbers }, (_, idx) => {
    const number = idx + 1;
    return {
      number,
      frequency: freqMap.get(number) ?? 0,
    };
  }).sort((a, b) => b.frequency - a.frequency || a.number - b.number);

  const quadrantMap = partitionQuadrants(modality.totalNumbers, rankingForQuadrants);

  const last10Draws = sortedDesc.slice(0, 10);
  const last10WinnersDraws = sortedDesc.filter((d) => d.hasWinner).slice(0, 10);

  const last10Analysis = analyzeSlice(last10Draws, modality, quadrantMap);
  const last10WinnersAnalysis = analyzeSlice(last10WinnersDraws, modality, quadrantMap);

  const last10FreqMap = new Map<number, number>();
  const winners10FreqMap = new Map<number, number>();
  for (const draw of last10Draws) {
    for (const seq of getAllSequencesForDraw(draw, modality)) {
      for (const n of seq) last10FreqMap.set(n, (last10FreqMap.get(n) ?? 0) + 1);
    }
  }
  for (const draw of last10WinnersDraws) {
    for (const seq of getAllSequencesForDraw(draw, modality)) {
      for (const n of seq) winners10FreqMap.set(n, (winners10FreqMap.get(n) ?? 0) + 1);
    }
  }

  // Delay calculation in draw count from most recent draw
  const delayMap = new Map<number, number>();
  for (let n = 1; n <= modality.totalNumbers; n++) {
    let delay = 0;
    for (const draw of sortedDesc) {
      const seqs = getAllSequencesForDraw(draw, modality);
      const found = seqs.some((s) => s.includes(n));
      if (found) break;
      delay += 1;
    }
    delayMap.set(n, delay);
  }

  const numberStats: NumberStat[] = Array.from({ length: modality.totalNumbers }, (_, idx) => {
    const number = idx + 1;
    const frequency = freqMap.get(number) ?? 0;
    return {
      number,
      frequency,
      percentage: totalSeqs > 0 ? Number(((frequency / totalSeqs) * 100).toFixed(1)) : 0,
      quadrant: quadrantMap[number] ?? 'Q4',
      last10Frequency: last10FreqMap.get(number) ?? 0,
      winners10Frequency: winners10FreqMap.get(number) ?? 0,
      lastSeenContest: lastSeenMap.get(number) ?? null,
      delay: delayMap.get(number) ?? 0,
    };
  });

  const quadrants: QuadrantSummary[] = (['Q1', 'Q2', 'Q3', 'Q4'] as QuadrantCode[]).map((code) => {
    const members = numberStats
      .filter((s) => s.quadrant === code)
      .sort((a, b) => b.frequency - a.frequency || a.number - b.number);
    const totalOccurrences = members.reduce((sum, m) => sum + m.frequency, 0);
    return {
      code,
      label: QUADRANT_META[code].label,
      description: QUADRANT_META[code].description,
      numbers: members.map((m) => m.number).sort((a, b) => a - b),
      totalOccurrences,
      avgFrequency: members.length > 0 ? Number((totalOccurrences / members.length).toFixed(2)) : 0,
    };
  });

  const overallEvenOdd = buildEvenOddDistribution(allSequences);
  const cycle = analyzeCycle(sortedAsc, modality);

  const commonBlocks = Array.from(blockLengthCounts.entries())
    .map(([length, count]) => ({ length, count }))
    .sort((a, b) => a.length - b.length);

  return {
    modality,
    totalDraws,
    totalWinningDraws: sortedAsc.filter((d) => d.hasWinner).length,
    latestContest,
    oldestContest,
    overallEvenAvg: overallEvenOdd.evenAvg,
    overallOddAvg: overallEvenOdd.oddAvg,
    evenOddDistribution: overallEvenOdd.buckets,
    numberStats,
    quadrants,
    last10Analysis,
    last10WinnersAnalysis,
    cycle,
    consecutivePatterns: {
      avgPairsPerDraw: totalSeqs > 0 ? Number((totalConsecutivePairs / totalSeqs).toFixed(2)) : 0,
      commonBlocks,
      recentWinnerBlocks: last10WinnersAnalysis.consecutiveBlocks,
    },
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandomDistinct(pool: number[], count: number, exclude: Set<number>): number[] {
  const available = shuffle(pool.filter((n) => !exclude.has(n)));
  return available.slice(0, Math.max(0, count));
}

function computeQuadrantCounts(nums: number[], qMap: Record<number, QuadrantCode>): Record<QuadrantCode, number> {
  const counts: Record<QuadrantCode, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
  for (const n of nums) {
    const q = qMap[n];
    if (q) counts[q] += 1;
  }
  return counts;
}

function distributeTargets(total: number, weights: [number, number, number, number]): [number, number, number, number] {
  const sumW = weights.reduce((a, b) => a + b, 0) || 4;
  const raw = weights.map((w) => (w / sumW) * total);
  const base = raw.map((v) => Math.floor(v));
  let remainder = total - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  let idx = 0;
  while (remainder > 0) {
    base[order[idx % 4].i] += 1;
    remainder -= 1;
    idx += 1;
  }
  return [base[0], base[1], base[2], base[3]];
}

export function generateSuggestedGames(
  draws: LotteryDraw[],
  analysis: StatisticalAnalysis,
  betSize?: number,
): SuggestedGame[] {
  const modality = analysis.modality;
  const targetSize = Math.min(
    modality.maxBetSize,
    Math.max(modality.minBetSize, betSize ?? modality.drawSize),
  );

  // Build exact history lookup set for mandatory anti-repetition validation
  const historySet = new Set<string>();
  for (const draw of draws) {
    historySet.add(combinationKey(draw.numbers));
    if (draw.secondDrawNumbers && draw.secondDrawNumbers.length > 0) {
      historySet.add(combinationKey(draw.secondDrawNumbers));
    }
  }
  const generatedSet = new Set<string>();

  const qMap: Record<number, QuadrantCode> = {};
  for (const s of analysis.numberStats) {
    qMap[s.number] = s.quadrant;
  }

  const qPools: Record<QuadrantCode, number[]> = {
    Q1: analysis.quadrants.find((q) => q.code === 'Q1')?.numbers ?? [],
    Q2: analysis.quadrants.find((q) => q.code === 'Q2')?.numbers ?? [],
    Q3: analysis.quadrants.find((q) => q.code === 'Q3')?.numbers ?? [],
    Q4: analysis.quadrants.find((q) => q.code === 'Q4')?.numbers ?? [],
  };

  const allNumbers = Array.from({ length: modality.totalNumbers }, (_, i) => i + 1);
  const cycleMissing = analysis.cycle.missingNumbers;

  // Determine target odd count from last 10 winners (or overall if no winners yet)
  const refOddAvg =
    analysis.last10WinnersAnalysis.drawCount > 0
      ? (analysis.last10WinnersAnalysis.oddAvg / modality.drawSize) * targetSize
      : (analysis.overallOddAvg / modality.drawSize) * targetSize;
  const targetOddCenter =
    draws.length > 0 ? Math.round(refOddAvg) : Math.ceil(targetSize / 2);

  // Target consecutive pairs scaled to bet size
  const refConsec =
    analysis.last10WinnersAnalysis.drawCount > 0
      ? analysis.last10WinnersAnalysis.avgConsecutiveCount
      : analysis.consecutivePatterns.avgPairsPerDraw;
  const maxAllowedConsec =
    targetSize >= 15
      ? Math.max(Math.round(refConsec) + 2, 10)
      : targetSize >= 7
        ? Math.max(Math.round(refConsec) + 2, 3)
        : Math.max(Math.round(refConsec) + 1, 2);

  // Group A profiles: weighted around Q1..Q4 and winning patterns
  const wAvg = analysis.last10WinnersAnalysis.quadrantAveragePerDraw;
  const groupAProfiles: Array<{ title: string; weights: [number, number, number, number] }> = [
    {
      title: 'Espelho exato dos 10 últimos premiados (Q1–Q4)',
      weights: [
        Math.max(1, wAvg.Q1 || 1),
        Math.max(1, wAvg.Q2 || 1),
        Math.max(1, wAvg.Q3 || 1),
        Math.max(1, wAvg.Q4 || 1),
      ],
    },
    {
      title: 'Equilíbrio simétrico entre Q1, Q2, Q3 e Q4',
      weights: [1, 1, 1, 1],
    },
    {
      title: 'Ênfase em quentes e mornas altas com proteção em Q4',
      weights: [1.35, 1.15, 0.9, 0.6],
    },
    {
      title: 'Reequilíbrio térmico priorizando mornas e dezenas do ciclo',
      weights: [0.95, 1.1, 1.15, 0.95],
    },
  ];

  // Last 10 pools for Group B
  const last10Ranking = [...analysis.numberStats].sort(
    (a, b) => b.last10Frequency - a.last10Frequency || b.frequency - a.frequency || a.number - b.number,
  );
  const topHalfLast10 = last10Ranking.slice(0, Math.ceil(modality.totalNumbers / 2)).map((s) => s.number);
  const bottomHalfLast10 = last10Ranking.slice(Math.ceil(modality.totalNumbers / 2)).map((s) => s.number);

  const groupBProfiles: Array<{ title: string; hotRatio: number; includeCycle: boolean }> = [
    { title: 'Maioria das mais sorteadas nos últimos 10 concursos', hotRatio: 0.65, includeCycle: false },
    { title: 'Equilíbrio 50/50 entre quentes e frias dos últimos 10', hotRatio: 0.5, includeCycle: true },
    { title: 'Contra-tendência com foco nas menos sorteadas dos últimos 10', hotRatio: 0.35, includeCycle: true },
    { title: 'Mescla estratégica dos últimos 10 com reforço de ciclo', hotRatio: 0.58, includeCycle: true },
  ];

  function buildClovers(): number[] | undefined {
    if (!modality.hasClovers) return undefined;
    const total = modality.cloverTotal ?? 6;
    const size = modality.cloverDrawSize ?? 2;
    const pool = shuffle(Array.from({ length: total }, (_, i) => i + 1));
    return pool.slice(0, Math.min(size, total)).sort((a, b) => a - b);
  }

  function buildLuckyMonth(): string | undefined {
    if (!modality.hasLuckyMonth) return undefined;
    return BRAZILIAN_MONTHS[Math.floor(Math.random() * BRAZILIAN_MONTHS.length)];
  }

  function finalizeCandidate(
    candidate: number[],
    group: 'A' | 'B',
    label: string,
    groupTitle: string,
    strategyNote: string,
    attempts: number,
    verifiedUnique: boolean,
  ): SuggestedGame {
    const sorted = [...candidate].sort((a, b) => a - b);
    const evenCount = sorted.filter((n) => n % 2 === 0).length;
    const oddCount = sorted.length - evenCount;
    const cInfo = extractConsecutiveInfo(sorted);
    const cycleClosingIncluded = sorted.filter((n) => cycleMissing.includes(n));

    return {
      id: `${group}-${label}`,
      label,
      group,
      groupTitle,
      numbers: sorted,
      clovers: buildClovers(),
      luckyMonth: buildLuckyMonth(),
      evenCount,
      oddCount,
      quadrantCounts: computeQuadrantCounts(sorted, qMap),
      cycleClosingIncluded,
      consecutivePairs: cInfo.pairs,
      consecutiveBlocks: cInfo.blocks.map((b) => b.map(pad2).join('-')),
      attemptsToUnique: attempts,
      verifiedUnique,
      verificationMessage: verifiedUnique
        ? 'Combinação verificada: inédita no histórico'
        : 'Espaço amostral restrito: combinação mais distinta disponível',
      strategyNote,
    };
  }

  const results: SuggestedGame[] = [];

  // Generate Group A (4 games)
  for (let i = 0; i < 4; i++) {
    const profile = groupAProfiles[i];
    const [tQ1, tQ2, tQ3, tQ4] = distributeTargets(targetSize, profile.weights);
    let best: number[] = [];
    let attempts = 0;
    let verified = false;

    for (let attempt = 1; attempt <= 600; attempt++) {
      attempts = attempt;
      const chosen = new Set<number>();

      // Gently seed up to 2 cycle-missing numbers in profile 3/4 when available
      if (i >= 2 && cycleMissing.length > 0) {
        for (const m of shuffle(cycleMissing).slice(0, Math.min(2, targetSize, cycleMissing.length))) {
          chosen.add(m);
        }
      }

      const targets: Array<[QuadrantCode, number]> = [
        ['Q1', tQ1],
        ['Q2', tQ2],
        ['Q3', tQ3],
        ['Q4', tQ4],
      ];
      for (const [code, target] of targets) {
        const alreadyInQ = Array.from(chosen).filter((n) => qMap[n] === code).length;
        const need = Math.max(0, target - alreadyInQ);
        for (const n of pickRandomDistinct(qPools[code], need, chosen)) {
          if (chosen.size < targetSize) chosen.add(n);
        }
      }

      if (chosen.size < targetSize) {
        for (const n of pickRandomDistinct(allNumbers, targetSize - chosen.size, chosen)) {
          chosen.add(n);
        }
      }

      const arr = Array.from(chosen).sort((a, b) => a - b);
      const oddCount = arr.filter((n) => n % 2 !== 0).length;
      const cInfo = extractConsecutiveInfo(arr);
      const key = combinationKey(arr);

      best = arr;
      const isUnique = !historySet.has(key) && !generatedSet.has(key);
      const evenOddOk = Math.abs(oddCount - targetOddCenter) <= (attempt > 250 ? 2 : 1);
      const consecOk = attempt > 350 || cInfo.pairs <= maxAllowedConsec;

      if (isUnique && evenOddOk && consecOk) {
        generatedSet.add(key);
        verified = true;
        break;
      }
    }

    if (!verified) {
      const key = combinationKey(best);
      if (!historySet.has(key) && !generatedSet.has(key)) {
        generatedSet.add(key);
        verified = true;
      }
    }

    results.push(
      finalizeCandidate(
        best,
        'A',
        `A${i + 1}`,
        'Grupo A — Quadrantes (Q1–Q4) e Premiados',
        profile.title,
        attempts,
        verified,
      ),
    );
  }

  // Generate Group B (4 games)
  for (let i = 0; i < 4; i++) {
    const profile = groupBProfiles[i];
    const targetHot = Math.round(targetSize * profile.hotRatio);
    const targetCold = targetSize - targetHot;
    let best: number[] = [];
    let attempts = 0;
    let verified = false;

    for (let attempt = 1; attempt <= 600; attempt++) {
      attempts = attempt;
      const chosen = new Set<number>();

      if (profile.includeCycle && cycleMissing.length > 0) {
        const seedCount = Math.min(2, Math.max(1, Math.floor(targetSize * 0.2)), cycleMissing.length);
        for (const m of shuffle(cycleMissing).slice(0, seedCount)) {
          chosen.add(m);
        }
      }

      const hotCountAlready = Array.from(chosen).filter((n) => topHalfLast10.includes(n)).length;
      const needHot = Math.max(0, targetHot - hotCountAlready);
      for (const n of pickRandomDistinct(topHalfLast10, needHot, chosen)) {
        if (chosen.size < targetSize) chosen.add(n);
      }

      const coldCountAlready = Array.from(chosen).filter((n) => bottomHalfLast10.includes(n)).length;
      const needCold = Math.max(0, targetCold - coldCountAlready);
      for (const n of pickRandomDistinct(bottomHalfLast10, needCold, chosen)) {
        if (chosen.size < targetSize) chosen.add(n);
      }

      if (chosen.size < targetSize) {
        for (const n of pickRandomDistinct(allNumbers, targetSize - chosen.size, chosen)) {
          chosen.add(n);
        }
      }

      const arr = Array.from(chosen).sort((a, b) => a - b);
      const oddCount = arr.filter((n) => n % 2 !== 0).length;
      const cInfo = extractConsecutiveInfo(arr);
      const key = combinationKey(arr);

      best = arr;
      const isUnique = !historySet.has(key) && !generatedSet.has(key);
      const evenOddOk = Math.abs(oddCount - targetOddCenter) <= (attempt > 250 ? 2 : 1);
      const consecOk = attempt > 350 || cInfo.pairs <= maxAllowedConsec;

      if (isUnique && evenOddOk && consecOk) {
        generatedSet.add(key);
        verified = true;
        break;
      }
    }

    if (!verified) {
      const key = combinationKey(best);
      if (!historySet.has(key) && !generatedSet.has(key)) {
        generatedSet.add(key);
        verified = true;
      }
    }

    results.push(
      finalizeCandidate(
        best,
        'B',
        `B${i + 1}`,
        'Grupo B — Últimos 10 Concursos Sorteados',
        profile.title,
        attempts,
        verified,
      ),
    );
  }

  return results;
}

function normalizeDate(raw: string): string {
  const trimmed = raw.trim();
  // DD/MM/YYYY -> YYYY-MM-DD
  const brMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${pad2(Number(brMatch[2]))}-${pad2(Number(brMatch[1]))}`;
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function parseWinnerToken(token: string | undefined): boolean | null {
  if (!token) return null;
  const v = token.trim().toLowerCase();
  if (['sim', 's', 'true', '1', 'ganhou', 'premiado', 'ganhador', 'yes', 'y'].includes(v)) {
    return true;
  }
  if (['nao', 'não', 'n', 'false', '0', 'acumulou', 'acumulado', 'no'].includes(v)) {
    return false;
  }
  return null;
}

export function parseManualDrawsText(
  rawText: string,
  modality: ModalityConfig,
  nextContestHint: number,
): ParsedDrawInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  let autoContest = nextContestHint;

  return lines.map((rawLine) => {
    // Support formats like:
    // 3200;15/10/2026;01,02,04,05,07,09,10,12,14,15,18,19,21,23,25;sim
    // 3200, 2026-10-15, 01 02 04 05 07 09 10 12 14 15 18 19 21 23 25, nao
    // 01 02 04 05 07 09 10 12 14 15 18 19 21 23 25
    const parts = rawLine.split(';').map((p) => p.trim());
    let contestNumber = autoContest++;
    let drawDate = new Date().toISOString().slice(0, 10);
    let hasWinner = false;
    let luckyMonth: string | undefined;
    let clovers: number[] | undefined;
    let secondDrawNumbers: number[] | undefined;
    let numberChunk = rawLine;

    if (parts.length >= 2) {
      // Semicolon CSV format
      const possibleContest = Number(parts[0].replace(/\D/g, ''));
      let idx = 0;
      if (!Number.isNaN(possibleContest) && possibleContest > 0 && /^\d+$/.test(parts[0])) {
        contestNumber = possibleContest;
        autoContest = possibleContest + 1;
        idx = 1;
      }
      if (parts[idx] && /\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(parts[idx])) {
        drawDate = normalizeDate(parts[idx]);
        idx += 1;
      }
      numberChunk = parts[idx] ?? '';
      idx += 1;

      if (modality.hasSecondDraw && parts[idx] && /\d+/.test(parts[idx]) && parseWinnerToken(parts[idx]) === null) {
        secondDrawNumbers = extractNumbers(parts[idx], modality.totalNumbers);
        idx += 1;
      }
      if (modality.hasClovers && parts[idx] && /\d+/.test(parts[idx]) && parseWinnerToken(parts[idx]) === null) {
        clovers = extractNumbers(parts[idx], modality.cloverTotal ?? 6);
        idx += 1;
      }
      if (modality.hasLuckyMonth && parts[idx] && parseWinnerToken(parts[idx]) === null) {
        luckyMonth = parts[idx];
        idx += 1;
      }

      for (let j = idx; j < parts.length; j++) {
        const w = parseWinnerToken(parts[j]);
        if (w !== null) {
          hasWinner = w;
          break;
        }
      }
    } else {
      // Free text / tab / space line
      const dateMatch = rawLine.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{1,2}-\d{1,2})\b/);
      if (dateMatch) {
        drawDate = normalizeDate(dateMatch[1]);
        numberChunk = numberChunk.replace(dateMatch[0], ' ');
      }
      const winnerMatch = numberChunk.match(/\b(sim|não|nao|ganhou|premiado|acumulou|acumulado)\b/i);
      if (winnerMatch) {
        hasWinner = parseWinnerToken(winnerMatch[1]) ?? false;
        numberChunk = numberChunk.replace(winnerMatch[0], ' ');
      }
      // Check leading contest number e.g. "3200: 01 02 ..." or "Concurso 3200 ..."
      const contestMatch = numberChunk.match(/^(?:concurso\s*#?\s*)?(\d{3,6})[\s:|\t-]+(.+)$/i);
      if (contestMatch) {
        const candidateContest = Number(contestMatch[1]);
        if (candidateContest > modality.totalNumbers) {
          contestNumber = candidateContest;
          autoContest = candidateContest + 1;
          numberChunk = contestMatch[2];
        }
      }
    }

    const numbers = extractNumbers(numberChunk, modality.totalNumbers);

    let error: string | undefined;
    if (numbers.length !== modality.drawSize) {
      error = `Encontradas ${numbers.length} dezenas válidas (esperado: ${modality.drawSize} entre 01 e ${pad2(modality.totalNumbers)}).`;
    } else if (
      modality.hasSecondDraw &&
      secondDrawNumbers &&
      secondDrawNumbers.length > 0 &&
      secondDrawNumbers.length !== modality.drawSize
    ) {
      error = `2º sorteio com ${secondDrawNumbers.length} dezenas (esperado: ${modality.drawSize}).`;
    }

    return {
      contestNumber,
      drawDate,
      numbers,
      secondDrawNumbers:
        secondDrawNumbers && secondDrawNumbers.length === modality.drawSize
          ? secondDrawNumbers
          : undefined,
      luckyMonth,
      clovers: clovers && clovers.length > 0 ? clovers : undefined,
      hasWinner,
      rawLine,
      error,
    };
  });
}

function extractNumbers(text: string, maxNumber: number): number[] {
  const matches = text.match(/\d+/g) ?? [];
  const unique = new Set<number>();
  for (const m of matches) {
    const n = Number(m);
    if (Number.isInteger(n) && n >= 1 && n <= maxNumber) {
      unique.add(n);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

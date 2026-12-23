import crypto from 'crypto';
import type { LotteryDraw, ModalityConfig } from '../src/shared/types';

const CAIXA_HOST = 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const FALLBACK_HOST = 'https://loteriascaixa-api.herokuapp.com/api';

const ALLOWED_SLUGS = new Set([
  'lotofacil',
  'diadesorte',
  'quina',
  'duplasena',
  'maismilionaria',
]);

interface RawCaixaPayload {
  numero?: number;
  concurso?: number;
  dataApuracao?: string;
  data?: string;
  listaDezenas?: string[];
  dezenas?: string[];
  listaDezenasSegundoSorteio?: string[];
  dezenasOrdemSorteio?: string[];
  trevosSorteados?: Array<string | number>;
  trevos?: Array<string | number>;
  nomeTimeCoracaoMesSorte?: string;
  mesSorte?: string;
  acumulado?: boolean;
  acumulou?: boolean;
  listaRateioPremio?: Array<{
    faixa?: number;
    numeroDeGanhadores?: number;
  }>;
  premiacoes?: Array<{
    faixa?: number;
    ganhadores?: number;
  }>;
}

function normalizeDate(raw?: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const br = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) {
    const [, d, m, y] = br;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const iso = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  return new Date().toISOString().slice(0, 10);
}

function parsePayload(
  modality: ModalityConfig,
  payload: RawCaixaPayload,
  source: 'caixa_api' | 'fallback_api',
): LotteryDraw | null {
  const contestNumber = Number(payload.numero ?? payload.concurso);
  if (!Number.isInteger(contestNumber) || contestNumber <= 0) return null;

  const rawNums = payload.listaDezenas ?? payload.dezenas ?? [];
  const numbers = rawNums
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= modality.totalNumbers)
    .sort((a, b) => a - b);

  if (numbers.length === 0) return null;

  const secondRaw = payload.listaDezenasSegundoSorteio ?? [];
  const secondDrawNumbers =
    modality.hasSecondDraw && secondRaw.length > 0
      ? secondRaw
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= modality.totalNumbers)
          .sort((a, b) => a - b)
      : undefined;

  const cloversRaw = payload.trevosSorteados ?? payload.trevos ?? [];
  const clovers =
    modality.hasClovers && cloversRaw.length > 0
      ? cloversRaw
          .map((c) => Number(c))
          .filter((c) => Number.isInteger(c) && c >= 1)
          .sort((a, b) => a - b)
      : undefined;

  let winnerCount = 0;
  let hasWinner = false;

  if (Array.isArray(payload.listaRateioPremio) && payload.listaRateioPremio.length > 0) {
    const tier1 = payload.listaRateioPremio.find((t) => t.faixa === 1);
    if (tier1 && typeof tier1.numeroDeGanhadores === 'number') {
      winnerCount = tier1.numeroDeGanhadores;
      hasWinner = winnerCount > 0;
    }
  } else if (Array.isArray(payload.premiacoes) && payload.premiacoes.length > 0) {
    const tier1 = payload.premiacoes.find((t) => t.faixa === 1);
    if (tier1 && typeof tier1.ganhadores === 'number') {
      winnerCount = tier1.ganhadores;
      hasWinner = winnerCount > 0;
    }
  } else if (typeof payload.acumulado === 'boolean') {
    hasWinner = !payload.acumulado;
  } else if (typeof payload.acumulou === 'boolean') {
    hasWinner = !payload.acumulou;
  }

  return {
    id: crypto.randomUUID(),
    modalityId: modality.id,
    contestNumber,
    drawDate: normalizeDate(payload.dataApuracao ?? payload.data),
    numbers,
    secondDrawNumbers,
    luckyMonth: (payload.nomeTimeCoracaoMesSorte ?? payload.mesSorte)?.trim() || undefined,
    clovers,
    hasWinner,
    winnerCount: winnerCount > 0 ? winnerCount : undefined,
    source,
    createdAt: new Date().toISOString(),
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10000): Promise<RawCaixaPayload> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; PrismaLoterico/1.0)',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as RawCaixaPayload;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSingleDrawFromCaixa(
  modality: ModalityConfig,
  contestNumber?: number,
): Promise<LotteryDraw> {
  const slug = modality.caixaApiSlug;
  if (!ALLOWED_SLUGS.has(slug)) {
    throw new Error('Modalidade não possui slug público oficial da Caixa.');
  }
  const safeContest =
    contestNumber && Number.isInteger(contestNumber) && contestNumber > 0
      ? `/${contestNumber}`
      : '';

  const errors: string[] = [];

  try {
    const payload = await fetchJsonWithTimeout(`${CAIXA_HOST}/${slug}${safeContest}`);
    const parsed = parsePayload(modality, payload, 'caixa_api');
    if (parsed) return parsed;
    errors.push('API oficial Caixa retornou formato inesperado.');
  } catch (err) {
    errors.push(`API Caixa: ${err instanceof Error ? err.message : 'erro de conexão'}`);
  }

  try {
    const fallbackSuffix = safeContest || '/latest';
    const payload = await fetchJsonWithTimeout(`${FALLBACK_HOST}/${slug}${fallbackSuffix}`);
    const parsed = parsePayload(modality, payload, 'fallback_api');
    if (parsed) return parsed;
    errors.push('API de fallback retornou formato inesperado.');
  } catch (err) {
    errors.push(`Fallback: ${err instanceof Error ? err.message : 'erro de conexão'}`);
  }

  throw new Error(
    `Não foi possível consultar automaticamente a API da Caixa (${errors.join(' | ')}). Use a área de Inserção Manual abaixo para importar resultados.`,
  );
}

export async function syncRecentDraws(
  modality: ModalityConfig,
  count: number,
  existingContests: Set<number>,
): Promise<{
  fetched: LotteryDraw[];
  failedContests: number[];
  warning?: string;
}> {
  const safeCount = Math.min(30, Math.max(1, count));
  const latest = await fetchSingleDrawFromCaixa(modality);
  const fetched: LotteryDraw[] = [latest];
  const failedContests: number[] = [];

  const targetContests: number[] = [];
  for (let c = latest.contestNumber - 1; c >= Math.max(1, latest.contestNumber - safeCount + 1); c--) {
    if (!existingContests.has(c)) {
      targetContests.push(c);
    }
  }

  // Fetch in small batches to avoid hammering the public API
  const batchSize = 4;
  for (let i = 0; i < targetContests.length; i += batchSize) {
    const batch = targetContests.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      batch.map((c) => fetchSingleDrawFromCaixa(modality, c)),
    );
    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        fetched.push(result.value);
      } else {
        failedContests.push(batch[idx]);
      }
    });
  }

  const warning =
    failedContests.length > 0
      ? `${failedContests.length} concurso(s) não puderam ser baixados automaticamente. Você pode complementá-los na área manual.`
      : undefined;

  return { fetched, failedContests, warning };
}

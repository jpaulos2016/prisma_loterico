import fs from 'fs';
import path from 'path';
import { DEFAULT_MODALITIES } from '../src/shared/modalities';
import type {
  AiAnalysisReport,
  LotteryDraw,
  ModalityConfig,
  ModalityId,
} from '../src/shared/types';

interface StoreSchema {
  draws: Record<ModalityId, LotteryDraw[]>;
  customModalities: Partial<Record<ModalityId, Partial<ModalityConfig>>>;
  aiReports: Partial<Record<ModalityId, AiAnalysisReport>>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'lotteries-store.json');

function createEmptyStore(): StoreSchema {
  return {
    draws: {
      lotofacil: [],
      diadesorte: [],
      quina: [],
      duplasena: [],
      maismilionaria: [],
    },
    customModalities: {},
    aiReports: {},
  };
}

let memoryStore: StoreSchema | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): StoreSchema {
  if (memoryStore) return memoryStore;
  ensureDir();
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      const base = createEmptyStore();
      memoryStore = {
        draws: { ...base.draws, ...(parsed.draws ?? {}) },
        customModalities: parsed.customModalities ?? {},
        aiReports: parsed.aiReports ?? {},
      };
      return memoryStore;
    } catch {
      memoryStore = createEmptyStore();
      return memoryStore;
    }
  }
  memoryStore = createEmptyStore();
  return memoryStore;
}

export function saveStore(store: StoreSchema): void {
  ensureDir();
  memoryStore = store;
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function getModalityConfig(modalityId: ModalityId): ModalityConfig {
  const store = loadStore();
  const base = DEFAULT_MODALITIES[modalityId];
  const override = store.customModalities[modalityId];
  if (!override) return base;
  return {
    ...base,
    ...override,
    id: modalityId,
  };
}

export function getAllModalities(): Record<ModalityId, ModalityConfig> {
  return {
    lotofacil: getModalityConfig('lotofacil'),
    diadesorte: getModalityConfig('diadesorte'),
    quina: getModalityConfig('quina'),
    duplasena: getModalityConfig('duplasena'),
    maismilionaria: getModalityConfig('maismilionaria'),
  };
}

export function updateCustomModality(
  modalityId: ModalityId,
  patch: Partial<ModalityConfig>,
): ModalityConfig {
  const store = loadStore();
  store.customModalities[modalityId] = {
    ...(store.customModalities[modalityId] ?? {}),
    ...patch,
    id: modalityId,
  };
  saveStore(store);
  return getModalityConfig(modalityId);
}

export function getDraws(modalityId: ModalityId): LotteryDraw[] {
  const store = loadStore();
  const list = store.draws[modalityId] ?? [];
  return [...list].sort((a, b) => b.contestNumber - a.contestNumber);
}

export function upsertDraws(modalityId: ModalityId, incoming: LotteryDraw[]): LotteryDraw[] {
  const store = loadStore();
  const existing = store.draws[modalityId] ?? [];
  const byContest = new Map<number, LotteryDraw>();
  for (const d of existing) {
    byContest.set(d.contestNumber, d);
  }
  for (const d of incoming) {
    byContest.set(d.contestNumber, d);
  }
  const merged = Array.from(byContest.values()).sort((a, b) => b.contestNumber - a.contestNumber);
  store.draws[modalityId] = merged;
  saveStore(store);
  return merged;
}

export function deleteDraw(modalityId: ModalityId, contestNumber: number): boolean {
  const store = loadStore();
  const existing = store.draws[modalityId] ?? [];
  const next = existing.filter((d) => d.contestNumber !== contestNumber);
  if (next.length === existing.length) return false;
  store.draws[modalityId] = next;
  saveStore(store);
  return true;
}

export function clearModalityDraws(modalityId: ModalityId): void {
  const store = loadStore();
  store.draws[modalityId] = [];
  delete store.aiReports[modalityId];
  saveStore(store);
}

export function toggleDrawWinner(modalityId: ModalityId, contestNumber: number): LotteryDraw | null {
  const store = loadStore();
  const existing = store.draws[modalityId] ?? [];
  const target = existing.find((d) => d.contestNumber === contestNumber);
  if (!target) return null;
  target.hasWinner = !target.hasWinner;
  saveStore(store);
  return target;
}

export function getAiReport(modalityId: ModalityId): AiAnalysisReport | null {
  const store = loadStore();
  return store.aiReports[modalityId] ?? null;
}

export function saveAiReport(modalityId: ModalityId, report: AiAnalysisReport): void {
  const store = loadStore();
  store.aiReports[modalityId] = report;
  saveStore(store);
}

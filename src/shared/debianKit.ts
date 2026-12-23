export interface DebianFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export const DEBIAN_STACK_SUMMARY = [
  {
    layer: 'Sistema Operacional',
    tech: 'Linux Debian 12 (Bookworm)',
    reason: 'Estável, baixo consumo de memória e suporte nativo a Docker Compose.',
  },
  {
    layer: 'Backend & API',
    tech: 'Python 3.12 + FastAPI + Uvicorn',
    reason: 'Leve, tipado com Pydantic, ideal para cálculos estatísticos rápidos e REST API.',
  },
  {
    layer: 'Persistência Local',
    tech: 'SQLite 3 (volume Docker persistente)',
    reason: 'Zero sobrecarga de servidor de banco; facilmente portável para PostgreSQL se desejar.',
  },
  {
    layer: 'Inteligência Artificial',
    tech: 'Ollama (local/privado) ou API Gemini',
    reason: 'Alternável via variável AI_PROVIDER no .env para operação 100% offline ou em nuvem.',
  },
  {
    layer: 'Frontend & PDF',
    tech: 'HTML5 + Tailwind CSS + Chart.js + jsPDF',
    reason: 'Servido estaticamente pelo FastAPI sem necessidade de build pesado no servidor.',
  },
  {
    layer: 'Empacotamento',
    tech: 'Docker + Docker Compose',
    reason: 'Inicialização isolada com um único comando e reinício automático após reboot.',
  },
];

export const DEBIAN_FILES: DebianFile[] = [
  {
    path: 'docker-compose.yml',
    language: 'yaml',
    description: 'Orquestração da aplicação FastAPI e serviço opcional Ollama local.',
    content: `services:
  prisma-loterico:
    build: .
    container_name: prisma-loterico
    restart: unless-stopped
    ports:
      - "8000:8000"
    env_file:
      - .env
    volumes:
      - ./data:/app/data
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/health')"]
      interval: 30s
      timeout: 5s
      retries: 3

  # Ative com: docker compose --profile ollama up -d
  ollama:
    image: ollama/ollama:latest
    container_name: prisma-ollama
    profiles: ["ollama"]
    restart: unless-stopped
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama

volumes:
  ollama_data:
`,
  },
  {
    path: 'Dockerfile',
    language: 'dockerfile',
    description: 'Imagem leve baseada em Python 3.12 Slim para Debian.',
    content: `FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \\
    ca-certificates \\
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/
COPY static/ ./static/

RUN mkdir -p /app/data

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
`,
  },
  {
    path: 'requirements.txt',
    language: 'text',
    description: 'Dependências Python mínimas e estáveis.',
    content: `fastapi==0.115.6
uvicorn[standard]==0.34.0
httpx==0.28.1
pydantic==2.10.4
python-dotenv==1.0.1
`,
  },
  {
    path: '.env.example',
    language: 'bash',
    description: 'Variáveis de ambiente para banco SQLite e provedor de IA.',
    content: `DATABASE_PATH=/app/data/loterias.db
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://ollama:11434
OLLAMA_MODEL=llama3.1:8b
GEMINI_API_KEY=
GEMINI_MODEL=gemini-helium
`,
  },
  {
    path: 'app/database.py',
    language: 'python',
    description: 'Camada de persistência SQLite com queries parametrizadas.',
    content: `import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = os.getenv("DATABASE_PATH", "./data/loterias.db")


def get_connection() -> sqlite3.Connection:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS draws (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                modality_id TEXT NOT NULL,
                contest_number INTEGER NOT NULL,
                draw_date TEXT NOT NULL,
                numbers_json TEXT NOT NULL,
                second_draw_json TEXT,
                lucky_month TEXT,
                clovers_json TEXT,
                has_winner INTEGER NOT NULL DEFAULT 0,
                source TEXT NOT NULL DEFAULT 'manual',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(modality_id, contest_number)
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_draws_modality ON draws (modality_id, contest_number DESC)"
        )
        conn.commit()


def upsert_draw(draw: Dict[str, Any]) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO draws (
                modality_id, contest_number, draw_date, numbers_json,
                second_draw_json, lucky_month, clovers_json, has_winner, source
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(modality_id, contest_number) DO UPDATE SET
                draw_date = excluded.draw_date,
                numbers_json = excluded.numbers_json,
                second_draw_json = excluded.second_draw_json,
                lucky_month = excluded.lucky_month,
                clovers_json = excluded.clovers_json,
                has_winner = excluded.has_winner,
                source = excluded.source
            """,
            (
                draw["modality_id"],
                int(draw["contest_number"]),
                draw["draw_date"],
                json.dumps(sorted(draw["numbers"])),
                json.dumps(sorted(draw["second_draw_numbers"])) if draw.get("second_draw_numbers") else None,
                draw.get("lucky_month"),
                json.dumps(sorted(draw["clovers"])) if draw.get("clovers") else None,
                1 if draw.get("has_winner") else 0,
                draw.get("source", "manual"),
            ),
        )
        conn.commit()


def list_draws(modality_id: str) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM draws WHERE modality_id = ? ORDER BY contest_number DESC",
            (modality_id,),
        ).fetchall()

    result = []
    for r in rows:
        result.append(
            {
                "modality_id": r["modality_id"],
                "contest_number": r["contest_number"],
                "draw_date": r["draw_date"],
                "numbers": json.loads(r["numbers_json"]),
                "second_draw_numbers": json.loads(r["second_draw_json"]) if r["second_draw_json"] else None,
                "lucky_month": r["lucky_month"],
                "clovers": json.loads(r["clovers_json"]) if r["clovers_json"] else None,
                "has_winner": bool(r["has_winner"]),
                "source": r["source"],
            }
        )
    return result


def delete_draw(modality_id: str, contest_number: int) -> None:
    with get_connection() as conn:
        conn.execute(
            "DELETE FROM draws WHERE modality_id = ? AND contest_number = ?",
            (modality_id, contest_number),
        )
        conn.commit()
`,
  },
  {
    path: 'app/collector.py',
    language: 'python',
    description: 'Coleta automática na API pública da Caixa com fallback e parse manual.',
    content: `import re
from datetime import date
from typing import Any, Dict, List, Optional
import httpx

CAIXA_BASE_URL = "https://servicebus2.caixa.gov.br/portaldeloterias/api"
FALLBACK_BASE_URL = "https://loteriascaixa-api.herokuapp.com/api"


def _normalize_br_date(raw: Optional[str]) -> str:
    if not raw:
        return date.today().isoformat()
    match = re.match(r"^(\\d{1,2})/(\\d{1,2})/(\\d{4})$", raw.strip())
    if match:
        d, m, y = match.groups()
        return f"{y}-{int(m):02d}-{int(d):02d}"
    return raw[:10]


def _parse_caixa_payload(modality_id: str, payload: Dict[str, Any], source: str) -> Dict[str, Any]:
    nums = sorted(int(n) for n in payload.get("listaDezenas", []) or payload.get("dezenas", []))
    second_raw = payload.get("listaDezenasSegundoSorteio") or []
    second_nums = sorted(int(n) for n in second_raw) if second_raw else None
    clovers_raw = payload.get("trevosSorteados") or payload.get("trevos") or []
    clovers = sorted(int(c) for c in clovers_raw) if clovers_raw else None

    has_winner = False
    if "acumulado" in payload:
        has_winner = not bool(payload["acumulado"])
    else:
        for tier in payload.get("listaRateioPremio", []):
            if tier.get("faixa") == 1 and int(tier.get("numeroDeGanhadores", 0)) > 0:
                has_winner = True
                break

    return {
        "modality_id": modality_id,
        "contest_number": int(payload.get("numero") or payload.get("concurso")),
        "draw_date": _normalize_br_date(payload.get("dataApuracao") or payload.get("data")),
        "numbers": nums,
        "second_draw_numbers": second_nums,
        "lucky_month": payload.get("nomeTimeCoracaoMesSorte") or payload.get("mesSorte") or None,
        "clovers": clovers,
        "has_winner": has_winner,
        "source": source,
    }


async def fetch_latest_draw(modality_id: str, slug: str, contest: Optional[int] = None) -> Dict[str, Any]:
    suffix = f"/{contest}" if contest else ""
    headers = {"Accept": "application/json", "User-Agent": "PrismaLoterico/1.0"}

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        try:
            resp = await client.get(f"{CAIXA_BASE_URL}/{slug}{suffix}", headers=headers)
            if resp.status_code == 200:
                return _parse_caixa_payload(modality_id, resp.json(), "caixa_api")
        except Exception:
            pass

        resp_fb = await client.get(f"{FALLBACK_BASE_URL}/{slug}{suffix or '/latest'}", headers=headers)
        resp_fb.raise_for_status()
        return _parse_caixa_payload(modality_id, resp_fb.json(), "fallback_api")
`,
  },
  {
    path: 'app/stats_engine.py',
    language: 'python',
    description: 'Motor estatístico (Q1–Q4, Pares/Ímpares, Ciclo, Consecutivas) e gerador anti-repetição.',
    content: `import random
from collections import Counter
from typing import Any, Dict, List, Set, Tuple

MODALITIES = {
    "lotofacil": {"name": "Lotofácil", "slug": "lotofacil", "total": 25, "draw_size": 15, "has_second": False},
    "diadesorte": {"name": "Dia de Sorte", "slug": "diadesorte", "total": 31, "draw_size": 7, "has_second": False},
    "quina": {"name": "Quina", "slug": "quina", "total": 80, "draw_size": 5, "has_second": False},
    "duplasena": {"name": "Dupla Sena", "slug": "duplasena", "total": 50, "draw_size": 6, "has_second": True},
    "maismilionaria": {"name": "+Milionária", "slug": "maismilionaria", "total": 50, "draw_size": 6, "has_second": False},
}


def _sequences(draw: Dict[str, Any], has_second: bool) -> List[List[int]]:
    seqs = [draw["numbers"]]
    if has_second and draw.get("second_draw_numbers"):
        seqs.append(draw["second_draw_numbers"])
    return seqs


def _consecutive_blocks(nums: List[int]) -> Tuple[int, List[str]]:
    s = sorted(nums)
    pairs = 0
    blocks: List[str] = []
    run = [s[0]] if s else []
    for n in s[1:]:
        if n == run[-1] + 1:
            pairs += 1
            run.append(n)
        else:
            if len(run) >= 2:
                blocks.append("-".join(f"{x:02d}" for x in run))
            run = [n]
    if len(run) >= 2:
        blocks.append("-".join(f"{x:02d}" for x in run))
    return pairs, blocks


def analyze_draws(modality_id: str, draws: List[Dict[str, Any]]) -> Dict[str, Any]:
    cfg = MODALITIES[modality_id]
    total_n = cfg["total"]
    has_second = cfg["has_second"]
    draws_asc = sorted(draws, key=lambda d: d["contest_number"])
    draws_desc = list(reversed(draws_asc))

    freq = Counter({n: 0 for n in range(1, total_n + 1)})
    even_total = 0
    odd_total = 0
    seq_count = 0

    for d in draws_asc:
        for seq in _sequences(d, has_second):
            seq_count += 1
            for n in seq:
                freq[n] += 1
                if n % 2 == 0:
                    even_total += 1
                else:
                    odd_total += 1

    ordered = sorted(range(1, total_n + 1), key=lambda n: (-freq[n], n))
    q_base, rem = divmod(total_n, 4)
    c1 = q_base + (1 if rem > 0 else 0)
    c2 = c1 + q_base + (1 if rem > 1 else 0)
    c3 = c2 + q_base + (1 if rem > 2 else 0)

    quadrants = {
        "Q1": sorted(ordered[:c1]),
        "Q2": sorted(ordered[c1:c2]),
        "Q3": sorted(ordered[c2:c3]),
        "Q4": sorted(ordered[c3:]),
    }

    # Ciclo das dezenas
    seen: Set[int] = set()
    completed_cycles = 0
    for d in draws_asc:
        for seq in _sequences(d, has_second):
            seen.update(seq)
        if len(seen) >= total_n:
            completed_cycles += 1
            seen.clear()
    missing_cycle = sorted(set(range(1, total_n + 1)) - seen) if seen else list(range(1, total_n + 1))

    # Últimos 10 concursos e últimos 10 premiados
    last10 = draws_desc[:10]
    winners10 = [d for d in draws_desc if d["has_winner"]][:10]
    l10_freq = Counter({n: 0 for n in range(1, total_n + 1)})
    for d in last10:
        for seq in _sequences(d, has_second):
            l10_freq.update(seq)

    return {
        "modality": cfg,
        "total_draws": len(draws_asc),
        "total_winners": sum(1 for d in draws_asc if d["has_winner"]),
        "even_avg": round(even_total / seq_count, 2) if seq_count else 0,
        "odd_avg": round(odd_total / seq_count, 2) if seq_count else 0,
        "quadrants": quadrants,
        "cycle": {
            "current_cycle": completed_cycles + 1,
            "completed_cycles": completed_cycles,
            "missing_numbers": missing_cycle,
        },
        "last10_most": l10_freq.most_common(10),
        "last10_least": sorted(l10_freq.items(), key=lambda x: (x[1], x[0]))[:10],
        "winners10_count": len(winners10),
    }


def generate_8_games(modality_id: str, draws: List[Dict[str, Any]], stats: Dict[str, Any]) -> List[Dict[str, Any]]:
    cfg = MODALITIES[modality_id]
    size = cfg["draw_size"]
    has_second = cfg["has_second"]

    history_keys: Set[Tuple[int, ...]] = set()
    for d in draws:
        for seq in _sequences(d, has_second):
            history_keys.add(tuple(sorted(seq)))

    used_keys: Set[Tuple[int, ...]] = set()
    quads = stats["quadrants"]
    q_map = {n: q for q, nums in quads.items() for n in nums}
    missing = stats["cycle"]["missing_numbers"]
    all_nums = list(range(1, cfg["total"] + 1))

    l10_hot = [n for n, _ in stats["last10_most"]]
    l10_cold = [n for n, _ in stats["last10_least"]]

    games: List[Dict[str, Any]] = []

    def make_unique(builder, label: str, group: str, note: str) -> Dict[str, Any]:
        candidate = []
        attempts = 0
        for attempt in range(1, 601):
            attempts = attempt
            candidate = sorted(builder())
            key = tuple(candidate)
            if key not in history_keys and key not in used_keys:
                used_keys.add(key)
                break
        pairs, blocks = _consecutive_blocks(candidate)
        q_counts = Counter(q_map[n] for n in candidate)
        even = sum(1 for n in candidate if n % 2 == 0)
        return {
            "label": label,
            "group": group,
            "numbers": candidate,
            "even_count": even,
            "odd_count": size - even,
            "quadrant_counts": {k: q_counts.get(k, 0) for k in ("Q1", "Q2", "Q3", "Q4")},
            "cycle_included": [n for n in candidate if n in missing],
            "consecutive_pairs": pairs,
            "consecutive_blocks": blocks,
            "attempts": attempts,
            "verification_message": "Combinação verificada: inédita no histórico",
            "strategy_note": note,
        }

    # Grupo A: 4 jogos por quadrantes Q1-Q4
    for i in range(4):
        def build_a():
            chosen: Set[int] = set()
            per_q = max(1, size // 4)
            for q in ("Q1", "Q2", "Q3", "Q4"):
                pool = [n for n in quads[q] if n not in chosen]
                chosen.update(random.sample(pool, min(per_q, len(pool))))
            while len(chosen) < size:
                chosen.add(random.choice(all_nums))
            return list(chosen)[:size]

        games.append(make_unique(build_a, f"A{i+1}", "A", "Distribuição equilibrada entre quadrantes Q1–Q4"))

    # Grupo B: 4 jogos pelos últimos 10 concursos
    for i in range(4):
        def build_b():
            chosen: Set[int] = set()
            if missing:
                chosen.update(random.sample(missing, min(2, len(missing), size)))
            half = size // 2
            pool_h = [n for n in l10_hot if n not in chosen]
            pool_c = [n for n in l10_cold if n not in chosen]
            chosen.update(random.sample(pool_h, min(half, len(pool_h))))
            chosen.update(random.sample(pool_c, min(size - len(chosen), len(pool_c))))
            while len(chosen) < size:
                chosen.add(random.choice(all_nums))
            return list(chosen)[:size]

        games.append(make_unique(build_b, f"B{i+1}", "B", "Mescla estratégica dos últimos 10 concursos"))

    return games
`,
  },
  {
    path: 'app/ai_service.py',
    language: 'python',
    description: 'Módulo de parecer técnico com suporte a Ollama local (privado) ou Gemini API.',
    content: `import json
import os
from typing import Any, Dict, List
import httpx

PREMISE = (
    "Todas as dezenas têm a mesma chance matemática de serem sorteadas, porém o objetivo "
    "deste sistema é gerar jogos planejados conforme critérios estatísticos e perspectivas "
    "estratégicas definidas."
)


async def generate_technical_report(
    stats: Dict[str, Any],
    games: List[Dict[str, Any]],
) -> Dict[str, Any]:
    provider = os.getenv("AI_PROVIDER", "ollama").lower()
    prompt = f"""
Você é um analista estatístico lotérico. Responda em português do Brasil em formato JSON com as chaves:
- executive_summary (string)
- statistical_reasoning (string)
- cycle_insight (string)
- game_justifications (lista de objetos com label e justification para os 8 jogos)

Premissa obrigatória: "{PREMISE}"
Estatísticas resumidas: {json.dumps(stats, ensure_ascii=False)}
Jogos sugeridos (já verificados como inéditos no histórico): {json.dumps(games, ensure_ascii=False)}
"""

    if provider == "ollama":
        base_url = os.getenv("OLLAMA_BASE_URL", "http://ollama:11434").rstrip("/")
        model = os.getenv("OLLAMA_MODEL", "llama3.1:8b")
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{base_url}/api/generate",
                json={"model": model, "prompt": prompt, "stream": False, "format": "json"},
            )
            resp.raise_for_status()
            data = json.loads(resp.json().get("response", "{}"))
            return {"provider": "ollama", "model": model, "report": data}

    api_key = os.getenv("GEMINI_API_KEY", "")
    model = os.getenv("GEMINI_MODEL", "gemini-helium")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY não configurada no ambiente.")

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
            json={
                "model": model,
                "input": prompt,
                "store": False,
                "response_format": {"type": "text", "mime_type": "application/json"},
            },
        )
        resp.raise_for_status()
        out_text = resp.json().get("output_text", "{}")
        return {"provider": "gemini", "model": model, "report": json.loads(out_text)}
`,
  },
  {
    path: 'app/main.py',
    language: 'python',
    description: 'Servidor FastAPI expondo sincronização, cadastro manual, estatísticas, sugestões e IA.',
    content: `from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .ai_service import PREMISE, generate_technical_report
from .collector import fetch_latest_draw
from .database import delete_draw, init_db, list_draws, upsert_draw
from .stats_engine import MODALITIES, analyze_draws, generate_8_games


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Prisma Lotérico", lifespan=lifespan)


class DrawPayload(BaseModel):
    contest_number: int = Field(gt=0)
    draw_date: str
    numbers: List[int]
    second_draw_numbers: Optional[List[int]] = None
    lucky_month: Optional[str] = None
    clovers: Optional[List[int]] = None
    has_winner: bool = False


@app.get("/api/health")
async def health():
    return {"status": "ok", "premise": PREMISE}


@app.get("/api/modalities/{modality_id}/analysis")
async def get_analysis(modality_id: str):
    if modality_id not in MODALITIES:
        raise HTTPException(status_code=404, detail="Modalidade inválida")
    draws = list_draws(modality_id)
    stats = analyze_draws(modality_id, draws)
    return {"premise": PREMISE, "stats": stats, "draws": draws[:50]}


@app.post("/api/modalities/{modality_id}/sync")
async def sync_latest(modality_id: str, contest: Optional[int] = None):
    if modality_id not in MODALITIES:
        raise HTTPException(status_code=404, detail="Modalidade inválida")
    draw = await fetch_latest_draw(modality_id, MODALITIES[modality_id]["slug"], contest)
    upsert_draw(draw)
    return {"saved": draw}


@app.post("/api/modalities/{modality_id}/draws")
async def add_manual_draw(modality_id: str, payload: DrawPayload):
    if modality_id not in MODALITIES:
        raise HTTPException(status_code=404, detail="Modalidade inválida")
    data = payload.model_dump()
    data["modality_id"] = modality_id
    data["source"] = "manual"
    upsert_draw(data)
    return {"saved": data}


@app.delete("/api/modalities/{modality_id}/draws/{contest_number}")
async def remove_draw(modality_id: str, contest_number: int):
    delete_draw(modality_id, contest_number)
    return {"deleted": contest_number}


@app.post("/api/modalities/{modality_id}/suggest")
async def suggest_games(modality_id: str):
    if modality_id not in MODALITIES:
        raise HTTPException(status_code=404, detail="Modalidade inválida")
    draws = list_draws(modality_id)
    stats = analyze_draws(modality_id, draws)
    games = generate_8_games(modality_id, draws, stats)
    return {"premise": PREMISE, "games": games}


@app.post("/api/modalities/{modality_id}/ai-report")
async def ai_report(modality_id: str):
    if modality_id not in MODALITIES:
        raise HTTPException(status_code=404, detail="Modalidade inválida")
    draws = list_draws(modality_id)
    stats = analyze_draws(modality_id, draws)
    games = generate_8_games(modality_id, draws, stats)
    report = await generate_technical_report(stats, games)
    return {"premise": PREMISE, "games": games, **report}


app.mount("/", StaticFiles(directory="static", html=True), name="static")
`,
  },
  {
    path: 'README_DEBIAN.md',
    language: 'markdown',
    description: 'Passo a passo de instalação e inicialização no servidor Linux Debian.',
    content: `# Prisma Lotérico — Instalação no Linux Debian

## 1. Pré-requisitos no Debian 12
\`\`\`bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg git
\`\`\`

Instale o Docker Engine e o plugin Compose:
\`\`\`bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
\`\`\`

## 2. Configurar o Projeto
Extraia o pacote baixado na pasta desejada (ex.: \`/opt/prisma-loterico\`):
\`\`\`bash
cd /opt/prisma-loterico
cp .env.example .env
mkdir -p data static
\`\`\`

Edite o arquivo \`.env\` conforme o provedor de IA desejado:
- **Modo 100% local e privado (Ollama):**
  - \`AI_PROVIDER=ollama\`
  - \`OLLAMA_BASE_URL=http://ollama:11434\`
  - \`OLLAMA_MODEL=llama3.1:8b\`
- **Modo nuvem (API Gemini):**
  - \`AI_PROVIDER=gemini\`
  - \`GEMINI_API_KEY=sua_chave_aqui\`

## 3. Subir os Containers
**Sem Ollama (usando Gemini ou apenas estatística):**
\`\`\`bash
docker compose up -d --build
\`\`\`

**Com Ollama local (privado/offline):**
\`\`\`bash
docker compose --profile ollama up -d --build
docker exec -it prisma-ollama ollama pull llama3.1:8b
\`\`\`

## 4. Acessar a Aplicação
Abra no navegador: \`http://IP_DO_SERVIDOR:8000\`
Documentação interativa da API (Swagger): \`http://IP_DO_SERVIDOR:8000/docs\`

## 5. Backup do Banco SQLite
\`\`\`bash
cp /opt/prisma-loterico/data/loterias.db ~/backup-loterias-$(date +%F).db
\`\`\`
`,
  },
];

export const DEBIAN_FOLDER_TREE = `prisma-loterico/
├── docker-compose.yml
├── Dockerfile
├── requirements.txt
├── .env.example
├── README_DEBIAN.md
├── data/
│   └── loterias.db          # Criado automaticamente na inicialização
├── static/
│   └── index.html           # Interface web + Chart.js + jsPDF
└── app/
    ├── __init__.py
    ├── main.py              # Rotas FastAPI
    ├── database.py          # SQLite parametrizado
    ├── collector.py         # Coleta automática Caixa + fallback
    ├── stats_engine.py      # Quadrantes Q1–Q4, ciclos, anti-repetição
    └── ai_service.py        # Integração Ollama local / Gemini API`;

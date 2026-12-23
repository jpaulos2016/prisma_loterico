import { jsPDF } from 'jspdf';
import { SYSTEM_PREMISE } from '../shared/modalities';
import { formatNumbers } from '../shared/statsEngine';
import type {
  AiAnalysisReport,
  StatisticalAnalysis,
  SuggestedGame,
} from '../shared/types';

function formatDateTimePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function exportFullPdfReport(params: {
  analysis: StatisticalAnalysis;
  games: SuggestedGame[];
  aiReport: AiAnalysisReport | null;
}): void {
  const { analysis, games, aiReport } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  function ensureSpace(needed: number): void {
    if (y + needed > pageHeight - 14) {
      doc.addPage();
      y = 16;
    }
  }

  function addSectionTitle(title: string): void {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  }

  function addWrappedText(
    text: string,
    fontSize = 9.5,
    color: [number, number, number] = [51, 65, 85],
    bold = false,
  ): void {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    const lineHeight = fontSize * 0.44;
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += 2;
  }

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('Prisma Lotérico — Relatório Estatístico Completo', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  const nowStr = formatDateTimePtBr(new Date().toISOString());
  doc.text(
    `Modalidade: ${analysis.modality.name}  |  Gerado em: ${nowStr}  |  Base: ${analysis.totalDraws} concursos (${analysis.totalWinningDraws} premiados)`,
    margin,
    20,
  );

  y = 35;

  // Premissa obrigatória
  doc.setFillColor(241, 245, 249);
  const premiseLines = doc.splitTextToSize(`Premissa do Sistema: "${SYSTEM_PREMISE}"`, contentWidth - 8) as string[];
  const premiseBoxHeight = premiseLines.length * 4.5 + 8;
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, premiseBoxHeight, 'FD');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(premiseLines, margin + 4, y + 6);
  y += premiseBoxHeight + 8;

  // Resumo Estatístico
  addSectionTitle('1. Resumo Estatístico da Base');
  addWrappedText(
    `Faixa analisada: Concurso ${analysis.oldestContest ?? '-'} ao ${analysis.latestContest ?? '-'}  ·  Média geral de paridade: ${analysis.overallOddAvg} ímpares / ${analysis.overallEvenAvg} pares  ·  Média de pares consecutivos por sorteio: ${analysis.consecutivePatterns.avgPairsPerDraw}.`,
    9.5,
  );

  // Quadrantes Q1 - Q4
  addSectionTitle('2. Quadrantes de Frequência (Q1 a Q4)');
  for (const q of analysis.quadrants) {
    ensureSpace(11);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${q.label}  (média ${q.avgFrequency} ocorrências/dezena)`, margin, y);
    y += 4.5;
    addWrappedText(
      `Dezenas (${q.numbers.length}): ${q.numbers.length > 0 ? formatNumbers(q.numbers) : '-'}`,
      8.8,
      [71, 85, 105],
    );
  }

  // Ciclo das dezenas
  addSectionTitle('3. Ciclo das Dezenas');
  const cycleText = analysis.cycle.isJustClosed
    ? `Ciclo ${analysis.cycle.completedCycles} recém-fechado. Todas as ${analysis.modality.totalNumbers} dezenas foram sorteadas; o próximo concurso inicia um novo ciclo.`
    : `Ciclo atual: #${analysis.cycle.currentCycleNumber} (${analysis.cycle.progressPercentage}% concluído, ${analysis.cycle.drawsInCurrentCycle} concurso(s) no ciclo). Ciclos completos na base: ${analysis.cycle.completedCycles}.`;
  addWrappedText(cycleText, 9.5);
  addWrappedText(
    analysis.cycle.missingNumbers.length > 0
      ? `Dezenas faltantes para fechar o ciclo (${analysis.cycle.missingNumbers.length}): ${formatNumbers(analysis.cycle.missingNumbers)}`
      : 'Nenhuma dezena pendente no momento.',
    9.5,
    [15, 23, 42],
    true,
  );

  // Últimos 10 vs Últimos 10 premiados
  addSectionTitle('4. Últimos 10 Concursos vs Últimos 10 Premiados');
  const l10Most = analysis.last10Analysis.mostDrawn
    .slice(0, 8)
    .map((x) => `${String(x.number).padStart(2, '0')} (${x.count}x)`)
    .join(', ');
  const l10Least = analysis.last10Analysis.leastDrawn
    .slice(0, 8)
    .map((x) => `${String(x.number).padStart(2, '0')} (${x.count}x)`)
    .join(', ');
  addWrappedText(`Últimos 10 concursos — Mais sorteadas: ${l10Most || '-'}`);
  addWrappedText(`Últimos 10 concursos — Menos sorteadas: ${l10Least || '-'}`);
  addWrappedText(
    `Últimos 10 concursos — Paridade média: ${analysis.last10Analysis.oddAvg}I / ${analysis.last10Analysis.evenAvg}P  ·  Consecutivas médias: ${analysis.last10Analysis.avgConsecutiveCount}`,
  );

  if (analysis.last10WinnersAnalysis.drawCount > 0) {
    const wMost = analysis.last10WinnersAnalysis.mostDrawn
      .slice(0, 8)
      .map((x) => `${String(x.number).padStart(2, '0')} (${x.count}x)`)
      .join(', ');
    const wQ = analysis.last10WinnersAnalysis.quadrantAveragePerDraw;
    addWrappedText(
      `Últimos ${analysis.last10WinnersAnalysis.drawCount} premiados (faixa máxima) — Mais sorteadas: ${wMost}`,
    );
    addWrappedText(
      `Padrão dos premiados — Paridade média: ${analysis.last10WinnersAnalysis.oddAvg}I / ${analysis.last10WinnersAnalysis.evenAvg}P  ·  Média Q1–Q4: Q1=${wQ.Q1} | Q2=${wQ.Q2} | Q3=${wQ.Q3} | Q4=${wQ.Q4}  ·  Consecutivas médias: ${analysis.last10WinnersAnalysis.avgConsecutiveCount}`,
    );
  } else {
    addWrappedText(
      'Ainda não há concursos marcados com ganhador na faixa principal para o recorte dos 10 premiados.',
    );
  }

  // Jogos Sugeridos
  addSectionTitle('5. 8 Sugestões de Jogos (Com Validação Anti-Repetição)');
  const justMap = new Map(
    (aiReport?.gameJustifications ?? []).map((j) => [j.gameId, j.justification]),
  );

  for (const groupKey of ['A', 'B'] as const) {
    const groupGames = games.filter((g) => g.group === groupKey);
    if (groupGames.length === 0) continue;
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(4, 120, 87);
    doc.text(groupGames[0].groupTitle, margin, y);
    y += 5;

    for (const game of groupGames) {
      ensureSpace(26);
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      const numbersStr = formatNumbers(game.numbers);
      const extraParts: string[] = [];
      if (game.clovers?.length) extraParts.push(`Trevos: ${formatNumbers(game.clovers)}`);
      if (game.luckyMonth) extraParts.push(`Mês: ${game.luckyMonth}`);
      const extraLine = extraParts.length > 0 ? `  |  ${extraParts.join('  |  ')}` : '';

      const just = justMap.get(game.id);
      const justLines = just
        ? (doc.splitTextToSize(`Justificativa IA: ${just}`, contentWidth - 6) as string[])
        : [];
      const cardH = 19 + (justLines.length > 0 ? justLines.length * 3.8 + 2 : 0);

      ensureSpace(cardH + 3);
      doc.rect(margin, y, contentWidth, cardH, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`Jogo ${game.label} — ${game.strategyNote}`, margin + 3, y + 5);

      doc.setFont('courier', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`${numbersStr}${extraLine}`, margin + 3, y + 10.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(51, 65, 85);
      const qStr = `Q1:${game.quadrantCounts.Q1} Q2:${game.quadrantCounts.Q2} Q3:${game.quadrantCounts.Q3} Q4:${game.quadrantCounts.Q4}`;
      const cycleStr =
        game.cycleClosingIncluded.length > 0
          ? `Ciclo: ${formatNumbers(game.cycleClosingIncluded)}`
          : 'Ciclo: 0';
      const consecStr =
        game.consecutiveBlocks.length > 0
          ? `Seq: ${game.consecutiveBlocks.join(', ')}`
          : 'Sem consecutivas';
      doc.text(
        `${game.oddCount}I/${game.evenCount}P  ·  ${qStr}  ·  ${cycleStr}  ·  ${consecStr}`,
        margin + 3,
        y + 15,
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(4, 120, 87);
      doc.text(game.verificationMessage, pageWidth - margin - 3, y + 5, {
        align: 'right',
      });

      if (justLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(justLines, margin + 3, y + 19.5);
      }

      y += cardH + 3.5;
    }
  }

  // Parecer completo da IA
  if (aiReport) {
    addSectionTitle('6. Parecer Técnico da Inteligência Artificial');
    addWrappedText(
      `Provedor: ${aiReport.provider === 'ollama' ? 'Ollama Local' : 'Gemini'} (${aiReport.model})  ·  Emitido em ${formatDateTimePtBr(aiReport.generatedAt)}`,
      8.5,
      [100, 116, 139],
    );
    addWrappedText('Resumo Executivo', 9.5, [15, 23, 42], true);
    addWrappedText(aiReport.executiveSummary, 9);
    addWrappedText('Raciocínio Estatístico', 9.5, [15, 23, 42], true);
    addWrappedText(aiReport.statisticalReasoning, 9);
    addWrappedText('Leitura do Ciclo das Dezenas', 9.5, [15, 23, 42], true);
    addWrappedText(aiReport.cycleInsight, 9);
  }

  // Footers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Prisma Lotérico — Relatório gerado com base em critérios estatísticos. Página ${p} de ${pageCount}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' },
    );
  }

  const slug = analysis.modality.id;
  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`relatorio-prisma-${slug}-${dateTag}.pdf`);
}

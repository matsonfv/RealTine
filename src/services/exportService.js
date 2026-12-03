import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import {
  calculateRealismIndex,
  formatMinutes,
  getCategoryAnalytics,
  getEnergyByCategory,
  getTodayISO,
} from '../utils/helpers';

// Helper compativel com Expo SDK classico e novo (Paths/File)
async function writeCacheFile(filename, content) {
  if (FileSystem.Paths && FileSystem.File) {
    const file = new FileSystem.File(FileSystem.Paths.cache, filename);
    file.create({ overwrite: true });
    file.write(content);
    return file.uri;
  }

  const uri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: FileSystem.EncodingType?.UTF8 || 'utf8',
  });
  return uri;
}

// Escapa celulas CSV com ponto e virgula (padrao Excel PT-BR)
function csvCell(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  return `"${text}"`;
}

export async function exportReportCSV(blocks = [], periodDays = 7) {
  const headers = [
    'Data',
    'Inicio',
    'Atividade',
    'Categoria',
    'Modo',
    'Planejado (min)',
    'Real (min)',
    'Energia (1-3)',
    'Humor',
    'Motivo do Desvio',
    'Observacoes',
  ];

  const rows = blocks.map((b) =>
    [
      b.date,
      b.planned_start,
      b.title,
      b.category,
      (b.execution_mode || 'focused') === 'parallel' ? 'Paralela' : 'Focada',
      b.planned_minutes || 0,
      b.actual_minutes || 0,
      b.energy_level || '',
      b.mood_tag || '',
      b.deviation_reason || '',
      b.notes || '',
    ]
      .map(csvCell)
      .join(';')
  );

  // BOM UTF-8 (\uFEFF) garante acentos perfeitos ao abrir no Excel
  const csvContent = `\uFEFF${headers.map(csvCell).join(';')}\n${rows.join('\n')}`;
  const filename = `RealTine_Relatorio_${periodDays}d_${getTodayISO()}.csv`;
  const uri = await writeCacheFile(filename, csvContent);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Compartilhamento indisponível neste dispositivo.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Exportar relatório CSV do RealTine',
  });
}

export async function exportReportPDF(blocks = [], periodDays = 7, userName = 'Usuário RealTine') {
  const realism = calculateRealismIndex(blocks);
  const categories = getCategoryAnalytics(blocks);
  const energyStats = getEnergyByCategory(blocks);
  const totalReal = blocks.reduce((sum, b) => sum + (Number(b.actual_minutes) || 0), 0);

  const catRowsHtml = categories
    .map(
      (c) => `
      <tr>
        <td>${c.name}</td>
        <td>${formatMinutes(c.planned)}</td>
        <td>${formatMinutes(c.actual)}</td>
        <td>${c.factor ? `${c.factor}x` : '-'}</td>
      </tr>`
    )
    .join('');

  const energyRowsHtml = energyStats.length
    ? energyStats
        .map(
          (e) => `
        <tr>
          <td>${e.name}</td>
          <td>${e.avg} / 3.0</td>
          <td>${e.impact}</td>
        </tr>`
        )
        .join('')
    : '<tr><td colspan="3">Sem registros de energia neste período.</td></tr>';

  const blockRowsHtml = blocks
    .slice(0, 60)
    .map(
      (b) => `
      <tr>
        <td>${b.date}</td>
        <td>${b.planned_start || '-'}</td>
        <td>${b.title}${(b.execution_mode || 'focused') === 'parallel' ? ' (Paralela)' : ''}</td>
        <td>${b.category}</td>
        <td>${formatMinutes(b.planned_minutes)}</td>
        <td>${formatMinutes(b.actual_minutes)}</td>
        <td>${b.deviation_reason || '-'}</td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
          .header { border-bottom: 3px solid #FF6B00; padding-bottom: 12px; margin-bottom: 20px; }
          .brand { font-size: 26px; font-weight: 900; margin: 0; }
          .brand span { color: #FF6B00; }
          .meta { color: #4B5563; font-size: 12px; margin-top: 4px; }
          .kpis { display: flex; gap: 12px; margin-bottom: 20px; }
          .kpi { flex: 1; background: #F3F4F6; border-radius: 10px; padding: 12px; text-align: center; }
          .kpi-val { font-size: 20px; font-weight: 800; color: #111827; }
          .kpi-lbl { font-size: 11px; color: #6B7280; margin-top: 4px; }
          h2 { font-size: 15px; color: #111827; margin: 20px 0 8px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #E5E7EB; padding: 6px 8px; text-align: left; }
          th { background: #181C23; color: #FFFFFF; }
        </style>
      </head>
      <body>
        <div class="header">
          <p class="brand">Real<span>Tine</span></p>
          <p class="meta">Auditoria de Rotina (${periodDays} dias) • ${userName} • Gerado em ${getTodayISO()}</p>
        </div>

        <div class="kpis">
          <div class="kpi">
            <div class="kpi-val">${realism}%</div>
            <div class="kpi-lbl">Índice de Realismo</div>
          </div>
          <div class="kpi">
            <div class="kpi-val">${blocks.length}</div>
            <div class="kpi-lbl">Atividades Registradas</div>
          </div>
          <div class="kpi">
            <div class="kpi-val">${formatMinutes(totalReal)}</div>
            <div class="kpi-lbl">Tempo Real Total</div>
          </div>
        </div>

        <h2>Previsto vs. Realizado por Categoria</h2>
        <table>
          <thead>
            <tr><th>Categoria</th><th>Previsto</th><th>Realizado</th><th>Fator Real</th></tr>
          </thead>
          <tbody>${catRowsHtml || '<tr><td colspan="4">Sem dados no período.</td></tr>'}</tbody>
        </table>

        <h2>Impacto na Energia por Categoria</h2>
        <table>
          <thead>
            <tr><th>Categoria</th><th>Energia Média</th><th>Tendência</th></tr>
          </thead>
          <tbody>${energyRowsHtml}</tbody>
        </table>

        <h2>Detalhamento das Atividades</h2>
        <table>
          <thead>
            <tr><th>Data</th><th>Início</th><th>Atividade</th><th>Cat.</th><th>Previsto</th><th>Real</th><th>Desvio</th></tr>
          </thead>
          <tbody>${blockRowsHtml || '<tr><td colspan="7">Sem registros.</td></tr>'}</tbody>
        </table>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Compartilhamento indisponível neste dispositivo.');
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Exportar relatório PDF do RealTine',
  });
}
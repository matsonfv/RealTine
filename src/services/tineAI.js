import { DEFAULT_CATEGORIES } from '../data/defaultData';
import {
  calculateRealismIndex,
  filterBlocksByLastDays,
  formatMinutes,
  getCategoryAnalytics,
  getEnergyByCategory,
  getTodayISO,
} from '../utils/helpers';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function buildMultiDayContext(blocks = [], activeDate = getTodayISO()) {
  const dayBlocks = blocks.filter((b) => b.date === activeDate);
  const weekBlocks = filterBlocksByLastDays(blocks, 7);

  const dayLines = dayBlocks.length
    ? dayBlocks.map((b) => {
        const diff = (b.actual_minutes || 0) - (b.planned_minutes || 0);
        return `- [id=${b.id}] (${b.planned_start}) [${b.category}] "${b.title}" | Previsto: ${b.planned_minutes}m | Feito: ${b.actual_minutes}m (diff ${diff}m) | Status: ${b.status}${b.deviation_reason ? ` | Motivo: ${b.deviation_reason}` : ''}`;
      })
    : ['Nenhum bloco cadastrado nesta data.'];

  const weekRealism = calculateRealismIndex(weekBlocks);
  const catStats = getCategoryAnalytics(weekBlocks)
    .map((c) => `${c.name}: previsto ${formatMinutes(c.planned)} / real ${formatMinutes(c.actual)}${c.factor ? ` (${c.factor}x)` : ''}`)
    .join('; ');

  const energySummary = getEnergyByCategory(weekBlocks)
    .map((e) => `${e.name}: ${e.avg}/3 (${e.impact})`)
    .join('; ');

  const reasonCounts = weekBlocks.reduce((acc, b) => {
    if (b.deviation_reason) acc[b.deviation_reason] = (acc[b.deviation_reason] || 0) + 1;
    return acc;
  }, {});
  const topReasons = Object.entries(reasonCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([r, c]) => `${r} (${c}x)`)
    .join(', ');

  return `DATA ATIVA NA TELA: ${activeDate} (Hoje real: ${getTodayISO()})
BLOCOS DO DIA ATIVO (use exatamente o "id" ao editar/reagendar/excluir):
${dayLines.join('\n')}

RESUMO DOS ÚLTIMOS 7 DIAS (${weekBlocks.length} registros):
- Realismo semanal: ${weekRealism}%
- Por categoria: ${catStats || 'sem dados suficientes'}
- Energia por categoria: ${energySummary || 'sem check-ins de energia'}
- Maiores causas de desvio na semana: ${topReasons || 'nenhum motivo registrado'}`;
}

export async function askTine(
  userMessage,
  blocks = [],
  chatHistory = [],
  activeDate = getTodayISO()
) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('SUA_CHAVE')) {
    return {
      reply:
        'Configure sua chave gratuita da API Gemini no arquivo .env (EXPO_PUBLIC_GEMINI_API_KEY) e reinicie com "npx expo start -c".',
      blocksToCreate: [],
      blocksToUpdate: [],
      blocksToDelete: [],
    };
  }

  const validCategories = DEFAULT_CATEGORIES.map((c) => c.name).join(', ');
  const contextText = buildMultiDayContext(blocks, activeDate);

  const systemPrompt = `Você é a Tine 2.0, agente de IA embarcada no aplicativo RealTine.
Tom de voz: direto, leve, empático e baseado em dados reais (em português do Brasil).

RETORNE SEMPRE UM JSON VÁLIDO NESTE FORMATO EXATO:
{
  "reply": "Resposta clara e objetiva ao usuário",
  "blocksToCreate": [
    {
      "title": "Nome",
      "category": "Escolha entre: ${validCategories}",
      "date": "YYYY-MM-DD (opcional, padrão data ativa)",
      "plannedStart": "HH:MM",
      "plannedMinutes": 45,
      "actualMinutes": 0,
      "isUnplanned": false,
      "executionMode": "focused",
      "deviationReason": null,
      "notes": ""
    }
  ],
  "blocksToUpdate": [
    {
      "id": "UUID exato do bloco listado no contexto",
      "title": "opcional",
      "plannedStart": "HH:MM opcional",
      "plannedMinutes": 60,
      "actualMinutes": 0,
      "date": "YYYY-MM-DD opcional"
    }
  ],
  "blocksToDelete": ["UUID exato do bloco a excluir"]
}

REGRAS IMPORTANTES:
- Se for apenas uma pergunta ou pedido de diagnóstico semanal, deixe os 3 arrays vazios [].
- Para reagendar/empurrar tarefas (ex: "empurre minhas tarefas da tarde em 30 minutos"), calcule o novo horário HH:MM de cada bloco afetado e retorne em "blocksToUpdate" usando o "id" exato do contexto.
- Para excluir uma atividade específica, retorne o "id" exato em "blocksToDelete".
- Nunca invente IDs que não estejam listados no contexto abaixo.

${contextText}`;

  const recentHistory = chatHistory.slice(-6).map((msg) => ({
    role: msg.sender === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));

  try {
    const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        generationConfig: { responseMimeType: 'application/json' },
        contents: [...recentHistory, { role: 'user', parts: [{ text: userMessage }] }],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || 'Falha na comunicação com a Gemini API.');
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();

    try {
      const parsed = JSON.parse(cleaned);
      return {
        reply: parsed.reply || 'Pronto!',
        blocksToCreate: Array.isArray(parsed.blocksToCreate) ? parsed.blocksToCreate : [],
        blocksToUpdate: Array.isArray(parsed.blocksToUpdate) ? parsed.blocksToUpdate : [],
        blocksToDelete: Array.isArray(parsed.blocksToDelete) ? parsed.blocksToDelete : [],
      };
    } catch {
      return {
        reply: rawText || 'Não consegui estruturar a resposta agora.',
        blocksToCreate: [],
        blocksToUpdate: [],
        blocksToDelete: [],
      };
    }
  } catch (error) {
    console.error('Erro na agente Tine 2.0:', error);
    return {
      reply: `Tive um problema pra responder agora (${error.message}).`,
      blocksToCreate: [],
      blocksToUpdate: [],
      blocksToDelete: [],
    };
  }
}
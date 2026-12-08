import { DEFAULT_CATEGORIES } from '../data/defaultData';
import {
  calculateRealismIndex,
  filterBlocksByLastDays,
  formatMinutes,
  getCategoryAnalytics,
  getEnergyByCategory,
  getTodayISO,
} from '../utils/helpers';
import { fetchGeminiWithRetry, getTineErrorReply } from './geminiRequest';
import { getWeekRangeISO, WEEKDAY_LABELS } from './recurrenceService';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function buildMultiDayContext(
  blocks = [],
  activeDate = getTodayISO(),
  recurrences = [],
  scheduleSettings = {}
) {
  const { start: weekStart, end: weekEnd } = getWeekRangeISO(activeDate);
  const dayBlocks = blocks.filter((b) => b.date === activeDate);
  const weekBlocks = blocks.filter((b) => b.date >= weekStart && b.date <= weekEnd);

  const dayLines = dayBlocks.length
    ? dayBlocks.map((b) => {
        const diff = (b.actual_minutes || 0) - (b.planned_minutes || 0);
        return `- [id=${b.id}] (${b.planned_start}) [${b.category}] "${b.title}" | Previsto: ${b.planned_minutes}m | Feito: ${b.actual_minutes}m (diff ${diff}m) | Status: ${b.status}${b.deviation_reason ? ` | Motivo: ${b.deviation_reason}` : ''}`;
      })
    : ['Nenhum bloco cadastrado nesta data.'];

  const weekLines = weekBlocks.length
    ? weekBlocks.map((b) => {
        const recurrence = b.recurrence_id ? ' | ocorrência recorrente' : '';
        return `- [id=${b.id}] ${b.date} (${WEEKDAY_LABELS[new Date(`${b.date}T12:00:00`).getDay()]}) ${b.planned_start} [${b.category}] "${b.title}" | ${b.planned_minutes}m | status=${b.status}${recurrence}`;
      })
    : ['Nenhum bloco cadastrado nesta semana.'];
  const recurringLines = recurrences.filter((rule) => rule.active !== false).map((rule) => {
    const weekdays = (rule.weekdays || []).map((day) => WEEKDAY_LABELS[Number(day)]).join(', ');
    return `- [id=${rule.id}] "${rule.title}" | dias: ${weekdays} | ${rule.planned_start} | ${rule.planned_minutes}m | início=${rule.starts_on}${rule.ends_on ? ` | fim=${rule.ends_on}` : ' | sem data final'}`;
  });
  const dailyLoadLines = Array.from(new Set(weekBlocks.map((block) => block.date))).map((date) => {
    const focusedMinutes = weekBlocks
      .filter((block) => block.date === date && block.execution_mode !== 'parallel')
      .reduce((total, block) => total + (Number(block.planned_minutes) || 0), 0);
    return `- ${date}: ${formatMinutes(focusedMinutes)} planejados`;
  });

  const lastSevenDays = filterBlocksByLastDays(blocks, 7);
  const weekRealism = calculateRealismIndex(lastSevenDays);
  const catStats = getCategoryAnalytics(lastSevenDays)
    .map((c) => `${c.name}: previsto ${formatMinutes(c.planned)} / real ${formatMinutes(c.actual)}${c.factor ? ` (${c.factor}x)` : ''}`)
    .join('; ');

  const energySummary = getEnergyByCategory(lastSevenDays)
    .map((e) => `${e.name}: ${e.avg}/3 (${e.impact})`)
    .join('; ');

  const reasonCounts = lastSevenDays.reduce((acc, b) => {
    if (b.deviation_reason) acc[b.deviation_reason] = (acc[b.deviation_reason] || 0) + 1;
    return acc;
  }, {});
  const topReasons = Object.entries(reasonCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([r, c]) => `${r} (${c}x)`)
    .join(', ');

  return `DATA ATIVA NA TELA: ${activeDate} (Hoje real: ${getTodayISO()})
SEMANA DA DATA ATIVA: ${weekStart} a ${weekEnd}, de segunda a domingo.
LIMITE DIÁRIO FOCADO: ${Number(scheduleSettings.dailyLimitMinutes) || 480} minutos.
BLOCOS DO DIA ATIVO:
${dayLines.join('\n')}

TODOS OS BLOCOS DA SEMANA (use os IDs exatos para editar ou excluir uma ocorrência):
${weekLines.join('\n')}

REGRAS RECORRENTES ATIVAS (use os IDs exatos para editar ou cancelar uma série):
${recurringLines.length ? recurringLines.join('\n') : 'Nenhuma regra recorrente ativa.'}

CARGA PLANEJADA POR DIA:
${dailyLoadLines.length ? dailyLoadLines.join('\n') : 'Nenhuma atividade planejada.'}

RESUMO DOS ÚLTIMOS 7 DIAS (${lastSevenDays.length} registros):
- Realismo semanal: ${weekRealism}%
- Por categoria: ${catStats || 'sem dados suficientes'}
- Energia por categoria: ${energySummary || 'sem check-ins de energia'}
- Maiores causas de desvio na semana: ${topReasons || 'nenhum motivo registrado'}`;
}

export async function askTine(
  userMessage,
  blocks = [],
  chatHistory = [],
  activeDate = getTodayISO(),
  recurrences = [],
  scheduleSettings = {}
) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('SUA_CHAVE')) {
    return {
      reply:
        'Configure sua chave gratuita da API Gemini no arquivo .env (EXPO_PUBLIC_GEMINI_API_KEY) e reinicie com "npx expo start -c".',
      blocksToCreate: [],
      blocksToUpdate: [],
      blocksToDelete: [],
      recurrencesToCreate: [],
      recurrencesToUpdate: [],
      recurrencesToDelete: [],
    };
  }

  const validCategories = DEFAULT_CATEGORIES.map((c) => c.name).join(', ');
  const contextText = buildMultiDayContext(blocks, activeDate, recurrences, scheduleSettings);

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
      "date": "YYYY-MM-DD opcional",
      "category": "opcional",
      "notes": "opcional"
    }
  ],
  "blocksToDelete": ["UUID exato do bloco a excluir"],
  "recurrencesToCreate": [
    {
      "title": "Nome",
      "category": "Escolha entre: ${validCategories}",
      "weekdays": [1, 3, 5],
      "startsOn": "YYYY-MM-DD",
      "endsOn": null,
      "plannedStart": "HH:MM",
      "plannedMinutes": 45,
      "executionMode": "focused",
      "notes": ""
    }
  ],
  "recurrencesToUpdate": [
    {
      "id": "UUID exato da regra recorrente",
      "title": "opcional",
      "category": "opcional",
      "weekdays": [1, 3],
      "startsOn": "YYYY-MM-DD",
      "endsOn": "YYYY-MM-DD ou null",
      "plannedStart": "HH:MM opcional",
      "plannedMinutes": 45,
      "notes": "opcional"
    }
  ],
  "recurrencesToDelete": ["UUID exato da regra recorrente"]
}

REGRAS IMPORTANTES:
- Se for apenas uma pergunta ou pedido de diagnóstico semanal, deixe todos os arrays de ações vazios [].
- Para reagendar/empurrar tarefas (ex: "empurre minhas tarefas da tarde em 30 minutos"), calcule o novo horário HH:MM de cada bloco afetado e retorne em "blocksToUpdate" usando o "id" exato do contexto.
- Para criar uma atividade em outro dia desta semana, informe a data exata em "date".
- Atividades sem repetição devem ficar dentro da semana informada no contexto.
- Para recorrência semanal (ex: "toda segunda e quarta"), use "recurrencesToCreate" e weekdays como números: domingo=0, segunda=1, terça=2, quarta=3, quinta=4, sexta=5, sábado=6.
- Uma recorrência sem endsOn continua ativa; startsOn deve ser a primeira data válida, usando a data ativa como referência quando não houver outra.
- Edite ou exclua uma ocorrência específica usando o ID de "TODOS OS BLOCOS DA SEMANA". Para alterar/cancelar todas as futuras ocorrências, use o ID da regra em recurrencesToUpdate/recurrencesToDelete.
- Só edite ou exclua blocos com status "planned". Nunca altere blocos em execução ou concluídos.
- Se a pessoa pedir uma ação em uma série recorrente sem deixar claro se quer uma ocorrência ou toda a série, faça uma pergunta e mantenha os arrays de ações vazios.
- Não crie nem repita atividades se houver conflito de horário ou se o limite diário for ultrapassado sem avisar no texto da resposta.
- Nunca invente IDs que não estejam listados no contexto abaixo.

${contextText}`;

  const recentHistory = chatHistory.slice(-6).map((msg) => ({
    role: msg.sender === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));

  try {
    const response = await fetchGeminiWithRetry(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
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
        recurrencesToCreate: Array.isArray(parsed.recurrencesToCreate)
          ? parsed.recurrencesToCreate
          : [],
        recurrencesToUpdate: Array.isArray(parsed.recurrencesToUpdate)
          ? parsed.recurrencesToUpdate
          : [],
        recurrencesToDelete: Array.isArray(parsed.recurrencesToDelete)
          ? parsed.recurrencesToDelete
          : [],
      };
    } catch {
      return {
        reply: rawText || 'Não consegui estruturar a resposta agora.',
        blocksToCreate: [],
        blocksToUpdate: [],
        blocksToDelete: [],
        recurrencesToCreate: [],
        recurrencesToUpdate: [],
        recurrencesToDelete: [],
      };
    }
  } catch (error) {
    console.warn('Falha ao consultar a agente Tine 2.0:', error.message);
    return {
      reply: getTineErrorReply(error),
      blocksToCreate: [],
      blocksToUpdate: [],
      blocksToDelete: [],
      recurrencesToCreate: [],
      recurrencesToUpdate: [],
      recurrencesToDelete: [],
    };
  }
}
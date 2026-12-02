import { DEFAULT_CATEGORIES } from '../data/defaultData';
import { calculateRealismIndex, formatMinutes, getTodayISO } from '../utils/helpers';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function buildRoutineContext(blocks) {
  const today = getTodayISO();
  const todayBlocks = blocks.filter((b) => b.date === today);

  if (todayBlocks.length === 0) {
    return `Data de hoje: ${today}. O usuário ainda não cadastrou blocos hoje.`;
  }

  const realism = calculateRealismIndex(todayBlocks);
  const lines = todayBlocks.map((b) => {
    const diff = (b.actual_minutes || 0) - (b.planned_minutes || 0);
    const diffText = diff === 0 ? 'exato' : diff > 0 ? `+${diff}min além` : `${diff}min abaixo`;
    return `- [${b.category}] ${b.title} (${b.planned_start}): Planejado ${formatMinutes(b.planned_minutes)} | Real ${formatMinutes(b.actual_minutes)} (${diffText}) | Status: ${b.status}${b.deviation_reason ? ` | Motivo: ${b.deviation_reason}` : ''}`;
  });

  return `Data: ${today}\nÍndice de Realismo de hoje: ${realism}%\nBlocos registrados:\n${lines.join('\n')}`;
}

export async function askTine(userMessage, blocks = [], chatHistory = []) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes('SUA_CHAVE')) {
    return {
      reply:
        'Minha chave da API Gemini ainda não foi configurada no .env (EXPO_PUBLIC_GEMINI_API_KEY). Gere uma chave gratuita no Google AI Studio e rode "npx expo start -c".',
      blocksToCreate: [],
    };
  }

  const validCategories = DEFAULT_CATEGORIES.map((c) => c.name).join(', ');
  const routineSummary = buildRoutineContext(blocks);

  const systemPrompt = `Você é a Tine, agente de IA embarcada no aplicativo RealTine.
Seu papel: auditora de rotina pessoal — direta, empática e prática. Responda em português do Brasil.

REGRA DE RESPOSTA OBRIGATÓRIA (JSON):
Retorne SEMPRE um JSON válido neste formato exato:
{
  "reply": "Sua resposta objetiva ao usuário",
  "blocksToCreate": [
    {
      "title": "Nome da atividade",
      "category": "Escolha apenas entre: ${validCategories}",
      "plannedStart": "HH:MM (ex: 14:00)",
      "plannedMinutes": 45,
      "actualMinutes": 0,
      "isUnplanned": false,
      "deviationReason": null,
      "notes": ""
    }
  ]
}

REGRAS DE CRIAÇÃO:
- Se o usuário apenas fizer uma pergunta ou pedir análise, retorne "blocksToCreate": [].
- Se o usuário pedir para criar, agendar, adicionar ou registrar uma ou mais atividades (ex: "crie um bloco de estudo às 19h por 1h" ou "estudei 50 min em vez de 30 min porque me distraí"), preencha "blocksToCreate" corretamente e confirme na "reply" que já adicionou à aba Hoje.
- Se não for informado um horário, estime um horário coerente no formato HH:MM.

DADOS REAIS DO USUÁRIO HOJE:
${routineSummary}`;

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
        generationConfig: {
          responseMimeType: 'application/json',
        },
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
        reply: parsed.reply || 'Pronto! Analisei sua solicitação.',
        blocksToCreate: Array.isArray(parsed.blocksToCreate) ? parsed.blocksToCreate : [],
      };
    } catch {
      return { reply: rawText || 'Não consegui processar agora.', blocksToCreate: [] };
    }
  } catch (error) {
    console.error('Erro na agente Tine:', error);
    return {
      reply: `Tive um problema para responder agora (${error.message}). Verifique sua conexão.`,
      blocksToCreate: [],
    };
  }
}
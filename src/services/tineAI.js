import { calculateRealismIndex, formatMinutes, getTodayISO } from '../utils/helpers';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

// Monta um resumo compacto da rotina real do usuario para a Tine responder com base em fatos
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
    return 'Minha chave da API Gemini ainda não foi configurada no arquivo .env (EXPO_PUBLIC_GEMINI_API_KEY). Gere uma chave gratuita no Google AI Studio e reinicie o Expo com "npx expo start -c".';
  }

  const routineSummary = buildRoutineContext(blocks);

  const systemPrompt = `Você é a Tine, agente de IA embarcada no aplicativo RealTine.
Seu papel: atuar como auditora de rotina pessoal — direta, empática, analítica e sem clichês motivacionais.
Sempre responda em português do Brasil, de forma objetiva (máximo 2 parágrafos curtos ou lista enxuta).
Use os dados reais abaixo do usuário para apontar desvios, padrões de subestimação e sugestões concretas de recalibragem:

${routineSummary}`;

  // Envia apenas as ultimas 6 mensagens para manter a resposta rapida e dentro da cota gratuita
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
        contents: [
          ...recentHistory,
          { role: 'user', parts: [{ text: userMessage }] },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || 'Falha na comunicação com a Gemini API.');
    }

    return (
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      'Não consegui gerar uma análise agora. Tente reformular sua pergunta.'
    );
  } catch (error) {
    console.error('Erro na agente Tine:', error);
    return `Tive um problema para analisar seus dados agora (${error.message}). Verifique sua conexão com a internet.`;
  }
}
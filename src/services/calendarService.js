import { addDaysISO, formatDateISO, getTodayISO } from '../utils/helpers';

// Converte data iCal (ex: 20261203T143000Z ou 20261203T143000) em objeto Date local
function parseICalDate(rawVal) {
  const clean = String(rawVal || '').trim();
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!match) return null; // Ignora eventos de "dia inteiro" sem horario especifico

  const [, y, m, d, hh, mm, ss, isUtc] = match;
  if (isUtc === 'Z') {
    return new Date(Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss));
  }
  return new Date(+y, +m - 1, +d, +hh, +mm, +ss);
}

function unescapeICalText(str = '') {
  return str
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

// Busca o arquivo .ics e extrai eventos com horario dos proximos 7 dias
export async function fetchGoogleCalendarEvents(icsUrl, daysAhead = 7) {
  const url = String(icsUrl || '').trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    throw new Error('Cole uma URL válida do Google Calendar (formato iCal .ics).');
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Não foi possível acessar a agenda. Verifique se o link iCal está correto.');
  }

  const rawText = await response.text();
  if (!rawText.includes('BEGIN:VCALENDAR')) {
    throw new Error('O link informado não retornou um calendário iCal (.ics) válido.');
  }

  // Desdobra linhas quebradas do padrao RFC 5545
  const unfolded = rawText.replace(/\r?\n[ \t]/g, '');
  const eventChunks = unfolded.split('BEGIN:VEVENT').slice(1);

  const minDate = getTodayISO();
  const maxDate = addDaysISO(minDate, daysAhead);
  const events = [];

  for (const chunk of eventChunks) {
    const body = chunk.split('END:VEVENT')[0] || '';
    const lines = body.split(/\r?\n/);

    let summary = '';
    let dtStartRaw = '';
    let dtEndRaw = '';

    for (const line of lines) {
      if (line.startsWith('SUMMARY')) {
        summary = line.substring(line.indexOf(':') + 1);
      } else if (line.startsWith('DTSTART')) {
        dtStartRaw = line.substring(line.indexOf(':') + 1);
      } else if (line.startsWith('DTEND')) {
        dtEndRaw = line.substring(line.indexOf(':') + 1);
      }
    }

    const startDate = parseICalDate(dtStartRaw);
    if (!startDate) continue;

    const endDate = parseICalDate(dtEndRaw) || new Date(startDate.getTime() + 60 * 60000);
    const dateISO = formatDateISO(startDate);

    if (dateISO < minDate || dateISO > maxDate) continue;

    const durationMins = Math.max(15, Math.round((endDate - startDate) / 60000));
    const plannedStart = `${String(startDate.getHours()).padStart(2, '0')}:${String(
      startDate.getMinutes()
    ).padStart(2, '0')}`;

    events.push({
      title: unescapeICalText(summary) || 'Compromisso Google Calendar',
      date: dateISO,
      plannedStart,
      plannedMinutes: Math.min(durationMins, 480),
      category: 'Trabalho',
      categoryColor: '#A855F7',
      notes: 'Importado do Google Calendar',
    });
  }

  return events.sort((a, b) =>
    `${a.date} ${a.plannedStart}`.localeCompare(`${b.date} ${b.plannedStart}`)
  );
}
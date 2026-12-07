import { addDaysISO, getBlockDivergence, getTodayISO } from './helpers';

export function evaluateGamification(blocks = [], shutdownDates = []) {
  const focusedDone = blocks.filter(
    (b) =>
      (b.execution_mode || 'focused') !== 'parallel' &&
      (Number(b.planned_minutes) || 0) > 0 &&
      (Number(b.actual_minutes) || 0) > 0
  );

  // Blocos que ficaram dentro da margem realista de +/- 15%
  const preciseBlocks = focusedDone.filter((b) => getBlockDivergence(b).type === 'exact');
  const energyCheckins = blocks.filter((b) => Number(b.energy_level) >= 1).length;
  const uniqueShutdowns = Array.from(new Set(shutdownDates || []));

  // Pontuacao focada em precisao e constancia
  const xp = preciseBlocks.length * 25 + uniqueShutdowns.length * 30 + energyCheckins * 10;
  const level = Math.floor(xp / 150) + 1;
  const xpInLevel = xp % 150;
  const levelProgress = Math.round((xpInLevel / 150) * 100);

  // Dias validos para sequencia (pelo menos 1 bloco preciso OU fechamento do dia)
  const validDays = new Set([
    ...preciseBlocks.map((b) => b.date),
    ...uniqueShutdowns,
  ]);

  let streak = 0;
  let cursor = getTodayISO();
  if (!validDays.has(cursor)) {
    cursor = addDaysISO(cursor, -1); // Mantem a sequencia viva enquanto o dia de hoje nao acabou
  }
  while (validDays.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }

  const badges = [
    {
      id: 'first_precise',
      title: 'Mira Calibrada',
      desc: 'Conclua 1 bloco dentro de ±15%',
      icon: 'locate-outline',
      unlocked: preciseBlocks.length >= 1,
    },
    {
      id: 'five_precise',
      title: 'Relógio Humano',
      desc: '5 blocos dentro da margem realista',
      icon: 'stopwatch-outline',
      unlocked: preciseBlocks.length >= 5,
    },
    {
      id: 'streak_3',
      title: 'Constância Real',
      desc: '3 dias seguidos de precisão',
      icon: 'flame-outline',
      unlocked: streak >= 3,
    },
    {
      id: 'night_guardian',
      title: 'Guardião da Noite',
      desc: 'Conclua 3 Rituais de Fechamento',
      icon: 'moon-outline',
      unlocked: uniqueShutdowns.length >= 3,
    },
    {
      id: 'self_aware',
      title: 'Mapa de Energia',
      desc: 'Faça 5 check-ins de energia',
      icon: 'battery-charging-outline',
      unlocked: energyCheckins >= 5,
    },
    {
      id: 'master_15',
      title: 'Anti-Ilusão',
      desc: '15 blocos calibrados na meta',
      icon: 'trophy-outline',
      unlocked: preciseBlocks.length >= 15,
    },
  ];

  return {
    xp,
    level,
    xpInLevel,
    levelProgress,
    streak,
    preciseCount: preciseBlocks.length,
    shutdownCount: uniqueShutdowns.length,
    badges,
  };
}
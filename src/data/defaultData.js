// Categorias padrao com cores distintas para leitura rapida nos cards
export const DEFAULT_CATEGORIES = [
  { name: 'Estudo', color: '#38BDF8', icon: 'book-outline' },
  { name: 'Trabalho', color: '#A855F7', icon: 'briefcase-outline' },
  { name: 'Saúde', color: '#22C55E', icon: 'fitness-outline' },
  { name: 'Lazer', color: '#F59E0B', icon: 'game-controller-outline' },
  { name: 'Casa', color: '#EC4899', icon: 'home-outline' },
  { name: 'Imprevisto', color: '#EF4444', icon: 'alert-circle-outline' },
];

// Motivos de desvio selecionaveis em 1 toque
export const DEVIATION_REASONS = [
  'Subestimei o tempo',
  'Interrupção externa',
  'Distração / Procrastinação',
  'Imprevisto urgente',
  'Retrabalho / Dificuldade',
  'Terminei antes do previsto',
];


// Niveis de energia (1 = drenou, 2 = neutro, 3 = recarregou)
export const ENERGY_LEVELS = [
  { value: 1, label: 'Baixa', icon: 'battery-dead-outline', color: '#EF4444' },
  { value: 2, label: 'Ok', icon: 'battery-half-outline', color: '#F59E0B' },
  { value: 3, label: 'Alta', icon: 'battery-charging-outline', color: '#22C55E' },
];

export const MOOD_TAGS = [
  'Focado',
  'Leve',
  'Cansado',
  'Ansioso',
  'Satisfeito',
];
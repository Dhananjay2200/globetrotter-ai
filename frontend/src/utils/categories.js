/**
 * Short, user-friendly category labels and category-wise color combinations
 * for the public frontend UI (compatible with both Light & Dark modes).
 */
export const SHORT_CATEGORY_LABELS = {
  'Historical Monuments & Heritage Sites': 'Heritage & Monuments',
  'Waterfalls, Mountains & Natural Wonders': 'Nature & Mountains',
  'Hidden Gems & Unexplored Places': 'Hidden Gems',
  'Festivals & Cultural Traditions': 'Festivals & Culture',
  'Local Cuisines & Culinary Journeys': 'Food & Cuisine',
  'Travel Experiences & Immersive Activities': 'Experiences',
  'Road Trips & Scenic Itineraries': 'Road Trips',
  'Adventure Tourism & Extreme Expeditions': 'Adventure',
  'Wildlife, Safaris & National Parks': 'Wildlife & Safaris',
  'Ancient Civilizations & Historic Cities': 'Historic Cities',
  'Seasonal & Winter/Summer Escapes': 'Seasonal Escapes',
  'Budget Travel & Backpacker Guides': 'Budget Travel',
  'Coastal Escapes & Island Wonders': 'Beaches & Islands',
};

export const CATEGORY_COLOR_MAP = {
  'Historical Monuments & Heritage Sites': {
    badge: 'bg-amber-500/20 text-amber-700 border border-amber-500/40',
    solid: 'bg-amber-600 text-white border border-amber-400/50',
    dot: 'bg-amber-500',
    card: '!bg-amber-500/[0.14] !border-amber-500/45 hover:!border-amber-500/75',
  },
  'Waterfalls, Mountains & Natural Wonders': {
    badge: 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40',
    solid: 'bg-emerald-600 text-white border border-emerald-400/50',
    dot: 'bg-emerald-500',
    card: '!bg-emerald-500/[0.14] !border-emerald-500/45 hover:!border-emerald-500/75',
  },
  'Hidden Gems & Unexplored Places': {
    badge: 'bg-violet-500/20 text-violet-600 border border-violet-500/40',
    solid: 'bg-violet-600 text-white border border-violet-400/50',
    dot: 'bg-violet-500',
    card: '!bg-violet-500/[0.14] !border-violet-500/45 hover:!border-violet-500/75',
  },
  'Festivals & Cultural Traditions': {
    badge: 'bg-rose-500/20 text-rose-600 border border-rose-500/40',
    solid: 'bg-rose-600 text-white border border-rose-400/50',
    dot: 'bg-rose-500',
    card: '!bg-rose-500/[0.14] !border-rose-500/45 hover:!border-rose-500/75',
  },
  'Local Cuisines & Culinary Journeys': {
    badge: 'bg-orange-500/20 text-orange-600 border border-orange-500/40',
    solid: 'bg-orange-600 text-white border border-orange-400/50',
    dot: 'bg-orange-500',
    card: '!bg-orange-500/[0.14] !border-orange-500/45 hover:!border-orange-500/75',
  },
  'Travel Experiences & Immersive Activities': {
    badge: 'bg-teal-500/20 text-teal-600 border border-teal-500/40',
    solid: 'bg-teal-600 text-white border border-teal-400/50',
    dot: 'bg-teal-500',
    card: '!bg-teal-500/[0.14] !border-teal-500/45 hover:!border-teal-500/75',
  },
  'Road Trips & Scenic Itineraries': {
    badge: 'bg-indigo-500/20 text-indigo-600 border border-indigo-500/40',
    solid: 'bg-indigo-600 text-white border border-indigo-400/50',
    dot: 'bg-indigo-500',
    card: '!bg-indigo-500/[0.14] !border-indigo-500/45 hover:!border-indigo-500/75',
  },
  'Adventure Tourism & Extreme Expeditions': {
    badge: 'bg-red-500/20 text-red-600 border border-red-500/40',
    solid: 'bg-red-600 text-white border border-red-400/50',
    dot: 'bg-red-500',
    card: '!bg-red-500/[0.14] !border-red-500/45 hover:!border-red-500/75',
  },
  'Wildlife, Safaris & National Parks': {
    badge: 'bg-lime-500/20 text-lime-700 border border-lime-500/40',
    solid: 'bg-lime-600 text-white border border-lime-400/50',
    dot: 'bg-lime-500',
    card: '!bg-lime-500/[0.14] !border-lime-500/45 hover:!border-lime-500/75',
  },
  'Ancient Civilizations & Historic Cities': {
    badge: 'bg-purple-500/20 text-purple-600 border border-purple-500/40',
    solid: 'bg-purple-600 text-white border border-purple-400/50',
    dot: 'bg-purple-500',
    card: '!bg-purple-500/[0.14] !border-purple-500/45 hover:!border-purple-500/75',
  },
  'Seasonal & Winter/Summer Escapes': {
    badge: 'bg-sky-500/20 text-sky-600 border border-sky-500/40',
    solid: 'bg-sky-600 text-white border border-sky-400/50',
    dot: 'bg-sky-500',
    card: '!bg-sky-500/[0.14] !border-sky-500/45 hover:!border-sky-500/75',
  },
  'Budget Travel & Backpacker Guides': {
    badge: 'bg-green-500/20 text-green-700 border border-green-500/40',
    solid: 'bg-green-600 text-white border border-green-400/50',
    dot: 'bg-green-500',
    card: '!bg-green-500/[0.14] !border-green-500/45 hover:!border-green-500/75',
  },
  'Coastal Escapes & Island Wonders': {
    badge: 'bg-cyan-500/20 text-cyan-600 border border-cyan-500/40',
    solid: 'bg-cyan-600 text-white border border-cyan-400/50',
    dot: 'bg-cyan-500',
    card: '!bg-cyan-500/[0.14] !border-cyan-500/45 hover:!border-cyan-500/75',
  },
};

const DEFAULT_CATEGORY_STYLE = {
  badge: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--pill-border)]',
  solid: 'bg-[#6A3483] text-white border border-[#F2B84B]/40',
  dot: 'bg-[#6A3483]',
  card: '',
};

export function getShortCategoryLabel(category) {
  if (!category) return '';
  return SHORT_CATEGORY_LABELS[category] || category;
}

export function getCategoryStyle(category) {
  if (!category) return DEFAULT_CATEGORY_STYLE;
  return CATEGORY_COLOR_MAP[category] || DEFAULT_CATEGORY_STYLE;
}

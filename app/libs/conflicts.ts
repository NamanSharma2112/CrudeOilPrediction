import type { NewsEvent, Strait } from '@/app/hooks/useConflicts';

/** The conflicts shown one by one. Which event belongs where: backend/conflict_news.py. */
export const CONFLICTS = [
  {
    id: 'iran',
    title: 'Iran and the Strait of Hormuz',
    why: 'In normal times about a fifth of the world’s oil leaves the Persian Gulf through this strait. The pipelines around it can carry only part of that.',
  },
  {
    id: 'ukraine',
    title: 'Russia and Ukraine',
    why: 'Russia is one of the three largest oil producers. Sanctions and strikes on its refineries and ports change how much reaches the market.',
  },
  {
    id: 'red-sea',
    title: 'Yemen and the Red Sea',
    why: 'The Houthis can hit ships in the Bab el-Mandeb, on the way to the Suez Canal. Avoiding it means sailing around Africa. They also fire at Saudi Arabia, the largest oil exporter.',
  },
  {
    id: 'israel',
    title: 'Israel, Gaza and Lebanon',
    why: 'Little oil is produced here. The price reacts when the fighting threatens to draw in Iran or its neighbours.',
  },
  {
    id: 'caribbean',
    title: 'Venezuela and Cuba',
    why: 'Venezuela has the largest known oil reserves in the world. Cuba depends on imported fuel.',
  },
] as const;

export type ConflictId = (typeof CONFLICTS)[number]['id'];

export const STRAIT_NAMES: Record<string, string> = {
  hormuz: 'Strait of Hormuz',
  'bab-el-mandeb': 'Bab el-Mandeb',
  suez: 'Suez Canal',
  'good-hope': 'Cape of Good Hope',
  bosporus: 'Bosporus',
  malacca: 'Strait of Malacca',
  panama: 'Panama Canal',
};

/** Tankers a day in the latest week, and how that compares with the usual number. */
export function traffic({ weeks, usual }: Pick<Strait, 'weeks' | 'usual'>) {
  const now = weeks.at(-1)!.tankers;
  const share = now / usual;
  const state =
    share < 0.1 ? 'Almost no tankers'
    : share < 0.6 ? 'Far fewer than usual'
    : share < 0.9 ? 'Fewer than usual'
    : share <= 1.1 ? 'About as usual'
    : 'More than usual';
  return { now, usual, change: (share - 1) * 100, state };
}

/**
 * The move in percent that options are priced for over some trading days: the
 * price stays within it about two times out of three. `yearly` is the OVX index,
 * the same for a year of 252 trading days.
 */
export function expectedMove(yearly: number, tradingDays = 5): number {
  return yearly * Math.sqrt(tradingDays / 252);
}

/** 15.5 → "16%". Chances near the ends aren't rounded to impossible or certain. */
export function chance(percent: number): string {
  if (percent < 1) return '<1%';
  if (percent > 99) return '>99%';
  return `${Math.round(percent)}%`;
}

/** The wars without a card of their own, each with its latest event; most recent first. */
export function otherWars(events: NewsEvent[]): { name: string; count: number; latest: NewsEvent }[] {
  const wars = new Map<string, NewsEvent[]>();
  for (const event of events) {
    if (event.war && !event.conflict && event.group) wars.set(event.group, [...(wars.get(event.group) ?? []), event]);
  }
  return [...wars]
    .map(([name, own]) => ({
      name,
      count: own.length,
      latest: own.reduce((a, b) => (b.date > a.date ? b : a)),
    }))
    .sort((a, b) => b.latest.date.localeCompare(a.latest.date) || b.count - a.count);
}

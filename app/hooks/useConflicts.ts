import { usePublished } from '@/app/hooks/useForecast';
import type { ConflictId } from '@/app/libs/conflicts';

/** What backend/conflict_news.py, odds.py and straits.py publish. */

export interface NewsEvent {
  date: string;
  /** What Wikipedia files it under, such as "Siege of Taiz", or "". */
  topic: string;
  /** The war as a whole, such as "Sudanese civil war", or "". */
  group: string;
  conflict: ConflictId | null;
  war: boolean;
  oil: boolean;
  text: string;
  sources: { name: string; url: string }[];
}

export interface Question {
  conflict: ConflictId | 'oil';
  question: string;
  /** The chance that it happens by the date, or stays so until then. */
  kind: 'by' | 'until';
  chances: { date: string; percent: number }[];
}

export interface Strait {
  id: string;
  /** Tankers a day in the year to compare with. */
  usual: number;
  /** Tankers a day, averaged over the week that ends on the date. */
  weeks: { date: string; tankers: number }[];
}

export function useNews() {
  return usePublished<{ from: string; events: NewsEvent[] }>('news');
}

export function useOdds() {
  return usePublished<{ questions: Question[] }>('odds');
}

export function useStraits() {
  return usePublished<{ until: string; usual_year: number; straits: Strait[] }>('straits');
}

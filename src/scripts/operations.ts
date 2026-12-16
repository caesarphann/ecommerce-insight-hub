// Operations tab (Milestone 2 shell): KPI tiles only; the charts come in Milestone 6 (DECISIONS #37).
import { startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';

void startPage([], (store) => {
  const tiles = makeTiles(store, ['late_rate', 'deliv_days', 'review_score', 'lost_rate']);
  return () => tiles();
});

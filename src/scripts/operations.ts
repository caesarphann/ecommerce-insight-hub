// Operations tab: KPI tiles and the order funnel with its window toggle (CP asked for the funnel here, DECISIONS #41). More charts: Milestone 6.
import { startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { funnelView } from '../lib/funnelview';

void startPage(['trend'], (store) => {
  const tiles = makeTiles(store, ['late_rate', 'deliv_days', 'review_score', 'lost_rate']);
  const funnel = funnelView(store);
  return (empty) => { tiles(); funnel(empty); };
});

// Operations tab: KPI tiles and the order funnel with its window toggle (CP asked for the funnel here, DECISIONS #41). The other charts are in opscharts.ts (Milestone 6).
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { funnelView } from '../lib/funnelview';
import { stateMap } from '../lib/statemap';
import { opsCharts } from './opscharts';
import { deliveryByMonth, lateByState } from './evidence';

void startPage(['trend', 'map', 'lost', 'target', 'distd', 'ship', 'lsell', 'cancel', 'review', 'lwday', 'back', 'same', 'lstate', 'dmonth'], (store) => {
  const tiles = makeTiles(store, ['late_rate', 'deliv_days', 'review_score', 'lost_rate']);
  const funnel = funnelView(store);
  const map = stateMap(store, $('c-map'));
  const ops = opsCharts(store);
  const states = lateByState(store);
  const monthly = deliveryByMonth(store);
  return (empty) => { tiles(); funnel(empty); if (!empty) { ops(); states(); monthly(); map(); } };
});

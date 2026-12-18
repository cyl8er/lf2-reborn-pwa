import { CLASSIC_STAGES } from './classicAssets.js';

// Stage Mode waves & visual swatch accents for all 9 classic LF2 stages
const STAGE_EXTRA = {
  hkc: {
    accent: '#f59e0b',
    skyBottom: '#1e3a5f',
    waves: [
      { triggerX: 160, enemies: ['bandit', 'bandit', 'hunter'], items: ['bat'] },
      { triggerX: 320, enemies: ['bandit', 'mark', 'hunter', 'jack'], items: ['milk', 'knife'] },
      { triggerX: 480, enemies: ['davis', 'dennis', 'bandit'], boss: 'davis', items: ['beer', 'milk'] },
    ],
  },
  lf: {
    accent: '#4ade80',
    skyBottom: '#1e4d3e',
    waves: [
      { triggerX: 320, enemies: ['bandit', 'bandit', 'hunter'], items: ['rock'] },
      { triggerX: 1100, enemies: ['hunter', 'mark', 'bandit', 'monk'], items: ['milk', 'boomerang'] },
      { triggerX: 2100, enemies: ['woody', 'rudolf', 'hunter'], boss: 'rudolf', items: ['beer', 'milk'] },
    ],
  },
  sp: {
    accent: '#ef4444',
    skyBottom: '#2d3340',
    waves: [
      { triggerX: 300, enemies: ['bandit', 'mark', 'bandit'], items: ['bat', 'knife'] },
      { triggerX: 1050, enemies: ['mark', 'sorcerer', 'hunter', 'knight'], items: ['milk'] },
      { triggerX: 1750, enemies: ['louis', 'louisEX', 'knight'], boss: 'louisEX', items: ['milk', 'beer'] },
    ],
  },
  gw: {
    accent: '#fb923c',
    skyBottom: '#9a3412',
    waves: [
      { triggerX: 300, enemies: ['hunter', 'monk', 'sorcerer'], items: ['boomerang'] },
      { triggerX: 1050, enemies: ['firen', 'bandit', 'hunter', 'mark'], items: ['milk', 'ice_sword'] },
      { triggerX: 1750, enemies: ['freeze', 'firen', 'firzen'], boss: 'firzen', items: ['milk', 'beer'] },
    ],
  },
  qi: {
    accent: '#38bdf8',
    skyBottom: '#0369a1',
    waves: [
      { triggerX: 300, enemies: ['bandit', 'hunter', 'jack'], items: ['bat'] },
      { triggerX: 1050, enemies: ['deep', 'henry', 'jan'], items: ['milk', 'beer'] },
      { triggerX: 1750, enemies: ['bat', 'justin', 'sorcerer'], boss: 'bat', items: ['milk', 'beer'] },
    ],
  },
  ft: {
    accent: '#dc2626',
    skyBottom: '#3f1219',
    waves: [
      { triggerX: 300, enemies: ['sorcerer', 'knight', 'justin'], items: ['ice_sword', 'milk'] },
      { triggerX: 1050, enemies: ['firzen', 'louisEX', 'sorcerer'], boss: 'firzen', items: ['milk', 'beer'] },
      { triggerX: 1750, enemies: ['julian', 'justin', 'knight'], boss: 'julian', items: ['milk', 'beer'] },
    ],
  },
  cuhk: {
    accent: '#a855f7',
    skyBottom: '#1e293b',
    waves: [
      { triggerX: 280, enemies: ['bandit', 'jack', 'hunter'], items: ['bat', 'milk'] },
      { triggerX: 780, enemies: ['davis', 'woody', 'john'], items: ['beer', 'boomerang'] },
      { triggerX: 1180, enemies: ['deep', 'dennis', 'henry'], boss: 'deep', items: ['milk', 'beer'] },
    ],
  },
  thv: {
    accent: '#eab308',
    skyBottom: '#422006',
    waves: [
      { triggerX: 280, enemies: ['bandit', 'bandit', 'mark'], items: ['rock', 'knife'] },
      { triggerX: 780, enemies: ['monk', 'hunter', 'jack', 'bandit'], items: ['milk'] },
      { triggerX: 1180, enemies: ['louis', 'knight', 'monk'], boss: 'louis', items: ['milk', 'beer'] },
    ],
  },
  bc: {
    accent: '#38bdf8',
    skyBottom: '#0f172a',
    waves: [
      { triggerX: 280, enemies: ['bandit', 'hunter', 'sorcerer'], items: ['bat'] },
      { triggerX: 760, enemies: ['firen', 'freeze', 'jan'], items: ['milk', 'ice_sword'] },
      { triggerX: 1120, enemies: ['julian', 'bat', 'firzen'], boss: 'julian', items: ['milk', 'beer'] },
    ],
  },
};

// Classic LF2 background layers start at y=128 (below the old 128px blue HUD bar).
// We offset Y by -128 so the stage fills our 794x422 viewport cleanly edge-to-edge!
export const LF2_HUD_Y_OFFSET = 128;

export const STAGES = CLASSIC_STAGES.map((st) => {
  const extra = STAGE_EXTRA[st.id] || STAGE_EXTRA.hkc;
  return {
    ...st,
    // Convert classic zboundary (in 794x550 coordinates) to our 794x422 arena coordinates!
    zMin: Math.max(150, st.zMin - LF2_HUD_Y_OFFSET),
    zMax: Math.min(410, st.zMax - LF2_HUD_Y_OFFSET),
    accent: extra.accent,
    skyBottom: extra.skyBottom,
    waves: extra.waves,
  };
});

export function getStageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}

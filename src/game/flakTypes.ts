import type { PlayerMode } from './constants';

export interface FlakShell {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  travel: number;
  damage: number;
  radius: number;
  clearRadius: number;
  mark: number;
  fuse: boolean;
  kind: 'main' | 'ciws';
  sourceMode: PlayerMode;
  trailAcc: number;
}

export interface FlakThreat {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  dist: number;
  radius: number;
}

export interface PendingEmpPulse {
  x: number;
  z: number;
  timer: number;
  radius: number;
  damage: number;
  mark: number;
  slow: number;
  slowFrac: number;
  sourceMode: PlayerMode;
}

import { financeTrack } from "./seeds/finance";
import { hrTrack } from "./seeds/hr";
import { opsTrack } from "./seeds/ops";
import { productTrack } from "./seeds/product";
import { rdTrack } from "./seeds/rd";
import { salesTrack } from "./seeds/sales";
import type { LevelId, TrackSeed } from "./types";

export const CLASSIC_TRACKS: TrackSeed[] = [hrTrack, salesTrack, rdTrack, opsTrack, financeTrack, productTrack];

export const DEFAULT_TRACK_ID = "hr";
export const DEFAULT_LEVEL_ID: LevelId = "L2";
export const DEFAULT_COMPARE: [LevelId, LevelId] = ["L2", "L3"];

export function cloneTracks(tracks: TrackSeed[]): TrackSeed[] {
  return structuredClone(tracks);
}

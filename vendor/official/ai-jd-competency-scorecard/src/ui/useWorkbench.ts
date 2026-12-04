import { useEffect, useMemo, useState } from "react";
import { CLASSIC_TRACKS, DEFAULT_COMPARE, DEFAULT_LEVEL_ID, DEFAULT_TRACK_ID, cloneTracks } from "../domain/catalog";
import { createDefaultConfig } from "../domain/config";
import { applyCultureMap, buildPositionMap, materializeLevel, patchLevelLabels, restoreGeneralFromSeeds } from "../domain/materialize";
import { loadState, saveState, type PersistedState } from "../domain/storage";
import { positionsToTracks } from "../domain/transfer";
import type { AppConfig, LevelId, Position, TagId, TrackSeed } from "../domain/types";
import { LEVEL_IDS, positionKey } from "../domain/types";
import { applyTagWeights } from "../domain/weights";

export type WorkMode = "editor" | "compare";

type WorkState = {
  mode: WorkMode;
  guideVisible: boolean;
  complianceOn: boolean;
  config: AppConfig;
  tracks: TrackSeed[];
  positions: Record<string, Position>;
  trackId: string;
  levelId: LevelId;
  compareLower: LevelId;
  compareUpper: LevelId;
  scores: Record<string, (number | null)[]>;
  status: string;
  classic: boolean;
};

function freshClassic(config: AppConfig) {
  const tracks = cloneTracks(CLASSIC_TRACKS);
  return {
    tracks,
    positions: buildPositionMap(tracks, config),
    trackId: DEFAULT_TRACK_ID,
    levelId: DEFAULT_LEVEL_ID,
    compareLower: DEFAULT_COMPARE[0],
    compareUpper: DEFAULT_COMPARE[1],
    scores: {} as Record<string, (number | null)[]>,
    classic: true,
  };
}

function init(): WorkState {
  const saved = loadState();
  if (!saved) {
    const config = createDefaultConfig();
    return { mode: "editor", guideVisible: true, complianceOn: true, config, status: "", ...freshClassic(config) };
  }
  const tracks = saved.tracks?.length ? saved.tracks : cloneTracks(CLASSIC_TRACKS);
  const trackId = tracks.some((track) => track.id === saved.trackId) ? saved.trackId : tracks[0]?.id ?? DEFAULT_TRACK_ID;
  return {
    mode: "editor",
    guideVisible: !saved.guideDismissed,
    complianceOn: saved.complianceOn,
    config: saved.config,
    tracks,
    positions: saved.positions,
    trackId,
    levelId: saved.levelId,
    compareLower: saved.compareLower,
    compareUpper: saved.compareUpper,
    scores: saved.scores ?? {},
    status: "",
    classic: saved.classic && !saved.tracks,
  };
}

function levelsIn(trackId: string, positions: Record<string, Position>): LevelId[] {
  return LEVEL_IDS.filter((levelId) => positions[positionKey(trackId, levelId)]);
}

export function useWorkbench() {
  const [state, setState] = useState(init);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const payload: PersistedState = {
        version: 1,
        config: state.config,
        tracks: state.classic ? null : state.tracks,
        positions: state.positions,
        trackId: state.trackId,
        levelId: state.levelId,
        compareLower: state.compareLower,
        compareUpper: state.compareUpper,
        scores: state.scores,
        guideDismissed: !state.guideVisible,
        complianceOn: state.complianceOn,
        classic: state.classic,
      };
      const error = saveState(payload);
      if (error) setState((current) => (current.status === error ? current : { ...current, status: error }));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [state]);

  const key = positionKey(state.trackId, state.levelId);
  const position = state.positions[key];
  const scores = useMemo(() => {
    const stored = state.scores[key] ?? [];
    const length = position?.competencies.length ?? 0;
    return Array.from({ length }, (_, index) => stored[index] ?? null);
  }, [state.scores, key, position?.competencies.length]);

  const lower = state.positions[positionKey(state.trackId, state.compareLower)];
  const upper = state.positions[positionKey(state.trackId, state.compareUpper)];

  function updatePosition(mutator: (position: Position) => Position) {
    setState((current) => {
      const currentKey = positionKey(current.trackId, current.levelId);
      const currentPosition = current.positions[currentKey];
      if (!currentPosition) return current;
      return { ...current, positions: { ...current.positions, [currentKey]: mutator(currentPosition) } };
    });
  }

  function selectTrack(trackId: string) {
    setState((current) => {
      if (current.trackId === trackId) return current;
      const available = levelsIn(trackId, current.positions);
      const levelId = available.includes(current.levelId) ? current.levelId : available[0] ?? current.levelId;
      const compareLower = available.includes(current.compareLower) ? current.compareLower : available[0] ?? current.compareLower;
      const compareUpper = available.includes(current.compareUpper) ? current.compareUpper : available[1] ?? current.compareUpper;
      return { ...current, trackId, levelId, compareLower, compareUpper };
    });
  }

  function selectLevel(levelId: LevelId) {
    setState((current) => ({ ...current, levelId }));
  }

  function toggleTag(tag: TagId) {
    updatePosition((current) => {
      const appliedTags = current.appliedTags.includes(tag)
        ? current.appliedTags.filter((item) => item !== tag)
        : [...current.appliedTags, tag];
      const supports = current.duties.some((duty) => Object.keys(duty.affinity).length > 0);
      if (!supports) return { ...current, appliedTags };
      return {
        ...current,
        appliedTags,
        duties: applyTagWeights(current.duties, appliedTags),
        competencies: applyTagWeights(current.competencies, appliedTags),
      };
    });
  }

  function setScore(index: number, score: number) {
    setState((current) => {
      const currentKey = positionKey(current.trackId, current.levelId);
      const length = current.positions[currentKey]?.competencies.length ?? 0;
      const previous = current.scores[currentKey] ?? Array.from({ length }, () => null);
      const next = Array.from({ length }, (_, itemIndex) => previous[itemIndex] ?? null);
      next[index] = score;
      return { ...current, scores: { ...current.scores, [currentKey]: next } };
    });
  }

  function fillScores(nextScores: number[]) {
    setState((current) => {
      const currentKey = positionKey(current.trackId, current.levelId);
      return { ...current, scores: { ...current.scores, [currentKey]: nextScores } };
    });
  }

  function loadClassic() {
    setState((current) => ({
      ...current,
      ...freshClassic(current.config),
      status: "已加载经典岗位库，当前岗位为高级薪酬专员。职级与素质词典配置仍保留。",
    }));
  }

  function restoreCurrent() {
    setState((current) => {
      const track = current.tracks.find((item) => item.id === current.trackId);
      if (!track) return current;
      const next = materializeLevel(track, current.levelId, current.config);
      const currentKey = positionKey(current.trackId, current.levelId);
      return {
        ...current,
        positions: { ...current.positions, [currentKey]: next },
        status: `已恢复「${next.title}」的标准表述。`,
      };
    });
  }

  function applyImported(imported: Position[], warnings: string[] = []) {
    setState((current) => {
      const labeled = imported.map((item) => {
        const meta = current.config.levels.find((level) => level.id === item.levelId);
        return meta ? { ...item, levelLadder: meta.ladderName } : item;
      });
      const tracks = positionsToTracks(labeled);
      const positions: Record<string, Position> = {};
      for (const item of labeled) positions[positionKey(item.trackId, item.levelId)] = item;
      const first = labeled[0];
      const available = levelsIn(first.trackId, positions);
      const pair = (
        [
          ["L1", "L2"],
          ["L2", "L3"],
          ["L3", "L4"],
        ] as [LevelId, LevelId][]
      ).find(([low, high]) => available.includes(low) && available.includes(high));
      return {
        ...current,
        tracks,
        positions,
        trackId: first.trackId,
        levelId: first.levelId,
        compareLower: pair?.[0] ?? first.levelId,
        compareUpper: pair?.[1] ?? first.levelId,
        scores: {},
        classic: false,
        status: warnings.length
          ? `已导入 ${labeled.length} 个岗位，并有 ${warnings.length} 条提示。权重和原文已按原值保留。`
          : `已导入 ${labeled.length} 个岗位。经典岗位库可随时重新加载。`,
      };
    });
  }

  function saveConfig(next: AppConfig) {
    setState((current) => {
      let positions = patchLevelLabels(current.positions, next);
      const turnedOn = next.useCultureForGeneral && !current.config.useCultureForGeneral;
      const turnedOff = !next.useCultureForGeneral && current.config.useCultureForGeneral;
      const cultureChanged = JSON.stringify(current.config.cultures) !== JSON.stringify(next.cultures);
      if (next.useCultureForGeneral && (turnedOn || cultureChanged)) positions = applyCultureMap(positions, next);
      if (turnedOff) positions = restoreGeneralFromSeeds(positions, current.tracks);
      return { ...current, config: next, positions, status: "职级与素质词典配置已生效。" };
    });
  }

  return {
    state,
    position,
    scores,
    lower,
    upper,
    setMode: (mode: WorkMode) => setState((current) => ({ ...current, mode })),
    dismissGuide: () => setState((current) => ({ ...current, guideVisible: false })),
    setCompliance: (complianceOn: boolean) => setState((current) => ({ ...current, complianceOn })),
    selectTrack,
    selectLevel,
    setCompare: (compareLower: LevelId, compareUpper: LevelId) => setState((current) => ({ ...current, compareLower, compareUpper })),
    toggleTag,
    updatePosition,
    setScore,
    fillScores,
    loadClassic,
    restoreCurrent,
    applyImported,
    saveConfig,
    setStatus: (status: string) => setState((current) => ({ ...current, status })),
    availableLevels: (trackId: string) => levelsIn(trackId, state.positions),
  };
}

export type Workbench = ReturnType<typeof useWorkbench>;

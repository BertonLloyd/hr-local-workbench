import { createDefaultConfig } from "./config";
import type { AppConfig, CultureItem, LevelId, Position, TagId, TrackSeed } from "./types";
import { LEVEL_IDS, positionKey } from "./types";
import { applyTagWeights } from "./weights";

export function applyCultureToPosition(position: Position, config: AppConfig): Position {
  const cultures = config.cultures.filter((item) => item.enabled && item.name.trim());
  let cursor = 0;
  return {
    ...position,
    competencies: position.competencies.map((item) => {
      if (item.kind !== "通用素质") return item;
      const culture: CultureItem | undefined = cultures[cursor];
      cursor += 1;
      if (!culture) return item;
      return {
        ...item,
        name: culture.name,
        s1: culture.s1,
        s3: culture.s3,
        s5: culture.s5,
        question: culture.question,
        probes: culture.probes,
      };
    }),
  };
}

export function materializeLevel(track: TrackSeed, levelId: LevelId, config: AppConfig, tags: TagId[] = []): Position {
  const level = track.levels.find((item) => item.levelId === levelId);
  if (!level) throw new Error(`缺少职级 ${track.name} ${levelId}`);
  const meta = config.levels.find((item) => item.id === levelId);
  const duties = applyTagWeights(
    level.duties.map((item, index) => ({
      id: `${track.id}-${levelId}-d${index}`,
      name: item.name,
      weight: item.weight,
      baseWeight: item.weight,
      deliverable: item.deliverable,
      affinity: item.affinity,
    })),
    tags,
  );
  const competencies = applyTagWeights(
    level.competencies.map((item, index) => ({
      id: `${track.id}-${levelId}-c${index}`,
      name: item.name,
      kind: item.kind,
      weight: item.weight,
      baseWeight: item.weight,
      target: item.target,
      s1: item.s1,
      s3: item.s3,
      s5: item.s5,
      question: item.question,
      probes: item.probes,
      affinity: item.affinity,
    })),
    tags,
  );
  const position: Position = {
    trackId: track.id,
    trackName: track.name,
    levelId,
    levelLadder: meta?.ladderName ?? "",
    levelCode: meta?.code ?? "",
    title: level.title,
    reportTo: level.reportTo,
    span: level.span,
    decision: level.decision,
    value: level.value,
    workScope: level.workScope,
    outputHeadline: level.outputHeadline,
    duties,
    hard: { ...level.hard },
    plus: { ...level.plus },
    competencies,
    appliedTags: [...tags],
  };
  return config.useCultureForGeneral ? applyCultureToPosition(position, config) : position;
}

export function buildPositionMap(tracks: TrackSeed[], config: AppConfig): Record<string, Position> {
  const map: Record<string, Position> = {};
  for (const track of tracks) {
    for (const levelId of LEVEL_IDS) {
      if (!track.levels.some((level) => level.levelId === levelId)) continue;
      map[positionKey(track.id, levelId)] = materializeLevel(track, levelId, config);
    }
  }
  return map;
}

export function patchLevelLabels(positions: Record<string, Position>, config: AppConfig): Record<string, Position> {
  const next: Record<string, Position> = {};
  for (const [key, position] of Object.entries(positions)) {
    const meta = config.levels.find((level) => level.id === position.levelId);
    next[key] = meta ? { ...position, levelLadder: meta.ladderName, levelCode: meta.code } : position;
  }
  return next;
}

export function applyCultureMap(positions: Record<string, Position>, config: AppConfig): Record<string, Position> {
  const next: Record<string, Position> = {};
  for (const [key, position] of Object.entries(positions)) next[key] = applyCultureToPosition(position, config);
  return next;
}

export function restoreGeneralFromSeeds(
  positions: Record<string, Position>,
  tracks: TrackSeed[],
): Record<string, Position> {
  const next: Record<string, Position> = {};
  for (const [key, position] of Object.entries(positions)) {
    const seed = tracks
      .find((track) => track.id === position.trackId)
      ?.levels.find((level) => level.levelId === position.levelId);
    if (!seed) {
      next[key] = position;
      continue;
    }
    let generalIndex = 0;
    next[key] = {
      ...position,
      competencies: position.competencies.map((item) => {
        if (item.kind !== "通用素质") return item;
        const source = seed.competencies.filter((comp) => comp.kind === "通用素质")[generalIndex];
        generalIndex += 1;
        if (!source) return item;
        return {
          ...item,
          name: source.name,
          s1: source.s1,
          s3: source.s3,
          s5: source.s5,
          question: source.question,
          probes: source.probes,
        };
      }),
    };
  }
  return next;
}

export function defaultConfigSnapshot(): AppConfig {
  return createDefaultConfig();
}

export interface LearningHistory {
  saved: string[];
  recent: string[];
}

const STORAGE_KEY = "physics-lab-learning-v1";

export function readHistory(): LearningHistory {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<LearningHistory>;
    const ids = (value: unknown): string[] => Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id)))]
      : [];
    return { saved: ids(data.saved), recent: ids(data.recent).slice(0, 10) };
  } catch {
    return { saved: [], recent: [] };
  }
}

export function writeHistory(history: LearningHistory): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // The current session remains usable when browser storage is unavailable.
  }
}

export function recordVisit(history: LearningHistory, id: string): LearningHistory {
  return { ...history, recent: [id, ...history.recent.filter((item) => item !== id)].slice(0, 10) };
}

export function toggleSaved(history: LearningHistory, id: string): LearningHistory {
  return {
    ...history,
    saved: history.saved.includes(id) ? history.saved.filter((item) => item !== id) : [...history.saved, id],
  };
}

/** Loads question banks on demand: one dynamic import (one chunk) per topic. */
import { loaders } from "../../../content/questions/guess-output/index.ts";
import type { GuessQuestion, TopicId } from "./types.ts";

const cache = new Map<TopicId, Promise<GuessQuestion[]>>();

export function loadTopic(id: TopicId): Promise<GuessQuestion[]> {
  let p = cache.get(id);
  if (!p) {
    p = loaders[id]();
    cache.set(id, p);
  }
  return p;
}

export async function loadTopics(ids: readonly TopicId[]): Promise<GuessQuestion[]> {
  return (await Promise.all(ids.map(loadTopic))).flat();
}

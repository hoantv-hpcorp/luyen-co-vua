import raw from "../../extractor/puzzles.json";

export interface Topic {
  id: string;
  title: string;
  goal: string;
  mateIn: number | null;
  count: number;
}

export interface Puzzle {
  id: number;
  topic: string;
  fen: string;
  hint: string;
  /** main line in SAN; the player makes moves 0, 2, 4... */
  solution: string[];
  /** accepted first moves in UCI */
  firstMoves: string[];
  /** mate in two: the defence to play after each accepted first move */
  replies: Record<string, string>;
}

export const topics = raw.topics as Topic[];
export const puzzles = raw.puzzles as unknown as Puzzle[];

export const puzzlesOf = (topicId: string) => puzzles.filter((p) => p.topic === topicId);

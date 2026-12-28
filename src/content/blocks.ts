import type { Block, Card } from './schema.ts';

/** Separat de validare, ca aplicația să nu includă și biblioteca de scheme. */
export function cardBlocks(card: Card): Block[] {
  switch (card.kind) {
    case 'learn': return [...card.teaser, ...(card.more ?? [])];
    case 'safety': return card.body;
    case 'exercise': return card.solution;
    case 'question': return card.explanation;
  }
}

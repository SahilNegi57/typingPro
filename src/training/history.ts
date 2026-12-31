type Deck = { remaining: string[]; recent: string[] };

// Only the current configuration's decks survive a shuffle. Copy them so
// cancelled setup previews never consume the active exercise's next draws.
export class DrawHistory {
  readonly words: string[];
  readonly scenes: string[];
  private readonly decks = new Map<string, Deck>();

  constructor(previous?: DrawHistory) {
    this.words = previous?.words.slice() ?? [];
    this.scenes = previous?.scenes.slice() ?? [];
    previous?.decks.forEach(({ remaining, recent }, name) => {
      this.decks.set(name, { remaining: remaining.slice(), recent: recent.slice() });
    });
  }

  bag(name: string, pool: readonly string[], random: () => number, previous: string) {
    let first = true;
    return () => {
      let deck = this.decks.get(name);
      if (!deck) {
        deck = { remaining: [], recent: [] };
        this.decks.set(name, deck);
      }
      const { remaining, recent } = deck;
      if (!remaining.length) remaining.push(...pool);
      const blocked = (value: string) => recent.includes(value) ||
        (first && !!previous && (previous.startsWith(value) || value.startsWith(previous)));
      let index = Math.floor(random() * remaining.length);
      if (blocked(remaining[index])) {
        // Only scan when the random candidate crosses the recent window.
        const allowed = remaining.filter(value => !blocked(value));
        if (allowed.length)
          index = remaining.indexOf(allowed[Math.floor(random() * allowed.length)]);
        else if (remaining.length > 1)
          index = remaining.findIndex(value => value !== recent.at(-1));
      }
      const value = remaining[index];
      remaining[index] = remaining[remaining.length - 1];
      remaining.pop();
      recent.push(value);
      if (recent.length > Math.min(5, pool.length - 1)) recent.shift();
      first = false;
      return value;
    };
  }
}

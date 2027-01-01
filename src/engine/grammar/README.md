# W3-A offline grammar resources

Import from `src/engine/grammar` at exercise setup. Production prose uses
the forms and semantics modules directly when building its length index.
W1 metadata remains sparse and independent.

- `lookup` returns reviewed senses for a spelling, including inflections.
  A sense has a base word, role, minimum difficulty and zero or more topics.
  Function words can be topic-neutral. Topics describe contexts, not permission
  to substitute one word for another.
- `actions` contains approved topic, subject, verb, object, preposition and
  place tuples. Keep each row together. `compatible` checks base words, with
  an optional place. `canModify` checks exact adjective and noun pairs.
- `nouns` maps singular nouns to plurals or null for a mass sense.
  `indefiniteArticle` takes a singular base, optional adjective and number.
  Null means no indefinite article. Definite reference is a later decision.
- `finiteVerb` takes a verb base and a subject spelling, including plural
  nouns and lowercase pronouns. For a progressive, agree the auxiliary
  `be` and use the main verb's third tuple item. The verb table stores
  third-person singular, past and present participle in that order.
- `allows` checks the actual lowercase spelling, including apostrophes, after
  inflection. Check every element separately, including articles, auxiliaries
  and prepositions. Apply topic constraints only to topical senses. Formatting
  and punctuation remain the caller's responsibility.
- `grammarPools` supplies W2-compatible weighted decks for a filter. Use
  `wordSelector` for isolated draws. An empty result means no match.
  Independent draws cannot establish semantic compatibility.

The higher of the W1 base and surface levels applies. Spellings absent from
W1 start at Easy, with explicit floors for contractions, shopper, professional
and programming senses. No W1 bank is extended. The index is fixed in size
and filtered pools are not cached.

Run `npx vitest run tests/grammar.test.ts` for regression fixtures and
`node --expose-gc scripts/measure-grammar.mjs` after building. The benchmark
shares the existing engine, excludes compilation and I/O, and reports a warm
median of 21 initializations after four warmups. Heap is an approximate
per-copy retained delta across 30 instances after forced collection.
The isolated minified module includes validation. Production size is measured
separately from the built HTML.

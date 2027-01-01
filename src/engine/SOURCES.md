# TypingPRo vocabulary sources

The five difficulty banks combine the following sources.

- TypingPRo v0.4.0 passage vocabulary and technical terms, moved unchanged into
  `vocabulary/legacy.ts`. The existing generator retains both arrays in their
  original order. W1 counts the three overlapping technical entries once and
  omits two passage terms from exercise banks.
- Original project additions, including everyday objects and actions, common
  contractions, compounds, and technical vocabulary.
- Selected entries adapted from [Lists of the most frequently used English words](https://github.com/david47k/top-english-wordlists)
  compiled by **david47k**, licensed under
  [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/).
  The compiler credits Google Books Ngrams English dataset 20120701, years
  1950–2012. The [mixed-case 20,000-word file](https://github.com/david47k/top-english-wordlists/blob/master/top_english_words_mixed_20000.txt)
  was used offline. Its downloaded SHA-256 was
  `b1e530d2fb12365fe13a7eefd4d9620b725dd68130c66b8765569d5a42cdc125`.

The CC BY license permits redistribution and adaptation with attribution.
Changes include selecting lowercase English candidates, excluding names,
fragments and unsuitable terms, deduplicating, grouping by difficulty,
combining with project additions and alphabetizing additions. No frequency
rank or grammar annotation from the source is shipped. Keep this credit,
the source and license links, and the description of changes with redistributed
data. The attribution in the source `index.html` is included in the
standalone production file.

Frequency in books is an imperfect proxy for conversational familiarity.
The banks contain inflected forms and both British and American spellings.
Difficulty reflects spelling, length, topic and editorial choices. A successful
validation run establishes structural integrity only. The vocabulary has not
had a complete independent linguistic or learner review.

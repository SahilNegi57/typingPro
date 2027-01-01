# W3-B offline Practice prose

Historical baseline. See the [current pipeline](../README.md) and
[W6 measurements](../W6.md) for subsequent changes.

Easy and Intermediate Common Words and Sentences enter `proseStream` in
`training/generate.ts`. The other content paths keep their existing generators.
Selected Keys still uses W2 pools. There is no keyboard subset in ordinary
prose setup. The final validator checks the difficulty alphabet and can also
check an explicit character set, including capitals and punctuation.

## Composition

Each difficulty builds its catalog on first use. W2 scenes remain available.
A thread holds a topic, alternative introductions and compatible continuations.
Within a thread the participants, objects, setting and tense are implicit in
the authored text. A generic topic match alone never licenses a combination.
For example, both endings about a train crossing a bridge belong to the same
habitual present scene. They cannot be used after an account of a train
stopping by a river. W3-A clauses use reviewed action triples, noun number,
agreement, modifier compatibility and sound-based article selection.

Sentence rounds choose one independent opening. The word-count path groups
whole scenes by length. It uses standalone lines for very short requests,
splits 26–37 words into two short scenes and varies lengths inside longer
exercises. Each 50-word timed block keeps two complete 25-word scenes.
The display still uses normal scored spaces between them. A change of scene
starts a fresh situation. A narrator and timeline do not span a session.

The W2 shuffled decks are private to the session and copied on Shuffle.
A bounded list tracks 23 recent passages. Selection favors fresh opening
sentences, avoids recent passages and penalizes the last five contexts and
the previous opening word. Small pools can exhaust those options. The
fallback is bounded to two traversals of the candidate deck. Restart replays
the existing Session blocks. No typing, timer or scoring handler changed.

## Reproduction

Run `npm run build`, then `node scripts/measure-prose.mjs --review`.
The benchmark uses seed 20270101 and one 50-word warm-up per level. Each
level streams 1,000 requests in a repeating sequence of 10, 25, 50, 100,
250, 500, 17, 34, 73 and 50 words. Both levels therefore cover 110,900 words.
It measures the local generator including selection and formatting, excluding
browser rendering. The review sample takes the first 50 distinct paragraphs
from the 50-word requests. Exact sentence comparisons retain punctuation.
Opening phrases use up to three lowercased words with final marks removed.
Global repeats include every occurrence after the first. Local repeats check
only the previous ten sentences. Run `node --expose-gc scripts/measure-grammar.mjs`
for the updated W3-A counts.

## Results

| Measurement | Easy | Intermediate |
| --- | ---: | ---: |
| Unique complete exercises out of 1,000 | 804 | 838 |
| Sentences | 9,658 | 12,902 |
| Distinct sentences | 215 | 287 |
| Global repeated sentences | 97.774% | 97.776% |
| Repeat within ten sentences | 0.062% | 0.070% |
| Distinct opening phrases | 197 | 270 |
| Mean words per sentence | 11.483 | 8.596 |
| Words per comma | 28.850 | 25.624 |
| Words per period | 11.483 | 11.778 |
| Words with 3–8 letters | 79.203% | 79.770% |
| Unsupported characters, incomplete endings, count errors | 0 | 0 |
| First setup and 50-word draw, ms | 20.026 | 13.259 |
| Median draw, ms | 0.033 | 0.033 |
| 95th percentile draw, ms | 0.304 | 0.307 |

Timing is one Node 24.15.0 run with other checks running on the same
machine. The first draw includes lazy compilation and is a single observation.
The single-file build grew from 6,571,090 to 6,603,222 bytes, or from
2,990,749 to 3,000,994 bytes with gzip. No package changes were needed.

## Linguistic review

I reviewed 50 distinct generated paragraphs per difficulty from the run
below. The first pass exposed echoing nouns such as "table" and "sink" and a
predictable question in the middle of many Intermediate scenes. I revised
the affected lines, introduced more alternatives for the second scene and
rechecked the changed sample. I also revised a bird call that was hard to
place in time and a follow-up about moving a sofa that lost the focus on
reading light.

The strongest examples use concrete details to carry the subject forward.
The bus ticket marks a place in a book. The delayed train gives the
travellers time for breakfast. The project partners decide who will speak.
A few exchanges still rely on shared background, such as the identities
of the driver and inspector in the mystery. Similar openings and outcomes
recur across widely separated exercises. The elbow answering the phone
is a memorable image and relatively conspicuous when repeated.

The 25-word format is particularly audible in Intermediate. Its first
timed scene retains the ten-word statement and five-word question required
by W2 regression coverage. Even with other rhythms later, questions are
common. Easy usually uses two sentences and keeps a steady beat. This can
sound measured over long sessions. Paragraphs are independent vignettes.
For W3-C, prioritize more distinct situations and dialogue shapes, then
evaluate topic transitions and sentence-level cooldowns in longer streams.

## Easy sample

1. Fresh bread came out of the oven just before lunch. Before we could cut a slice, the lovely smell had drawn everyone into the kitchen.

2. During the bus ride, a little girl reads a book beside her mother. She marks her place with a paper ticket when the bus stops.

3. After school, some children kick a ball against the wall behind the gym. A chalk mark on the wall shows them where to aim next.

4. Beyond the old bridge, a narrow road leads to the village. We often take that road to visit the small bakery beside the old mill.

5. Every stall at the market had fresh corn for sale. On the way home, we talked about cooking the corn over a fire that night.

6. A card from my friend came in the morning mail. Beside the stamp, she had drawn a tiny blue fish with a very big smile.

7. I packed a light jacket and a new book for the train ride. At the last minute, I added a bag of fresh green grapes.

8. Our new ball rolled under the gate during the game. A moment later, the man next door kindly threw it back with a big smile.

9. Someone had left a friendly dog outside the corner shop. When the shop door swung open again, its tail began to wag against the wall.

10. Every morning, our train crosses an old bridge just before the last stop. For a moment the only sound is the steady beat of wheels.

11. Our train stopped on a bridge above a quiet river. Across the water, a boy in a red cap waved both arms as we waited.

12. Every month, my friend writes a letter to her aunt across the sea. She leaves space at the bottom for a drawing of her cat.

13. An old letter fell out of my book last night. In the light of my lamp, I could just make out the faded blue writing.

14. After lunch, two friends drink tea on the narrow steps behind the shop. One brings a paper and reads the funny stories to the other.

15. To explain each new lesson, our teacher draws a picture on the board. Sometimes a single picture tells us more than a page of notes.

16. A strong kick sent our ball into the next garden. Just before we could reach the gate, a small brown dog ran away with it.

17. Fresh bread filled the kitchen with a lovely warm smell. While the loaf cooled, I cut some apples and made tea for the whole family.

18. Each month, my friend sits at her desk and writes to her aunt. Sometimes she slips a pressed flower between the pages before posting it.

19. Someone left a bowl of fruit on the office table. By the end of lunch, all that remained was a handful of small green apples.

20. After school, the children took their bikes to the park. They rode around the quiet pond and waved to their friends on the way home.

21. Before dawn, the baker mixes dough in a deep bowl beside the oven. Soon the whole room fills with the sweet smell of warm bread.

22. Once the paint was dry, I hung the new picture on the wall. It showed a little yellow house with a tall tree beside it.

23. Every morning, a little brown dog waits by the garden gate. He knows the sound of our steps on the short path to the bus.

24. The lake was very still and the sky was clear. After breakfast, we followed the path along the shore and watched the ducks swim by.

25. Water began to spread across the tiles under our sink. After a quick look, my mother found a thin crack in the cold water pipe.

26. Each month, my friend sits at her desk and writes to her aunt. She leaves space at the bottom for a drawing of her cat.

27. Every morning, our train crosses an old bridge just before the last stop. From my seat I can see the fishing boats near the shore.

28. My sister found a small kitten behind the garden wall. With a little help from our new neighbor, she found its owner just before dark.

29. On the hill, two children take turns flying a kite in the wind. Their dog chases the shadow of the kite across the soft grass.

30. During the bus ride, a little girl reads a book beside her mother. Her lips move a little as she sounds out the longer words.

31. Before the game began, we drew a white line across the grass. My little brother put his ball down and took a long step back.

32. On Sundays, two children fly a red kite in the field near home. Their dog chases the shadow of the kite across the soft grass.

33. Somebody called just as my hands sank into the dough. With flour all over my fingers, I used my elbow to answer the phone instead.

34. From the top of the hill, we could see the whole town. A red train was slowly making its way past the last few houses.

35. Our teacher brought an old clock to school this morning. Inside the case, we found a short note from the man who first made it.

36. My phone rang while I was busy making fresh bread. With flour all over my fingers, I used my elbow to answer the phone instead.

37. Behind the village shop, two old friends meet for a pot of tea. They take turns pouring the hot tea into two tiny blue cups.

38. Warm sand slipped between my toes as I walked along the empty beach. Near the rocks, a small crab hid under a piece of wood.

39. Every summer, a farmer brings a cart full of corn to the roadside. People stop on their way home to buy some for their dinner.

40. On the hill, two children take turns flying a kite in the wind. One holds the string while the other watches the long tail dance.

41. A strong kick sent our ball into the next garden. A moment later, the man next door kindly threw it back with a big smile.

42. Our class planted beans in small clay pots by the window. A week later, tiny green leaves began to rise out of the dark soil.

43. Each summer, a farmer sells fresh corn from a cart beside the road. People stop on their way home to buy some for their dinner.

44. By early evening, the street market was full of people buying fruit. We picked out some sweet red apples and a small basket of peaches.

45. Each evening, my sister reads a story to the little ones before bed. They like to guess how it ends before she turns the page.

46. On Sundays, two children fly a red kite in the field near home. One holds the string while the other watches the long tail dance.

47. At bedtime, my sister reads a short story to the two younger children. They like to guess how it ends before she turns the page.

48. My phone rang while I was busy making fresh bread. By the time I had washed my hands, the phone had already gone quiet again.

49. Our train came to a stop beside a wide river. Across the water, a boy in a red cap waved both arms as we waited.

50. To explain each new lesson, our teacher draws a picture on the board. Even the hardest parts seem simple once we see the whole picture.

## Intermediate sample

1. If we're inviting everyone, we'll need somewhere for the party. How about the community hall? We could decorate it with those lights from the garden.

2. Whatever we added earlier, it hasn't helped this soup much. Have we got any lemons? A little lemon juice might be just what it needs.

3. Before I submit these drawings, I'd appreciate a second opinion. Could you check the measurements? It's much easier to change things now than after delivery.

4. Outside my window, there's a bird making the strangest sound. Have you heard that call? It sounds exactly like someone whistling for a lost dog!

5. Although I'm still collecting clues, I've got a strong suspicion. Remember the missing train ticket? I'm beginning to think the driver knew about it too.

6. We've got visitors coming, and the spare room needs sheets. Where's the spare bedding kept? Perhaps it's in that big basket by the washing machine.

7. Before you leave, I've got a question about the homework. What's due on Friday morning? I remember something about a map of the local area.

8. Our train's been delayed, so we've got time for breakfast. Fancy something from the bakery? I'll watch the bags while you go and choose something.

9. My bike needs fixing, so I'll take the train tomorrow. When does it leave here? I need to be at the office by early afternoon.

10. The rain has stopped, and there's a rainbow over town. Can you see it too? I have never seen such bright colors in the sky!

11. Before I submit these drawings, I'd appreciate a second opinion. Could you check the measurements? I'm worried the table won't fit between those two windows.

12. It's getting late, but the sky is still bright outside. Shall we walk home together? We can take the path that runs behind the library.

13. The soup is ready, but I haven't set the table. Could you find the spoons? I left them in the drawer beside the kitchen sink.

14. I've tasted the soup, and it's missing something fairly important. Try a spoonful before I add anything else. Does it need a little more salt?

15. Unless you've got other plans, let's use that leftover rice. How about some fried rice? I'll chop the vegetables if you can find the eggs.

16. According to the board, our train won't leave until noon. Fancy something from the bakery? I'll watch the bags while you go and choose something.

17. I've brought my racket, but my shoes are still upstairs. Go on ahead if you like. I'll catch up with you down at the courts.

18. Whatever you're baking downstairs, it's making me feel hungry already. Are you making cinnamon rolls? I'll put the coffee on while you finish up here.

19. We've got some time, so let's visit the market nearby. What should we buy first? I would love some fresh fruit for our picnic tomorrow.

20. My phone is charging, and I've forgotten the street name. Did you save the address? We could look it up before we leave the house.

21. Unless I'm mistaken, we've seen that same fountain twice already. Should we ask for directions? There's someone selling flowers who might know the way back.

22. Since dawn, there's been a strange whistle in the garden. Have you heard that call? It sounds exactly like someone whistling for a lost dog!

23. We've tried fresh paper, but the printer's still making noises. Could you take a look? I'd rather ask for help than risk breaking something expensive.

24. I've recorded a message, but the background noise is terrible. I'll send a written version too. That way you won't have to guess what's missing.

25. Since dawn, there's been a strange whistle in the garden. Have you heard that call? I've been trying to work out which bird makes it.

26. We've got visitors coming, and the spare room needs sheets. Let's make up the beds now so we don't have to do it after dinner.

27. I've tried every button, but the screen is completely black. Can you see anything there? There's a faint outline if you look from this angle.

28. There's water everywhere, but I think I've found the leak. Where's the main water valve? I want to turn it off before we call somebody.

29. If we leave now, we'll catch the last ferry home. Have you packed your bag? I can carry it down to the boat for you.

30. Since your cousins are staying, we'll need some clean sheets. Let's make up the beds now so we don't have to do it after dinner.

31. When you're ready, we can take the long way home. How about a quick stop? I want to show you something down by the river.

32. There's water everywhere, but I think I've found the leak. Where's the main water valve? Let's get some towels before the water reaches the carpet.

33. It's stopped raining, and the path is almost dry again. Which route shall we take? We could try that new trail behind the swimming pool.

34. We've moved the sofa, and the room feels much bigger. Let's bring the lamp over here and see if there's enough light to read by.

35. Halfway through this mystery, I've finally spotted an important clue. Remember the missing train ticket? I'm beginning to think the driver knew about it too.

36. The lake is quiet, and I can't hear the wind. Did you hear that splash? I think a fish just jumped out of the water.

37. If you've got a moment, the printer needs your attention. Could you take a look? There's a corner of paper sticking out behind the tray.

38. Since your cousins are staying, we'll need some clean sheets. Where's the spare bedding kept? Perhaps it's in that big basket by the washing machine.

39. I'd buy this jacket, but the price tag is missing. Would you mind asking at the counter while I try it on with this scarf?

40. Since it's noisy here, my recording might sound rather strange. Can you hear me clearly? That's the old station clock you're hearing behind my voice!

41. According to the board, our train won't leave until noon. I'll check the new departure time again once we've had a chance to eat something.

42. Since we're partners, let's decide who should present our project. Would you like to start? Let's run through it together before the others get here.

43. Halfway through this mystery, I've finally spotted an important clue. Let's compare notes when we've both finished. I have a feeling you'll disagree with me!

44. Our flight leaves tomorrow, and I still haven't started packing. Where is the blue suitcase? I thought we put it away in the spare room.

45. I've borrowed a guitar, but one string sounds completely wrong. Do you have a tuner? I'd like to get it right before my lesson tomorrow.

46. I've checked both pockets, but my wallet isn't in either. Could you check the car? Maybe it slipped between the seats on our way here.

47. Before you leave, I've got a question about the homework. What's due on Friday morning? Somebody mentioned a drawing, but I didn't catch the details.

48. Beyond the pond, there's a fox hiding in the reeds. Can you see its tail? That's the closest one has ever come to the house!

49. I've emptied my bag, but my wallet is still missing. Could you check the car? Maybe it slipped between the seats on our way here.

50. My screen's gone dark, although the music is still playing. Can you see anything there? I'm hoping it's just a problem with the brightness settings.

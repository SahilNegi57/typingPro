export { vocabulary } from "../engine/vocabulary/legacy";

export const pangrams = `The quick brown fox jumps over the lazy dog.
Pack my box with five dozen liquor jugs.
The five boxing wizards jump quickly.
Sphinx of black quartz, judge my vow.
How vexingly quick daft zebras jump!
Waltz, bad nymph, for quick jigs vex.
Glib jocks quiz nymph to vex dwarf.
Jackdaws love my big sphinx of quartz.
The jay, pig, fox, zebra and my wolves quack!
Crazy Fredrick bought many very exquisite opal jewels.
We promptly judged antique ivory buckles for the next prize.
A quick movement of the enemy will jeopardize six gunboats.
All questions asked by five watched experts amaze the judge.
The job requires extra pluck and zeal from every young wage earner.
Six big devils from Japan quickly forgot how to waltz.
Two driven jocks help fax my big quiz.
Five quacking zephyrs jolt my wax bed.
Quick zephyrs blow, vexing daft Jim.
Bright vixens jump; dozy fowl quack.
Jinxed wizards pluck ivy from the big quilt.
A wizard's job is to vex chumps quickly in fog.
A very bad quack might jinx zippy fowls.
The lazy judge quietly packed six boxes of warm velvet for his neighbour.
Zoe watched six playful otters jump over a broken log beside the quiet fox.
My jazz band quickly drove past the quiet fox watching five sleepy ducks.
When Julia packed five extra bags, the sleepy zebra quit moving.
Zara quickly fixed the broken violin while James played a gentle song.
A quiet zebra watched six hungry foxes jump over a pile of dark logs.
Just beyond the quay, six zookeepers waved from a large fishing craft.
Zoe quickly packed five boxes of jam while the bright sun rose.
A jazz quartet played by the docks while six fishing boats moved upriver.
When Jack fixed the squeaky gate, Zoe brought a simple wooden lever.`.split(
  "\n",
);
export const alphabet = "abcdefghijklmnopqrstuvwxyz";
export function isPangram(text: string) {
  const letters = new Set(text.toLowerCase());
  return [...alphabet].every((c) => letters.has(c));
}
if (!pangrams.every(isPangram))
  throw Error("Incomplete alphabet in pangram library");

export const twisters = `She sells seashells by the seashore.
Red lorry, yellow lorry.
Peter Piper picked a peck of pickled peppers.
Six slippery seals slid slowly south.
Fresh fried fish, freshly fried fish.
Which wristwatches are Swiss wristwatches?
Betty bought a bit of better butter.
A proper copper coffee pot.
Three free throws flew through the hoop.
Green glass glows in green grass.
Tiny turtles turned toward the tide.
Bright blue boats bobbed by the bay.
Willow weavers weave wide wicker walls.
Seven shy sheep shared a shady shed.
Four frantic frogs found five fresh flies.
Can a clever cook clean a copper kettle?
The thin thread slipped through three thick thimbles.
Crisp crusts crackle on crunchy crackers.
Ruby rarely reads the railway rules right.
The cheerful chef chopped a chilly cherry.
Nine noisy neighbours noticed new noises.
Ten tired tigers took two tiny turns.
Fred fed four fluffy foxes fresh fruit.
Round rocks roll rapidly round rough roads.
Black bugs bumped into big blue buckets.
The steady drummer struck the striped drum.
Which witch wished for which white watch?
Pink petals piled up on the purple path.
Grace grew great green grapes in grey gravel.
Fifty fish flipped from five flat fishing boats.
Zoe zipped the zigzag zipper twice.
Larry left a little lemon loaf by the lake.
While Wendy wound the watch, Wallace washed the windows.
Did the quick cricket click before the clock could tick?
A small snail slid silently across six smooth stones.
Twelve tall tulips tilted toward the terrace.
Slowly rolling rollers rolled along the narrow rail.
Four fresh fig cakes fell from a folding table.
Quick cooks keep clean copper cups on kitchen counters.
Three thirsty thrushes threaded through the thicket.
Rory wrote the wrong route round the river.
Glenn gladly glued green glass to grey gloves.
Seven smart swimmers swapped striped swim shirts.`.split("\n");

// Each subject can perform each activity. Keep modifiers next to the
// verb they describe and avoid random word substitutions inside quotations.
const people = [
  "my brother",
  "the new neighbour",
  "our teacher",
  "the shopkeeper",
  "my friend",
  "the gardener",
  "our guide",
  "the librarian",
  "my cousin",
  "the driver",
  "the photographer",
  "our coach",
];
const tasks = [
  "packed a lunch",
  "wrote a letter",
  "made some tea",
  "found the keys",
  "opened the window",
  "took a short walk",
  "called a friend",
  "watered the plants",
  "drew a map",
  "read the news",
  "caught the bus",
  "took a photograph",
  "checked the time",
  "lit a candle",
  "closed the gate",
  "picked an apple",
  "bought a ticket",
  "fixed the lamp",
  "fed the birds",
  "waved to us",
  "baked some bread",
  "washed the cups",
  "moved the chair",
  "cleaned the desk",
  "played a tune",
  "picked up the mail",
  "left a note",
  "visited the market",
  "painted the fence",
  "tied a knot",
];
const departments = [
  "research", "finance", "education", "planning", "marketing", "transport",
  "engineering", "policy", "safety", "design", "operations", "development",
];
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
// Only build the requested sentence column. The common prose path needs none.
export function buildSentenceBank(level: number) {
  return people.flatMap((person, i) => tasks.map((task, j) => {
    const n = i * tasks.length + j;
    const subject = title(person);
    const department = departments[i];
    const short = [
      "we",
      "my dad",
      "our team",
      "the kids",
      "my aunt",
      "my son",
      "my mum",
      "my pal",
      "they",
      "the boys",
      "the girls",
      "you",
    ][i];
    const tail = [
      "run up the hill",
      "see the sun",
      "help out",
      "read a book",
      "find the key",
      "make a kite",
      "buy a hat",
      "fly a kite",
      "get a map",
      "draw a tree",
      "see the sea",
      "walk to the lake",
      "go home",
      "play a game",
      "pick a plum",
      "sit by the fire",
      "fix the bike",
      "ring the bell",
      "sing a song",
      "look at the sky",
      "wash the car",
      "bake a cake",
      "feed the dog",
      "open the gate",
      "use a pen",
      "take a bus",
      "plant a tree",
      "spot a fox",
      "build a hut",
      "swim in the pool",
    ][j];
    if (level === 0) {
      // Modal verbs work for singular and plural subjects alike.
      return [
        short + " can " + tail,
        "on a nice day " + short + " can " + tail,
        short + " will " + tail + " soon",
        "now " + short + " can " + tail,
        short + " may " + tail + " later",
      ][n % 5];
    }
    if (level === 1) return [
        `Before breakfast, ${person} ${task} and smiled at me.`,
        `${subject} ${task} before the sun went down.`,
        `While we were talking, ${person} ${task}.`,
        `${subject} ${task} as the clock struck ten.`,
        `Just after lunch, ${person} ${task} and took a break.`,
        `${subject} ${task} while the children played outside.`,
        `${subject} ${task} before the rest of us arrived.`,
    ][n % 7];
    if (level === 2) return [
        `${subject} ${task}, didn't they?`,
        `After lunch, ${person} ${task}.`,
        `It's sunny today, so ${person} ${task}.`,
        `Who knows why ${person} ${task}?`,
    ][n % 4];
    if (level === 3) return [
        `The ${department} team evaluated ${j + 3} proposals; ${j + 1} met all requirements.`,
        `At ${8 + i}:30, ${department} analysts presented results from ${j + 2} independent studies.`,
        `On May ${j + 1}, the ${department} department approved a ${i + 2}% increase.`,
    ][n % 3];
    return [
        `The final price ($${n + 19}.99) includes a ${i + 2}.5% discount on the annual subscription.`,
        `After ${j + 2} iterations, the CPU load fell by ${i + 3}.7% [see Appendix ${i + 1}].`,
        `The API returned "OK" for batch #${n + 1}, but the latency exceeded ${i + 1}.2 ms.`,
        `Set the tolerance to +/-${i + 1}.5% before testing module B-${j + 1} (version 2.0).`,
    ][n % 4];
  }));
}

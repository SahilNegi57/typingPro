// Null denotes a mass reading. Only the senses listed here are supported.
export const nouns = {
  child: "children", person: "people", woman: "women", man: "men",
  dog: "dogs", kitten: "kittens", clock: "clocks", porch: "porches",
  brother: "brothers", loaf: "loaves", bridge: "bridges", market: "markets",
  farmer: "farmers", phone: "phones", kite: "kites", postcard: "postcards",
  fruit: null, corn: null, dough: null, neighbor: "neighbors", fence: "fences",
  student: "students", teacher: "teachers", chef: "chefs", driver: "drivers",
  bird: "birds", friend: "friends", sister: "sisters", father: "fathers",
  mother: "mothers", family: "families", boy: "boys", girl: "girls",
  runner: "runners", player: "players", shopper: "shoppers", artist: "artists",
  reader: "readers", manager: "managers", researcher: "researchers",
  developer: "developers", engineer: "engineers", baker: "bakers",
  book: "books", lesson: "lessons", meal: "meals", nest: "nests", car: "cars",
  chair: "chairs", bicycle: "bicycles", mountain: "mountains", street: "streets",
  sky: "skies", egg: "eggs", apple: "apples", orange: "oranges", cup: "cups",
  bus: "buses", train: "trains", ball: "balls", shoe: "shoes", bag: "bags",
  letter: "letters", message: "messages", report: "reports", study: "studies",
  algorithm: "algorithms", program: "programs", server: "servers", file: "files",
  picture: "pictures", song: "songs", story: "stories", novel: "novels",
  walk: "walks", bed: "beds", room: "rooms", table: "tables", window: "windows",
  school: "schools", classroom: "classrooms", kitchen: "kitchens", park: "parks",
  tree: "trees", garden: "gardens", shop: "shops", station: "stations",
  office: "offices", lab: "labs", field: "fields", studio: "studios",
  home: "homes", hour: "hours", university: "universities", river: "rivers",
  sunlight: null, rain: null, bread: null, water: null, milk: null, tea: null,
  rice: null, breakfast: null, music: null, code: null, research: null,
} as const;

// Base (key), third-person singular, simple past, present participle.
export const verbs = {
  find: ["finds", "found", "finding"], bring: ["brings", "brought", "bringing"],
  sell: ["sells", "sold", "selling"], fly: ["flies", "flew", "flying"],
  mix: ["mixes", "mixed", "mixing"], cross: ["crosses", "crossed", "crossing"],
  share: ["shares", "shared", "sharing"], fix: ["fixes", "fixed", "fixing"],
  be: ["is", "was", "being"], have: ["has", "had", "having"],
  do: ["does", "did", "doing"], go: ["goes", "went", "going"],
  write: ["writes", "wrote", "writing"], read: ["reads", "read", "reading"],
  explain: ["explains", "explained", "explaining"],
  prepare: ["prepares", "prepared", "preparing"],
  build: ["builds", "built", "building"], park: ["parks", "parked", "parking"],
  drink: ["drinks", "drank", "drinking"], cook: ["cooks", "cooked", "cooking"],
  eat: ["eats", "ate", "eating"], make: ["makes", "made", "making"],
  take: ["takes", "took", "taking"], catch: ["catches", "caught", "catching"],
  drive: ["drives", "drove", "driving"], ride: ["rides", "rode", "riding"],
  buy: ["buys", "bought", "buying"], bake: ["bakes", "baked", "baking"],
  send: ["sends", "sent", "sending"], sing: ["sings", "sang", "singing"],
  draw: ["draws", "drew", "drawing"], paint: ["paints", "painted", "painting"],
  open: ["opens", "opened", "opening"], clean: ["cleans", "cleaned", "cleaning"],
  kick: ["kicks", "kicked", "kicking"], throw: ["throws", "threw", "throwing"],
  walk: ["walks", "walked", "walking"], run: ["runs", "ran", "running"],
  study: ["studies", "studied", "studying"], test: ["tests", "tested", "testing"],
  review: ["reviews", "reviewed", "reviewing"],
  conduct: ["conducts", "conducted", "conducting"],
  compile: ["compiles", "compiled", "compiling"],
  deploy: ["deploys", "deployed", "deploying"],
} as const;

export type Noun = keyof typeof nouns;
export type Verb = keyof typeof verbs;
export const pronouns = ["i", "you", "he", "she", "it", "we", "they"] as const;
type Pronoun = typeof pronouns[number];
type CountNoun = { [K in Noun]: typeof nouns[K] extends null ? never : K }[Noun];
export type Subject = Pronoun | Noun | typeof nouns[CountNoun];

export function nounForm(noun: Noun, number: "singular" | "plural") {
  return number === "plural" ? nouns[noun] : noun;
}

const plurals = new Set<string>(Object.values(nouns).filter(value => value !== null));
export function finiteVerb(verb: Verb, subject: Subject, tense: "present" | "past" = "present") {
  const pluralAgreement = subject === "we" || subject === "they" || subject === "you"
    || plurals.has(subject);
  const [third, past] = verbs[verb];
  if (tense === "past") return verb === "be" && pluralAgreement ? "were" : past;
  if (verb === "be") return pluralAgreement ? "are" : subject === "i" ? "am" : "is";
  return pluralAgreement || subject === "i" ? verb : third;
}

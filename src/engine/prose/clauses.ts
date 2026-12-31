import { finiteVerb, nounForm, type Noun, type Verb } from "../grammar/forms";
import { compatible, indefiniteArticle } from "../grammar/semantics";
import type { Adjective } from "../grammar/words";

// Only a reviewed action can fill a clause. The scene supplies its own
// determiner, tense and adjuncts. Mass objects take no indefinite article.
export function clause(
  determiner: "My" | "Our" | "A" | "Some" | "Two" | "The",
  subject: Noun, verb: Verb, object: Noun, adjective?: Adjective,
  tense: "past" | "present" = "past",
) {
  if (!compatible(subject, verb, object)) throw new RangeError("Unsupported action");
  const plural = determiner === "Two" || determiner === "Some";
  const actor = nounForm(subject, plural ? "plural" : "singular");
  if (!actor) throw new RangeError("Missing plural");
  const article = indefiniteArticle(object, adjective);
  const start = determiner === "A" && indefiniteArticle(subject) === "an" ? "An" : determiner;
  return [start, actor, finiteVerb(verb, actor, tense), article, adjective, object]
    .filter(Boolean).join(" ");
}

# W2-B vocabulary review

Reviewed 100 words without replacement from each assembled W1 bank before
editing. The snapshots below record the original draw order so that future
bank edits do not change the audit trail. The source and CC BY 3.0
attribution are in [SOURCES.md](SOURCES.md).

To reproduce on the pre-W2-B banks, reset the seed for each difficulty
and draw the first 100 positions with a partial Fisher–Yates shuffle.

```js
function sample(bank) {
  let n = 20261231;
  const words = bank.slice();
  for (let i = 0; i < 100; i++) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = i + Math.floor((n / 4294967296) * (words.length - i));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return words.slice(0, 100);
}
```

## Decisions

- Beginner had no clear spelling or safety problems in the sample. Inflections
  and the informal word “yum” are intentional.
- Easy and Intermediate exchanged “extent”, “phases” and “imposed” for
  “museums”, “pottery” and “towers”. Familiar concrete nouns fit Easy well.
- “Analytic”, “emergence” and “restraint” moved to Advanced. “Difference”,
  “neighbours” and “themselves” moved to Intermediate.
- “Ventricular” and “neurological” moved to Expert. “Consistency” and
  “revision” moved to Advanced. Scientific vocabulary such as “adsorption”
  and “asymptotic” remains in Expert.
- Replaced “cigarettes” and “ammunition” in the sample. A supplementary
  word search also identified “cigarette”, “revenge”, “casualties” and two
  potentially derogatory terms. Their replacements across the two banks are
  “sustainability”, “entrepreneurship”, “commute”, “souvenir”, “multicultural”,
  “coastline” and “craftsmanship”.

This sample and keyword review cannot establish suitability for all learners.
Automated validation covers spelling format, counts, uniqueness and character
coverage across all banks.

## Beginner

holds tub below six sing west won falls chair seven
which boats size makes lower homes like check key sold
lap mouse side busy cup sacks path will site true
wait woman stems wages cab zoom net nose whole rack
began roots fruit tied told wake leave many point goes
noted just value used clock made rings takes skin form
leaf good each life star felt turns was shoes walls
add faint pass bowl toe woods best type route shirt
oak sites late cross stops hope yet yum ham notes
never ways days about rope note actor gray wood buy

## Easy

sending essay hanger helped diving exists extent phases leather feature
travels helmets achieve telling tasks selling strict leader capable justify
spaceship tourist gravel imposed match decades afternoon vegetables handled easily
sources visited missing something variety experts chimney upstairs tucked broken
giraffe computer prefer recipes replied airship spoons target baskets purple
chief silly slowly simpler largest sweet circles oldest dancing badly
spaces puppy nodded stared marking master shaped steady flower stalls
enter outer worthy slippers design walked gardening shifted complete courses
centers cream slowest lessons months rugby wooden ducks bagel caramel
toward devoted listened eagle clothes trousers earth backyard visitor habits

## Intermediate

museums deputy eventual switching crosses detect dialect intake forgive stimulate
polished exercises switched preferred practices multiply persuade forecast burning tendency
outlet promised supplier facility governed skeleton rents regularly survival decides
exposure required treasure exchanged reference deserves chances pursued preserved sailed
emergence seventeen kissed well-known witness dealers overnight pottery restraint lecture
centuries northwest distinct designing fitting plural secretly unrelated consists analytic
ordering learner hiding paragraph towers traced available historian strength financial
deduction impact refusing obtaining convey saleable economy challenge seriously comments
budgets compact obvious flowing trembling mentally urgently abilities ambitions bodily
products cooperate formation alloys selected prophets crucial allowing actively energies

## Advanced

interstate contribute discovering sentenced considerably conventional cooperative historically enterprises resolving
correction distinctly absorbing noteworthy neurological interruption miniature enrollment bureaucracy simulated
maintained ornaments sandstone education expedition regulation preferably identifies scattering contacted
utilizing mysterious strengthen unskilled households converting cigarettes perceptions difference prominence
development reconcile impressions tenderness thoughtful accustomed manipulated neighbouring problematic indefinitely
cholesterol involuntary universities unexpectedly enhancing navigation qualifications successfully conception ammunition
mainstream incumbent flourished meaningful statements stationary uncertainty victorious responsive ventricular
contractors furthermore potentially landscapes confronting ornamental determinants undergone recommended competition
celestial complaints legendary entrepreneurs structured instructions themselves constructive ancestral businesses
outsiders consciously estimating constructs reasonable participant consultation alternatives neighbours discontent

## Expert

logarithmic consistency diffraction spectroscopy commit controller convex histogram engineering security
equipment divisor sphere nutrition nucleus loop mutable entropy bias stress
middleware oscilloscope solar electrolyte feedback revision potassium library specification conjecture
parameter microphone thermal network airfoil coupling calcium pathname horizontal radioactive
diagonal rendering infinity velocity virtual container modulus octagon proton integration
capacitor metabolism hypothesis framework evaluation nullable redundancy transfer complement asymptotic
modulation internet gigabyte multiplication terabyte artifact bandwidth storage signature sequence
crystal hexagon population adsorption conductor operator digital compiler resistance combination
cardinality compatibility millisecond fallback titanium lunar slope corrosion availability capacity
parser continuous firewall covariance renewable perimeter cryptography automated noise electromagnetism

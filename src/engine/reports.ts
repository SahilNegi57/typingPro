import { findings, shortSnippets, snippets } from "../training/passages";
import type { DrawHistory } from "../training/history";

// Fictional examples. A dated opening and its plain alternative both use
// ten words. The fifteen-word detail stays paired with the right subject.
const reports = [
  ["audit ended; costs fell.", "A joint purchasing agreement helped the department reduce its expenses.",
    "A bulk order reduced the unit price from $50 to $45 (a saving of 10%)."],
  ["survey closed; participation rose.", "The survey team compared attendance records with completed feedback forms.",
    "Of the 200 invited students, 160 replied: an overall response rate of 80% this term."],
  ["trial ended; measurements stabilized.", "Researchers measured each sample twice to check for inconsistent results.",
    "All five samples remained within 2% of the target mass (250 g) throughout the trial."],
  ["meeting ended; funding increased.", "Committee members set aside money for repairs before approving purchases.",
    "The revised allocation of $1,200 includes a 10% reserve ($120) for urgent repairs and maintenance."],
  ["review concluded; construction resumed.", "Planners revised the site layout after consulting residents and staff.",
    "The site plan now includes a 30-meter footpath and a sheltered entrance for staff vehicles.",
    "The new layout reserves 15% of the site for paths, gardens and shared outdoor seating."],
  ["study concluded; delays declined.", "A revised timetable shortened the wait between two connecting services.",
    "Average waiting time fell from 20 minutes to 15 minutes, a reduction of exactly 25%."],
  ["workshop ended; registration reopened.", "Registration for the next workshop opens after the spring break.",
    "Next month, the two-day training course will cost $80 per person (including materials and lunch).",
    "Participants receive a 20% discount on the standard two-day course fee of $100 (now $80)."],
  ["inspection ended; operations resumed.", "The maintenance team completed its annual inspection on Friday afternoon.",
    "Inspectors recorded three minor defects: two loose handles and a damaged sign near the entrance.",
    "Inspectors flagged 3 of the 100 fittings (3%) and arranged replacements before the building reopened."],
  ["seminar concluded; priorities shifted.", "Researchers selected several sites for a study of soil conditions.",
    "The next phase will examine long-term changes in soil moisture across four independent test sites.",
    "The next phase will examine a 7% decline in soil moisture across four test sites."],
  ["review concluded; testing continued.", "The prototype was too wide for the existing storage racks.",
    "Engineers reduced frame width by 5% (from 100 mm to 95 mm) without adding weight."],
  ["meeting ended; estimates changed.", "Our supplier offered a payment schedule for the remaining balance.",
    "The new forecast assumes three equal monthly payments of $400, bringing the total to $1,200.",
    "The supplier requested a 25% deposit ($300) on the order, leaving a balance of $900."],
  ["seminar ended; discussion continued.", "The panel considered how best to evaluate the proposed changes.",
    "Participants compared two approaches: a short pilot study and a six-month evaluation across several departments.",
    "Participants recommended a six-month pilot study involving 20% of the staff in each eligible department."],
] as const;

const shortReports = [
  ["Approved.", "Confirmed.", "Revised."],
  ["Registration closed.", "Costs declined.", "Funding increased."],
  ["The proposal passed.", "The deadline changed.", "Attendance remained stable."],
  ["The committee postponed voting.", "The annual review concluded.", "Operating costs declined slightly."],
  ["The revised schedule received approval.", "The budget includes training expenses.", "Preliminary results support further research."],
  ["The revised contract covers additional maintenance.", "Participants received a detailed written summary.", "Further research requires a larger sample."],
  ["The department requested a second independent review.", "Demand remained stable throughout the reporting period.", "The revised schedule allowed time for questions."],
  ["Our review identified several opportunities to reduce costs.", "The team documented each change to the design.", "The final report includes a detailed cost estimate."],
  ["The panel will consider additional evidence before voting again.", "Researchers compared the two methods under identical laboratory conditions.", "The committee requested quarterly updates on the revised budget."],
];

// Independent JavaScript fragments in a function body, with inputs in scope.
const fragments = [
  ["reset();", "queue.clear();", "render();"],
  ["void refresh();", "return result;", "throw Error();"],
  ["count += 1;", "buffer.length = 0;", "limit ??= 10;"],
  ["const ready = true;", "let index = 0;", "const keys = Object.keys(data);"],
  ["const names = [\"Ada\", \"Jo\"];", "if (ready) { render(); }", "const paths = [\"src/\", \"dist/\"];"],
  ["const twice = n => n*2;", "const range = [0, 1, 2];"],
  ["const area = width * height; draw();", "const next = queue.shift() ?? fallback; advance();", "let size = width + margin; resize();"],
  ["const hasData = rows && rows.length > 0;", "const ratio = count ? total/count : 0;", "const ids = new Set([1, 2, 3, 4]);"],
  ["const sum = (a, b) => a + b;", "const point = { x: 2, y: 3 };", "const square = (x) => Math.pow(x, 2); return square(5);"],
  shortSnippets,
];

export function reportStream(expert: boolean, history: DrawHistory,
  random: () => number, previous: string, timestamp: () => [string, string]) {
  const deck = (name: string, pool: readonly string[]) => history.bag(name, pool, random, previous);
  const short = (expert ? fragments : shortReports).map((pool, i) => deck("short" + i, pool));
  const report = deck("report", reports.map((_, i) => String(i)));
  const city = deck("city", ["Paris", "London", "Berlin", "Delhi", "Tokyo", "Dublin", "Seoul"]);
  const finding = deck("finding", findings);
  const snippet = deck("snippet", Object.keys(snippets));

  function full(first: boolean, brief = false) {
    if (expert) {
      const [date, time] = timestamp();
      const code = snippet();
      const token = code.match(/^const (\w+)/)?.[1] ?? code.match(/\b(cache|latency|buffer)\b/)?.[1];
      if (!token) throw Error("Missing build log identifier");
      return code + " " + snippets[code] + " [build log] " + date + " UTC, " + time
        + " status=OK; token: " + token;
    }
    const [event, intro, detail, datedDetail] = reports[Number(report())];
    let lead: string = intro;
    if (first) {
      const [date] = timestamp();
      const hour = String(8 + Math.floor(random() * 10)).padStart(2, "0");
      const minute = String(15 * Math.floor(random() * 4)).padStart(2, "0");
      lead = `On ${date} in ${city()}, the ${hour}:${minute} ${event}`;
    }
    return brief ? lead : lead + " " + (first ? datedDetail ?? detail : detail);
  }

  return (count: number) => {
    const parts: string[] = [];
    // Avoid leaving one or two words after a complete 25-word entry.
    while (count >= 25 && count !== 26 && count !== 27) {
      parts.push(full(!parts.length));
      count -= 25;
    }
    if (!expert && count >= 15 && count <= 19) {
      parts.push(finding());
      count -= 15;
    }
    while (count >= 10) {
      parts.push(expert ? short[9]() : full(!parts.length, true));
      count -= 10;
    }
    if (count) parts.push(short[count - 1]());
    return parts.join(" ");
  };
}

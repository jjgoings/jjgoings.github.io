/* The night clerk. Give him a paper, a topic or a year and he'll find it. All he goes by is the titles, the names and the
   dates, so if you're after anything else, he says so, and who to ask. */
import { flat, plain } from "./lookup.js";

const list = (words) => new Set(words.trim().split(/\s+/));
// words that say nothing about what somebody's looking for
const SMALL = list(`
  a about all am an and any are article articles as at be been by can could did do does find for from get give goings had
  has have he hello her hey hi him his how i if in into is it its josh joshua know like list look looking many may me more
  most my need no not of on one only or other our out paper papers please post posts publication publications publish
  published read s search see she should show some something t talk talks tell than that the their them then there these
  they thing things this those to too up us using was we were what when where which who why will with would write writes
  writing written wrote you your`);
// and these don't either, when it's a question
const CHATTY = list(`
  able actually again also always another anyone anything ask back bad beat because become before best better big both
  build came code codes come cool current currently day days deal difference different doing done down easy else enough
  even ever every everyone exactly example expect explain far fast favorite feel few first full fully future go going good
  got great guess guy handle hard hear heard help here hope idea important improve instead interested interesting just
  keep kind known last late later learn least led less let life little live long lot love made main make makes making
  matter mean means might much must name near never new next nice now off often ok old once open opinion over own part
  past people person place plan point possible probably problem problems put question quick quite rather ready real
  really reason recent recently relevant right run same say says sense serious several simple since small so software
  solve somebody someone sometimes soon sort source speak start started still stop such sure take takes team test think
  thought through time today together told took top tried true try trying turn two type under understand until use used
  useful uses usually very want wants way ways week well went whether whole win within without work worked working works
  world worse worst worth wrong year years yes yet`);

/* How he hears things: as everything that was said, or as part of it. */
const all = (words) => new RegExp(`^(${words})[ .!?]*$`);
const some = (words) => new RegExp(`(?<![\\w-])(${words})(?![\\w-])`);

const QUESTION = [
  /\?\s*$/,
  /^((so|ok|okay|hi|hey|hello),? )*(who|what|when|where|why|which|how|is|are|was|were|am|does|do|did|can|could|will|would|should|has|have|had|tell|explain)\b/,
];
const NEWEST = [
  some("(latest|newest|most recent|last) (paper|publication|preprint|article)s?"),
  all("latest|newest|recent"),
];
// it's him they're asking about, or his papers, so whatever turns up is an answer
const HIS = some(
  "he|him|his|josh\\w*|you|your|papers?|articles?|publi\\w+|preprints?|wrote|writes?|written|posts?|talks?",
);

/** What he'll say, as [what he heard, what he says back, what to look up as well: "all" of it, or the "rest"]. */
const lines = ({ total, job, linkedin, github, scholar, spin, time, day, noticed }) => {
  const cv = `<a href="#cv">CV</a>`;
  const him = "(he|him|josh\\w*)";
  return [
    /* to him */
    [[all("(hi|hello|hey|yo|good (morning|afternoon|evening|night))( there| again| clerk)*")], () => "Good evening."],
    [[all("(merry|happy|season's) .{1,30}")], () => "And to you."],
    [[all("((ok|okay|great|no|many),? )*(thanks?|thank you|thx|cheers)( .{0,24})?")], () => "You’re welcome."],
    [
      [some("who are you|who is this|who's this|your name"), all("(the |night )*clerk")],
      () => "I’m the night clerk. The day clerk’s position is open.",
    ],
    [
      [some("are you (an? |really |just )*(robot|computer|ai|bot|chatbot|machine|real|human|person|there|awake)")],
      () => "No. I’m on until six.",
    ],
    [[some("what time is it"), all("what('s| is) the time( now)?")], () => `It’s ${time()}.`],
    [[some("what (day|date) is it"), all("what('s| is) (the date|today)( today)?")], () => `It’s ${day()}.`],
    [
      [all("help|help me|\\?+|how does this work|what can (i|you) (do|ask|look up)( .*)?")],
      () => "A paper, a topic or a year, and I’ll look it up.",
    ],

    /* about the building */
    [
      [
        all("(the )?exit|where('s| is) the exit"),
        some("way out|(get|let) (me |us )?out|escape|how (do|can) (i|we|you) (leave|exit|go home|get home)"),
      ],
      () => {
        noticed("the clerk on leaving");
        return "The elevator goes past it, between 1s and 2s. It won’t stop unless you open the doors.";
      },
    ],
    [
      [some("decorations?")],
      () => `They were up when I came in. You can change them, under <a href="#display">Display</a>.`,
    ],
    [[some("balloons?")], () => "It was here when I started."],
    [
      [
        all("(my |which |what('s| is) my )?(spin|arrow)|[↑↓ ]+"),
        all("where('s| is) (the )?(up|down|other|↑|↓)( one| arrow| electron)?"),
        some("(which|what) (spin|way|arrow) am i|am i (an? )?(up|down)|changing rooms?|change (my )?spin"),
      ],
      () => `You’re ${spin()} right now. The changing rooms are halfway down the hall, on the left.`,
      "all",
    ],
    [
      [all("(who('s| is) )?missing( person| poster)?"), some("where('s| is) every(one|body)")],
      () => `One, out of two. There’s <a href="#missing">a file</a>.`,
    ],
    [
      [all("((is|are) (there )?)?(any|some)(one|body)( else)?( here| there| home| in)?"), some("am i alone")],
      () => "There’s you, and there’s somebody else. Not at the same time.",
    ],
    [
      [all("(?!.*(electron|nucle|kato)).{0,40}\\bcusp")],
      () => {
        noticed("the word");
        return `So you’ve been downstairs. Tell him: ${linkedin}.`;
      },
    ],
    [
      [all("(a |an |the |it's |is (it|this) )*(helium|he atom)( atom)?")],
      () => {
        noticed("the word nobody says");
        return "Not on this floor, please.";
      },
    ],
    [[all("137"), some("(room|office|door) 137")], () => "It’s usually open the second time."],

    /* about Josh */
    [
      [
        some("e-?mails?|contact|in touch|linkedin|phone"),
        some(`(reach|call|text|message|write to|talk to|speak (to|with)|meet( with)?) ${him}`),
      ],
      () => `${linkedin} is best.`,
    ],
    [
      [
        all("(job )?(title|position|role)|what('s| is) his job"),
        some(`(his|current) (job |current )?(title|position|role)|job title|(who|where) does ${him} work`),
      ],
      () => `${job} The rest is in his ${cv}.`,
    ],
    [
      [
        some("hire[ds]?|hiring|jobs?|recruit\\w*|vacanc\\w*|salary|relocat\\w*|consult\\w*|freelanc\\w*|availab\\w*"),
        some(
          "interview\\w*|collaborat\\w*|sponsor\\w*|open to|new (role|position)s?|notice period|remote(ly)?|visas?|citizen(ship)?|clearance",
        ),
        some("(give|gives|giving) (\\w+ ){0,3}(talk|seminar|lecture|colloquium)s?|(department|group) seminar"),
        some(`where('s| is| does) ${him} (based|located|live|living|from|now)`),
        all(`where('s| is) ${him}`),
      ],
      () => `You’d have to ask him, on ${linkedin}. Here’s his ${cv}.`,
      "rest",
    ],
    [
      [
        some(
          "how old|his (home )?(age|birthday|address|family|religion|politics)|married|wife|kids|children|daughters?",
        ),
      ],
      () => "That isn’t in the folder.",
    ],
    [
      [
        some(
          "phd|ph\\.d|thesis|dissertation|degrees?|educat\\w*|advis[eo]rs?|alma mater|postdoc\\w*|(where|what) did he study",
        ),
        some("(which|what|where) (school|university|college|grad school)|go to (school|college|university)"),
      ],
      () =>
        `A PhD at the University of Washington with Xiaosong Li, then a postdoc at Yale with Sharon Hammes-Schiffer. The rest is in his ${cv}.`,
      "rest",
    ],
    [[some("cv|resumes?|curriculum vitae")], () => `Here’s his ${cv}.`],
    [[some("cited|citations?|h[- ]?index")], () => `${scholar} keeps count.`],
    [
      [
        some("experienced?|expertise|background|career|leadership|awards?|fellowships?|qualifi\\w*|skills?|employ\\w*"),
        some("mentor\\w*|supervis\\w*|teach\\w*|taught|managers?"),
        some(
          "(led|leads?|managed?s?|runs?|built|build) (an?|his|any|the)( own)?( \\w+)? (team|group|lab|project|people)s?",
        ),
        some("(his|have|has|had) (an? |any |own )*(students?|team|group|lab|grants?|funding)"),
        some("(led|leads?|managed?s?) people|work(ed|s)? (at|for)"),
      ],
      () => `That would be in his ${cv}.`,
      "rest",
    ],
    [
      [some(`(who is|who's|about) (${him}|goings)`), all("(dr\\.? )?(josh\\w*|goings|josh\\w* goings)")],
      () => `${job} There’s a <a href="#about">longer version</a>.`,
    ],
    [
      [
        some(`what (does|is|has) ${him} (been )?work(s|ed|ing)? on|what does ${him} (do|study|research)`),
        some("what('s| is| are) his (research|work|field|focus|interests?|special(i)?ty)"),
        all("(his )?(research|research interests?|interests?|work|field|special(i)?ty)"),
      ],
      () =>
        `Mostly quantum algorithms for chemistry. Before that it was electrons in motion, light and protons in proteins, and some machine learning. It’s all in the <a href="#papers">papers</a>.`,
    ],
    [
      [
        some("open[- ]?source|source code|github|gitlab|repos?|repositor(y|ies)|software|programming"),
        some("(his|any|some|the|share|release|writes?|wrote|written) codes?|codes? (for|on|available)"),
        some(`(can|does|did) ${him} (code|program)`),
        all("(his )?codes?"),
      ],
      () => `It’s on ${github}. He’s also contributed to Gaussian, Q-Chem and Chronus Quantum.`,
      "rest",
    ],
    [
      [
        all(
          "((what('s| is| are| does)?|explain|define|how (does|do))( an?| the)? )?(qc[- ]?)?(afqmc|auxiliary[- ]field( quantum)? monte carlo|walkers?)( work| do| mean| stand for| method)?",
        ),
      ],
      () =>
        `It’s a way of finding a molecule’s energy by letting a crowd of walkers wander at random, with a guess at the answer to steer them. In QC-AFQMC, the guess comes from a quantum computer. He’s written <a href="#papers" data-find="monte carlo">several papers</a> about it, and there’s one you can <a href="#field">walk around in</a>.`,
      "all",
    ],
    [[some("how many (papers|publications|preprints|articles)")], () => `${total}.`],
    [
      [all("(all )?(of )?(his |the )?(papers|publications|preprints|articles)( list)?|publication list")],
      () => `There are ${total}, in <a href="#papers">Papers</a>.`,
    ],
    [
      [all("(his |the |old )*(posts|blog|blog posts|archive|notes)")],
      () => `Those are in the <a href="#archive">Archive</a>.`,
    ],
    [[all("(his |the )?(talks|slides|posters|presentations)")], () => `Those are in <a href="#talks">Talks</a>.`],
  ];
};

const SURE = 0.99; // everything somebody typed is in there
const CLOSE = 0.35;

/** `files` is what there is to look in, and `facts` is what he's been told. */
export function clerk(files, facts) {
  const { papers, posts, talks, code, topics } = files;
  const shelf = [
    ...papers.map((x) => [x, "Paper", [x.title, x.names, x.meta, x.year, ...x.topics.map((t) => topics[t])]]),
    ...posts.map((x) => [x, "Archive", [x.title, x.year]]),
    ...talks.map((x) => [x, "Talk", [x.title, x.meta, x.year]]),
    ...code.map((x) => [x, "Code", [x.title]]),
  ].map(([x, kind, words]) => ({ ...x, kind, text: ` ${plain(words.join(" "))} ` }));
  const cv = ` ${flat(facts.cv)} `;
  const said = lines({ ...facts, total: papers.length });
  const nope = "All I have is his papers, posts, talks and code.";
  const instead = `For anything else, he’s on ${facts.linkedin}.`;

  /** A short word has to be a word of its own, and a long one the start of one, give or take an s. */
  const has = (text, w) =>
    text.includes(w.length < 4 || /^\d+$/.test(w) ? ` ${w} ` : " " + w.replace(/ies$/, "y").replace(/([^s])s$/, "$1"));
  /** The papers only have people's initials, so a first name will do if it's in front of the right last one. */
  const fits = (text, w, next) => has(text, w) || (!!next && w.length > 2 && text.includes(` ${w[0]} ${next} `));

  /** What has enough of these words in it, best first. The more titles a word is in, the less it counts for. */
  function find(words, whole) {
    const worth = words.map((w, i) => {
      const n = shelf.filter((x) => fits(x.text, w, words[i + 1])).length;
      return Math.log(shelf.length / (n + 0.5));
    });
    const total = worth.reduce((a, b) => a + b, 0);
    return shelf
      .map((x) => {
        const hits = worth.filter((_, i) => fits(x.text, words[i], words[i + 1]));
        const fit = hits.reduce((a, b) => a + b, 0) / total || 0;
        const phrase = words.length > 1 && x.text.includes(` ${words.join(" ")}`);
        const title = flat(x.title) === whole;
        return { ...x, fit, telling: Math.max(0, ...hits), score: title + fit + phrase / 2 + (x.year || 9999) / 1e5 };
      })
      .filter((x) => x.fit > CLOSE / 2)
      .sort((a, b) => b.score - a.score);
  }

  return (q) => {
    const low = q
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim();
    const question = QUESTION.some((r) => r.test(low));
    const pick = (text, chatty) =>
      [...new Set(flat(text).split(" "))].filter((w) => w.length > 1 && !SMALL.has(w) && !(chatty && CHATTY.has(w)));
    const words = pick(low, question);
    let found = find(words, flat(low));
    const best = found[0]?.fit || 0;
    if (best < CLOSE || (question && found[0].telling < 2.2)) found = [];
    const count = (kind) => found.filter((x) => x.kind === kind).length;
    const counts = [
      ["Papers", count("Paper")],
      ["Archive", count("Archive")],
      ["Talks", count("Talk")],
      ["Room 137", "no answer"],
    ];
    const say = (answer, found = []) => ({ answer, found, counts });

    if (NEWEST.some((r) => r.test(low))) return say("", shelf.slice(0, 3));
    // somebody's put in most of a title, whatever else it sounds like
    const title = !question && words.length > 2 && best > SURE;
    for (const [heard, reply, also] of title ? [] : said) {
      const as = heard.find((r) => r.test(low));
      if (!as) continue;
      const rest = also === "all" ? words : also ? pick(low.replace(as, " "), true) : [];
      return say(
        reply(),
        find(rest)
          .filter((x) => x.fit > SURE)
          .slice(0, 3),
      );
    }
    if (best > SURE && found.length) {
      found = found.filter((x) => x.fit > SURE);
      if (!question) return say("", found);
      return say(HIS.test(low) ? "" : `${nope} These are the closest. ${instead}`, found.slice(0, 4));
    }
    // a place he's been, say
    const known = [flat(low), words.join(" ")].some((w) => w && cv.includes(` ${w} `));
    if (known && (!question || HIS.test(low))) return say(`That would be in his <a href="#cv">CV</a>.`);
    found = found.filter((x) => x.fit > best * (question ? 0.33 : 0.6)).slice(0, question ? 4 : 8);
    if (!found.length) return say(`${question ? "" : "Nothing under that name. "}${nope} ${instead}`);
    return say(question ? `${nope} These are the closest. ${instead}` : "", found);
  };
}

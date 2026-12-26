/**
 * PRISM v7.0 NEWSROOM seed — realistic sample stories for the luxury
 * news carousel: a chronological mix of photo-led cards (1/2/3/5
 * photographs) and category-illustrated Variant B cards, written to
 * the composer's word-limit contract (title <= 12 words, card summary
 * 25-35 words, detailed story 150-220 words). Authors are mixed —
 * director, teacher, student and admin — so attribution badges render
 * end to end. Re-runnable: wipes and rebuilds the NewsArticle table
 * (nothing references it) and grants the demo student canUploadNews.
 */
import { PrismaClient } from "@prisma/client";
import { existsSync } from "node:fs";

const db = new PrismaClient();
const now = Date.now();
const day = 86_400_000;
const ago = (n) => new Date(now - n * day);

const countWords = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

const stories = [
  {
    title: "Hawks Take the Inter-School Trophy",
    excerpt:
      "Our senior volleyball Hawks carried the inter-school cup home on Saturday after a five-set final decided by a single serve — the first trophy of the school year.",
    body:
      "Saturday's final in Hawassa will be remembered for a long time at Comboni. Facing the defending champions across the net, our senior volleyball Hawks dropped the opening set and trailed early in the second before captain Nebiyu Alemu called the timeout that changed everything.\n\nFrom there the team found its rhythm — serve after serve landing inside the line, blocks rising at the net, and the bench on its feet for every rally. The Hawks took the second and third sets, wobbled in the fourth, and then held their nerve through a fifth set decided, in the end, by a single serve the return could not keep in play.\n\nCoach Mr. Alemayehu Bekele praised the squad's discipline: 'We practiced for exactly this pressure. The boys did not blink.' The trophy now stands in the front hall, and the team returns to league play next weekend.\n\nCongratulations to the Hawks — champions again, and the first silverware of the school year.",
    category: "SPORT",
    cover: "/school/gallery-12.jpg",
    extra: ["/school/gallery-14.jpg", "/school/gallery-16.jpg", "/school/gallery-18.jpg", "/school/gallery-20.jpg"],
    featured: true,
    illustrated: false,
    authorEmail: "alemayehu.bekele@csss.edu.et",
    days: 2,
  },
  {
    title: "Student Council Elections Open Monday",
    excerpt:
      "Nominations for the 2027 Student Council open on Monday morning at the school office. Every student from Grade 9 upward in good standing may stand — here is how.",
    body:
      "Nominations for the 2027 Student Council open on Monday morning at the school office and close on Friday at four o'clock. Every student from Grade 9 upward who is in good academic standing may stand for one of the five positions: president, vice-president, secretary, treasurer, and sports coordinator.\n\nCandidates need the signature of two teachers and ten classmates, together with a short statement of intent — one paragraph, in your own words, saying what you would do for the school.\n\nVoting takes place the following Wednesday during homeroom. Ballots are counted the same afternoon and the results are announced at the Friday assembly.\n\nWhy stand? The council meets the director every month, runs the clubs budget, and has already changed things you can see: the reading corner, the water station, the Friday music. Your class representative is your voice — use this week to decide who will carry yours.\n\nQuestions? Find Ms. Almaz at the office any break time.",
    category: "COMMUNITY",
    cover: "",
    extra: [],
    featured: false,
    illustrated: true,
    authorEmail: "dagim.darimo@student.csss.edu.et",
    days: 4,
  },
  {
    title: "Science Club Takes Two Commendations",
    excerpt:
      "Hawassa's regional science fair has awarded the Science Club two commendations — one for the low-cost water filtration model, one for the study of lake-water acidity along the shore.",
    body:
      "The Hawassa Regional Science Fair has awarded Comboni's Science Club two commendations for this year's entries: one for the senior team's low-cost water filtration model and one for the Grade 10 group's study of lake-water acidity along the shore.\n\nBoth projects began as ordinary club afternoons — a question, a notebook, and a pile of borrowed equipment. Months of patient measuring followed, with samples carried carefully to the laboratory and tested after class. The judges in Hawassa particularly praised the filtration model's simplicity, noting that it could be rebuilt by any school for the cost of two exercise books.\n\nClub moderator Mr. Alemayehu Bekele dedicated the result to the members who stayed late on Fridays: 'Science is not the trophy. It is the habit of asking again.'\n\nThe club meets every Thursday in Laboratory 2, and new members from Grade 9 are welcome. The commendation certificates are on display at the library entrance — go and see them, then come and join.",
    category: "ACADEMIC",
    cover: "/school/gallery-7.jpg",
    extra: ["/school/gallery-13.jpg"],
    featured: false,
    illustrated: false,
    authorEmail: null, // falls back to the admin
    days: 7,
  },
  {
    title: "Sports Day: House Cup Decided by the Final Relay",
    excerpt:
      "With the house standings level entering the last event, the House Cup came down to the final leg of the senior relay — decided by half a stride.",
    body:
      "Sports Day ended in the most dramatic finish in years: with the house standings level entering the final event, the House Cup came down to the last leg of the senior relay.\n\nTafari House led by two metres when the baton left the third runner's hand. Then the anchor from Daniel House — a Grade 11 student running the race of his life — pulled it back over the final straight, and crossed the line half a stride ahead. The field erupted; the teachers' stand was on its feet.\n\nDaniel House takes the Cup by a single point in the final count, with Comboni House third. Individual honours went to the fastest girl of the day in Grade 9 and to the shot-put champion from Tafari.\n\nThe director thanked the referees, the house captains, and the parents who lined the track all morning. 'Days like this are the school at its best,' he said.\n\nThe Cup will be engraved this week and displayed in the front hall. Daniel House — remember this team.",
    category: "SPORT",
    cover: "",
    extra: [],
    featured: false,
    illustrated: true,
    authorEmail: "director@csss.edu.et",
    days: 10,
  },
  {
    title: "169 Pass, Eight Above 500",
    excerpt:
      "The national examination results are in: one hundred sixty-nine of our candidates passed, and eight Comboni students scored above 500 — a new school record, with every stream above ninety-four percent.",
    body:
      "The national examination results are in: one hundred sixty-nine of our candidates passed, and eight Comboni students scored above 500 — a school record.\n\nThe top score belongs to a Grade 12 science student who finished with 558, and three more students crossed 540 this year. Across every stream, the pass rate held above ninety-four percent, keeping Comboni among the leading schools in the region once again.\n\nThe director thanked the teachers by name at Monday's assembly, subject by subject, and asked the successful students to remember where they studied: 'Carry the school in you. You are our letter to the world.'\n\nThe eight above 500 will be honoured at the end-of-term ceremony, and their photographs now hang together on the front-hall board for everyone to see.\n\nTo the new Grade 12: the syllabus begins next week, the teachers are ready, and the record — like every record before it — is waiting patiently to be broken.",
    category: "ACHIEVEMENT",
    cover: "/school/gallery-52.jpg",
    extra: [],
    featured: false,
    illustrated: false,
    authorEmail: null,
    days: 14,
  },
  {
    title: "The Feast of St. Daniel Comboni",
    excerpt:
      "The whole Comboni family gathered as one for the feast of our patron — Mass, the school fair, the play, and a candle-lit blessing to close the day.",
    body:
      "The school kept the feast of its patron, Saint Daniel Comboni, with a full day of celebration on Monday — the one anniversary every year where the whole Comboni family gathers as one.\n\nThe morning began with Mass in the main hall, concelebrated with the priests of the parish, and a homily on the founder's famous words: 'The work is great; the workers are few.' The choir carried the singing as only they can.\n\nAfterward the courtyard filled with the school fair: student stalls, coffee ceremonies run by the senior girls, traditional games for the little brothers and sisters who came along, and the drama club's short play on Comboni's journey from Italy to the heart of Africa.\n\nThe day closed with a candle-lit blessing of the new laboratory block, and with the director's reminder that the school's real monument is not its buildings but its students.\n\nA feast to remember — until next year.",
    category: "FAITH",
    cover: "/school/gallery-39.jpg",
    extra: ["/school/gallery-40.jpg", "/school/gallery-41.jpg"],
    featured: false,
    illustrated: false,
    authorEmail: null,
    days: 18,
  },
  {
    title: "New Laboratory Equipment Commissioned",
    excerpt:
      "The new microscopes, glassware sets, fume cabinet and optics bench were commissioned on Tuesday and are already in everyday use — the first practical runs on Thursday.",
    body:
      "The new laboratory equipment — microscopes, glassware sets, a fume cabinet, and a full optics bench — was commissioned on Tuesday and is now in everyday use.\n\nThe delivery had been expected since the summer, and the science department spent last week checking and labelling every item. Each of the twenty-four new microscopes has a numbered place in the cabinet; every beaker and burette is accounted for. The old equipment, still serviceable, moves to the Grade 9 rooms where the junior practicals begin this term.\n\nThe commissioning was brief: a short prayer, a word from the director, and then the ribbon — after which nobody left. Students stayed for an extra hour, queuing at the microscopes for a first look.\n\n'Now the syllabus is not a picture in a book,' said one Grade 11 student. 'Now we can hold it in our hands.'\n\nThe first scheduled practical with the new equipment takes place on Thursday, in biology.",
    category: "ACADEMIC",
    cover: "/school/gallery-3.jpg",
    extra: ["/school/gallery-15.jpg"],
    featured: false,
    illustrated: false,
    authorEmail: null,
    days: 21,
  },
  {
    title: "Top 20 in the Nation",
    excerpt:
      "The national ranking published this week places Comboni among the top twenty schools in the country — the school's highest position ever, and one of only three in our region.",
    body:
      "The national ranking of secondary schools, published this week by the examination board, places Comboni among the top twenty schools in the country — the school's highest position ever recorded.\n\nThe ranking weighs examination results, pass rates, and the progression of graduates into university, drawing on three years of data. Comboni rose from the regional table into the national top twenty for the first time, one of only three schools from our region represented.\n\nThe director received the news on Wednesday and shared it with the whole school at the morning assembly, holding the printed table above his head: 'Every name on this ranking is written by a student and a teacher together.'\n\nHe asked for modesty as much as joy: 'Rankings measure examinations. We measure character. Let us be top twenty in both.'\n\nThe full table is posted at the staff room and library. Next year's position, as the director said, 'is being decided in classrooms this morning.'",
    category: "ACHIEVEMENT",
    cover: "",
    extra: [],
    featured: false,
    illustrated: true,
    authorEmail: null,
    days: 26,
  },
  {
    title: "Grade 9 Entrance Examination Announced",
    excerpt:
      "The Grade 9 entrance examination for the next academic year will be held at the school on Saturday 20 February; registration closes on 6 February at the office.",
    body:
      "The Grade 9 entrance examination for the next academic year will be held at the school on Saturday 20 February, beginning at 8:30 in the morning and finishing by noon.\n\nThe examination is open to pupils completing Grade 8 this year, from any school, and covers English, mathematics, and general aptitude. Sample papers from last year are available at the school office and will also be distributed through partner primary schools this month.\n\nRegistration runs until 6 February at the office window, 8:00 to 4:00 daily, or online through the school website. Candidates should bring one passport photograph, a copy of their Grade 7 report card, and the registration fee.\n\nPlaces in the incoming Grade 9 class remain limited to the school's capacity; last year the examination was fully subscribed, so early registration is advised.\n\nQuestions by telephone are welcome at the office number during working hours. We look forward to meeting the next class of Hawks.",
    category: "ADMISSIONS",
    cover: "",
    extra: [],
    featured: false,
    illustrated: true,
    authorEmail: "director@csss.edu.et",
    days: 31,
  },
  {
    title: "Five Hawks in the National Sky",
    excerpt:
      "Five Comboni graduates have been selected for national programmes this year — the largest group in a decade: the science academy, the youth orchestra, and two national scholarships.",
    body:
      "Five Comboni graduates have been selected for national service programmes this year — the school's largest group in a decade, and a source of great pride.\n\nTwo students earned places at the national science academy's summer school, reserved for the highest-scoring examination candidates in the country. One joins the national youth orchestra after auditions in Addis Ababa. Two more received full scholarships to national universities, one in medicine and one in engineering.\n\nAll five were at the school on Friday to speak at the senior assembly — quietly, seriously, and without slides. They spoke about homework, about the library at six in the morning, and about teachers who never let a question rest.\n\n'The country is a big examination hall,' one told the students. 'Comboni taught us how to sit for it.'\n\nTheir photographs and citations hang this week at the entrance. The message underneath is for the current students: the sky has room.",
    category: "ACHIEVEMENT",
    cover: "/school/gallery-44.jpg",
    extra: ["/school/gallery-45.jpg", "/school/gallery-46.jpg", "/school/gallery-48.jpg"],
    featured: false,
    illustrated: false,
    authorEmail: null,
    days: 36,
  },
  {
    title: "Choir Records Festival Album",
    excerpt:
      "The choir has finished recording its festival album — twelve hymns and school songs, one hall, one microphone, no effects: the choir exactly as it sounds.",
    body:
      "The school choir has finished recording its festival album — twelve hymns and school songs, taped over three weekends in the main hall with the doors shut and the birds singing outside.\n\nThe album preserves the programme from this year's diocesan festival, where the choir carried away first place, and adds the school song and two Comboni hymns that alumni will know by heart. The recording is deliberately simple: one hall, one microphone arrangement, no effects — the choir as it actually sounds.\n\nCompact discs are available at the school office for a small price that supports the music department, and the tracks are playing at the library entrance all month.\n\n'What you hear is what we are,' the choir master said at the final session. 'Nothing added.'\n\nCongratulations to every voice on the album, and particular thanks to the sound crew of teachers and students who gave their weekends to make it.",
    category: "COMMUNITY",
    cover: "/school/gallery-47.jpg",
    extra: [],
    featured: false,
    illustrated: false,
    authorEmail: null,
    days: 42,
  },
];

async function main() {
  /* validate the word-limit contract before touching the database */
  let bad = 0;
  for (const s of stories) {
    const tw = countWords(s.title);
    const ew = countWords(s.excerpt);
    const bw = countWords(s.body);
    const photos = [s.cover, ...s.extra].filter(Boolean);
    if (tw > 12 || ew < 25 || ew > 35 || bw < 150 || bw > 220) {
      console.error(`LIMIT FAIL '${s.title}' — title ${tw}/12, excerpt ${ew}/25-35, body ${bw}/150-220`);
      bad++;
    }
    for (const p of photos) {
      if (!existsSync(`public${p}`)) {
        console.error(`MISSING PHOTO ${p} ('${s.title}')`);
        bad++;
      }
    }
  }
  if (bad > 0) process.exit(1);

  const admin = await db.user.findFirst({ where: { role: "SUPER_ADMIN" } });
  if (!admin) throw new Error("no admin user found");
  const authors = new Map();
  for (const email of ["director@csss.edu.et", "alemayehu.bekele@csss.edu.et", "dagim.darimo@student.csss.edu.et"]) {
    const u = await db.user.findUnique({ where: { email } });
    if (u) authors.set(email, u);
  }

  /* the permitted student — so the student upload path works end to end */
  await db.student.update({ where: { id: "ST-2026-0007" }, data: { canUploadNews: true } });

  await db.newsArticle.deleteMany({});
  let n = 0;
  for (const s of stories) {
    const author = s.authorEmail ? authors.get(s.authorEmail) : admin;
    if (!author) throw new Error(`author not found for '${s.title}'`);
    await db.newsArticle.create({
      data: {
        title: s.title,
        excerpt: s.excerpt,
        body: s.body,
        category: s.category,
        coverPhoto: s.illustrated ? "" : s.cover,
        photos: s.extra.length > 0 ? JSON.stringify(s.extra) : null,
        featured: s.featured,
        illustrated: s.illustrated,
        authorId: author.id,
        publishedAt: ago(s.days),
      },
    });
    n++;
  }
  console.log(`seeded ${n} stories (${stories.filter((s) => s.illustrated).length} illustrated, ${stories.filter((s) => !s.illustrated).length} photo-led)`);
  await db.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await db.$disconnect();
  process.exit(1);
});

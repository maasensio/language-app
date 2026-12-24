// Reads the content files. It is the only module that knows where they are.

// Language the learner already speaks. It can become a setting later.
export const SOURCE = "es";

const LESSONS = { grammar: "topics", reading: "texts", listening: "audios", writing: "tasks", speaking: "tasks", exams: "exams", videos: "videos" };

async function readJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: response ${response.status}`);
  return response.json();
}

export async function loadLanguages() {
  return (await readJson("content/index.json")).languages;
}

export async function loadCourse(language) {
  const folder = `content/${language.id}`;
  const names = Object.keys(LESSONS);
  const [vocabulary, ...lessons] = await Promise.all([
    readJson(`${folder}/cards.json`),
    ...names.map((name) => readJson(`${folder}/${SOURCE}/${name}.json`)),
  ]);
  const course = { ...language, topics: vocabulary.topics, cards: vocabulary.cards };
  names.forEach((name, index) => { course[name] = lessons[index][LESSONS[name]]; });
  const { units, ...basis } = await readJson(`${folder}/${SOURCE}/plan.json`);
  course.plan = units;
  course.planBasis = basis;
  // The check of each unit behaves like one more lesson in the daily session.
  course.test = units.map(({ id, level, title }) => ({ id, level, title: `Prueba: ${title}` }));
  // From B1 on, questions about texts and audios are written in the language being learned.
  if (language.questionsInTarget) {
    const fromB1 = ({ level }) => level >= "B1";
    const sections = [...course.reading, ...course.listening].filter(fromB1);
    sections.push(...course.exams.filter(fromB1).flatMap((exam) => exam.sections));
    for (const { skill, questions = [] } of sections) {
      if (skill !== "grammar") for (const question of questions) question.language = language.id;
    }
  }
  return course;
}

export const topicName = (course, topic) => course.topics[topic]?.[SOURCE] ?? "";

// Every exercise can be found again by its key, for example "de-g01:3" or "de-e01:2:0".
// That is how the review of mistakes works. Returns undefined if it no longer exists.
export function findExercise(course, key) {
  const [id, ...path] = key.split(":");
  const inList = (list) => list.find((item) => item.id === id);
  const topic = inList(course.grammar);
  if (topic) return wrap(topic.exercises[path[0]], topic, "grammar");
  const text = inList(course.reading);
  if (text) return wrap(text.questions[path[0]], text, "reading");
  const audio = inList(course.listening);
  if (audio) {
    if (path[0].startsWith("d")) {
      const sentence = audio.dictation[path[0].slice(1)];
      return sentence && wrap(dictation(sentence), audio, "listening");
    }
    return wrap(audio.questions[path[0]], audio, "listening");
  }
  const section = inList(course.exams)?.sections[path[0]];
  return section && wrap(section.questions?.[path[1]], section, section.skill);
}

// Mistakes that can still be repeated, the oldest first.
export const pendingMistakes = (course, mistakes) => Object.keys(mistakes)
  .filter((key) => findExercise(course, key))
  .sort((a, b) => mistakes[a].localeCompare(mistakes[b]));

const wrap = (exercise, source, skill) => exercise && { exercise, source, skill };

export const dictation = (text) => ({ type: "dictation", text, answers: [text] });

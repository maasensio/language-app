// Saves progress in this browser. Nothing leaves the device.
const VERSION = 1; // Lets future versions recognise and convert old data.

const keyFor = (language) => `language-app:progress:${language}`;

const isRecord = (record) =>
  Number.isInteger(record?.step) && typeof record.due === "string" && typeof record.started === "string";

export function loadProgress(language) {
  const key = keyFor(language);
  let text = null;
  try {
    text = localStorage.getItem(key);
    if (text === null) return {};
    const { version, cards } = JSON.parse(text);
    if (version !== VERSION || !Object.values(cards).every(isRecord)) throw new Error("Unknown progress format");
    return cards;
  } catch (error) {
    console.error(error);
    // Keep unreadable data aside instead of overwriting it with the next answer.
    try {
      if (text !== null) localStorage.setItem(`${key}:unreadable`, text);
    } catch {
      // Storage is blocked or full. saveCard() will report it.
    }
    return {};
  }
}

// Returns false if the browser does not allow saving.
export function saveCard(language, id, record) {
  try {
    // Read again before writing, in case another tab has saved something.
    const cards = { ...loadProgress(language), [id]: record };
    localStorage.setItem(keyFor(language), JSON.stringify({ version: VERSION, cards }));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

// Asks the browser not to delete the data when it needs space. It may refuse.
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}

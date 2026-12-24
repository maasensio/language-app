// Reads texts aloud with the voices of the browser or device.
const synth = window.speechSynthesis;

export const SLOW = 0.7;

let utterances = []; // Kept here so the browser does not discard them while speaking.
let onStop;

// Apple lists these before the natural ones in some languages, and they sound like a robot or a joke.
const ODD_VOICE = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
// Their names may be translated, but not their address.
const isOdd = (voice) => ODD_VOICE.test(voice.name) || /eloquence/i.test(voice.voiceURI);

// Finds the voices for a locale such as "de-DE". Best option first:
// same country on the device, same country online, then same language.
function findVoices(voices, locale) {
  const normalise = (lang) => lang.replace("_", "-").toLowerCase();
  const wanted = normalise(locale);
  const rank = (voice) => (normalise(voice.lang) === wanted ? 0 : 2) + (voice.localService ? 0 : 1) + (isOdd(voice) ? 4 : 0);
  return voices
    .filter((voice) => normalise(voice.lang).split("-")[0] === wanted.split("-")[0])
    .sort((a, b) => rank(a) - rank(b));
}

export function stop() {
  utterances = [];
  if (synth?.speaking || synth?.pending) synth.cancel();
  const callback = onStop;
  onStop = undefined;
  callback?.();
}

// Some voices go silent in long texts, so each sentence is read on its own.
const sentencesOf = (text) => text.match(/[^.!?…]+[.!?…]*["“”»«]*\s*/g) ?? [text];

// Reads one text, or several lines of a dialogue: { speaker, text }.
// Returns false if this device has no voice for the locale.
export function speak(content, locale, { rate = 1, onEnd, onError } = {}) {
  if (!synth) return false;
  const all = synth.getVoices();
  const voices = findVoices(all, locale);
  // An empty list means the browser has not listed its voices, so it is worth trying.
  // A list without the language would read the sentence with a foreign accent.
  if (voices.length === 0 && all.length > 0) return false;

  stop();
  onStop = onEnd;
  const lines = typeof content === "string" ? [{ text: content }] : content;
  const speakers = [...new Set(lines.map(({ speaker }) => speaker))];
  const parts = lines.flatMap(({ speaker, text }) =>
    sentencesOf(text).map((sentence) => ({ sentence: sentence.trim(), turn: speakers.indexOf(speaker) })));

  utterances = parts.map(({ sentence, turn }) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = locale;
    utterance.rate = rate;
    if (voices[0]) utterance.voice = voices[0];
    // The second person sounds different: another voice of the same country, or a lower one.
    if (turn === 1) {
      if (voices[1]?.lang === voices[0]?.lang && voices[1]?.localService && !isOdd(voices[1])) utterance.voice = voices[1];
      else utterance.pitch = 0.75;
    }
    utterance.onerror = ({ error }) => {
      if (error === "interrupted" || error === "canceled") return;
      stop();
      onError?.();
    };
    return utterance;
  });
  const last = utterances.at(-1);
  last.onend = () => {
    if (utterances.at(-1) === last) stop();
  };
  for (const utterance of utterances) synth.speak(utterance);
  return true;
}

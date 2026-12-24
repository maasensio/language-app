// Reads sentences aloud with the voices of the browser or device.
const synth = window.speechSynthesis;

let utterance; // Kept here so the browser does not discard it while speaking.

// Finds a voice for a locale such as "de-DE". Best option first:
// same country on the device, same country online, then same language.
function findVoice(voices, locale) {
  const normalise = (lang) => lang.replace("_", "-").toLowerCase();
  const wanted = normalise(locale);
  const language = wanted.split("-")[0];

  const exact = voices.filter((voice) => normalise(voice.lang) === wanted);
  const similar = voices.filter((voice) => normalise(voice.lang).split("-")[0] === language);
  const local = (list) => list.find((voice) => voice.localService);
  return local(exact) ?? exact[0] ?? local(similar) ?? similar[0];
}

export function stop() {
  if (synth?.speaking || synth?.pending) synth.cancel();
}

// Returns false if this device has no voice for the locale.
export function speak(text, locale, onError) {
  if (!synth) return false;
  const voices = synth.getVoices();
  const voice = findVoice(voices, locale);
  // An empty list means the browser has not listed its voices, so it is worth trying.
  // A list without the language would read the sentence with a foreign accent.
  if (!voice && voices.length > 0) return false;

  stop();
  utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  if (voice) utterance.voice = voice;
  utterance.onerror = ({ error }) => {
    if (error !== "interrupted" && error !== "canceled") onError();
  };
  synth.speak(utterance);
  return true;
}

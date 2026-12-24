// Records the learner's voice so they can compare it with the model.
// It only starts when they press the button, and the audio is never saved or sent.
let recorder;
let url;
let request = 0; // Changes when the learner leaves, so a late permission does not start anything.

export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Throws if there is no permission or no microphone. Returns false if the learner has already left. "onReady" receives the address of the audio.
export async function startRecording(onReady) {
  forget();
  const own = request;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (own !== request) {
    for (const track of stream.getTracks()) track.stop();
    return false;
  }
  const current = new MediaRecorder(stream);
  const parts = [];
  current.ondataavailable = ({ data }) => parts.push(data);
  current.onstop = () => {
    for (const track of stream.getTracks()) track.stop(); // Turns the microphone off.
    if (recorder !== current) return;
    url = URL.createObjectURL(new Blob(parts, { type: current.mimeType }));
    onReady(url);
  };
  recorder = current;
  current.start();
  return true;
}

export function stopRecording() {
  if (recorder?.state === "recording") recorder.stop();
}

export function forget() {
  request += 1;
  const old = recorder;
  recorder = undefined;
  if (old?.state === "recording") old.stop();
  if (url) URL.revokeObjectURL(url);
  url = undefined;
}

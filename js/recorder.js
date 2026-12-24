// Records the learner's voice so they can compare it with the model.
// It only starts when they press the button, and the audio is never saved or sent.
let recorder;
let url;

export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Throws if there is no permission or no microphone. "onReady" receives the address of the audio.
export async function startRecording(onReady) {
  forget();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
}

export function stopRecording() {
  if (recorder?.state === "recording") recorder.stop();
}

export function forget() {
  const old = recorder;
  recorder = undefined;
  if (old?.state === "recording") old.stop();
  if (url) URL.revokeObjectURL(url);
  url = undefined;
}

// Hands the microphone's sound to the page as it comes. Runs in the audio thread.
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const c = inputs[0] && inputs[0][0];
    if (c) this.port.postMessage(c.slice());
    return true;
  }
}
registerProcessor("tap", Tap);

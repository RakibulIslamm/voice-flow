/**
 * PCM capture worklet. Receives Float32 mono samples from the audio graph,
 * batches them into ~50ms chunks (800 samples at 16 kHz), and posts each
 * batch to the main thread.
 */
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    // 800 samples ≈ 50 ms at 16 kHz. Big enough to amortize postMessage
    // cost, small enough that Deepgram's endpointing stays responsive.
    this.frameSize = 800
    this.buffer = new Float32Array(this.frameSize)
    this.filled = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel || channel.length === 0) return true

    let offset = 0
    while (offset < channel.length) {
      const space = this.frameSize - this.filled
      const take = Math.min(space, channel.length - offset)
      this.buffer.set(channel.subarray(offset, offset + take), this.filled)
      this.filled += take
      offset += take

      if (this.filled >= this.frameSize) {
        // Transfer the buffer to the main thread for zero-copy hand-off.
        const out = this.buffer
        this.port.postMessage(out, [out.buffer])
        this.buffer = new Float32Array(this.frameSize)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor("pcm-capture", PcmCaptureProcessor)

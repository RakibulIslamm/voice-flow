/**
 * Audio codec & rate conversion helpers.
 *
 * Browser channel uses webm-opus end-to-end (Deepgram autodetects the
 * container, ElevenLabs outputs MP3 we forward as bytes), so none of these
 * are called yet. They're here for the Twilio channel — μ-law 8 kHz needs
 * conversion when we want to log/replay PCM or feed STT models that don't
 * support μ-law natively.
 */

/** ITU-T G.711 μ-law decode lookup table (256 entries → int16). */
const MULAW_DECODE_TABLE: Int16Array = (() => {
  const table = new Int16Array(256)
  for (let i = 0; i < 256; i++) {
    let mu = ~i & 0xff
    const sign = mu & 0x80 ? -1 : 1
    const exponent = (mu >> 4) & 0x07
    const mantissa = mu & 0x0f
    const sample = sign * ((((mantissa << 3) + 0x84) << exponent) - 0x84)
    table[i] = sample
  }
  return table
})()

/** μ-law (8 bits/sample) → linear PCM int16 (16 bits/sample). */
export function mulawToPcm(buf: Buffer): Buffer {
  const out = Buffer.alloc(buf.length * 2)
  for (let i = 0; i < buf.length; i++) {
    out.writeInt16LE(MULAW_DECODE_TABLE[buf[i]]!, i * 2)
  }
  return out
}

/** Linear PCM int16 → μ-law. */
export function pcmToMulaw(buf: Buffer): Buffer {
  const out = Buffer.alloc(buf.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = encodeMulawSample(buf.readInt16LE(i * 2))
  }
  return out
}

function encodeMulawSample(sample: number): number {
  const BIAS = 0x84
  const CLIP = 32635
  let s = sample
  let sign = (s >> 8) & 0x80
  if (sign !== 0) s = -s
  if (s > CLIP) s = CLIP
  s = s + BIAS

  let exponent = 7
  for (let mask = 0x4000; (s & mask) === 0 && exponent > 0; mask >>= 1) {
    exponent--
  }
  const mantissa = (s >> (exponent + 3)) & 0x0f
  return ~(sign | (exponent << 4) | mantissa) & 0xff
}

/**
 * Low-quality linear interpolation resampler for int16 PCM. Good enough for
 * an STT/TTS bridge where the codec is the bottleneck; swap in libsamplerate
 * or speex for production-grade quality.
 */
export function resamplePcm(
  buf: Buffer,
  fromRate: number,
  toRate: number,
): Buffer {
  if (fromRate === toRate) return buf
  const inSamples = buf.length / 2
  const outSamples = Math.round((inSamples * toRate) / fromRate)
  const out = Buffer.alloc(outSamples * 2)
  for (let i = 0; i < outSamples; i++) {
    const srcIdx = (i * (inSamples - 1)) / Math.max(1, outSamples - 1)
    const lo = Math.floor(srcIdx)
    const hi = Math.min(lo + 1, inSamples - 1)
    const t = srcIdx - lo
    const a = buf.readInt16LE(lo * 2)
    const b = buf.readInt16LE(hi * 2)
    out.writeInt16LE(Math.round(a + (b - a) * t), i * 2)
  }
  return out
}

// Makes the voiceover with Kokoro, which is free and runs on this machine: node video/voice.mjs <folder>   (needs kokoro-js next to it)
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; import { mkdir, writeFile } from "node:fs/promises";

const { KokoroTTS } = await import(pathToFileURL(createRequire("/home/user/voice/").resolve("kokoro-js")));
const { SCENES } = await import("./script.mjs"); const dir = process.argv[2]; await mkdir(dir, { recursive: true });
const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" }), out = {};
for (const s of SCENES) for (const [i, [line, , say]] of (s.say || []).entries()) { const a = await tts.generate(say || line, { voice: "af_heart", speed: 1.02 }); await a.save(`${dir}/${s.id}-${i}.wav`); out[`${s.id}-${i}`] = a.audio.length / a.sampling_rate; }
await writeFile(`${dir}/lengths.json`, JSON.stringify(out, null, 1)); console.log(out, Object.values(out).reduce((a, b) => a + b, 0));

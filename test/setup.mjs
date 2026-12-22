import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import Module from "manifold-3d";
import { setWasm } from "../src/solids.js";
import { setFont } from "../src/text.js";

const wasm = await Module();
wasm.setup();
setWasm(wasm);
const b = readFileSync(createRequire(import.meta.url).resolve("@fontsource/roboto/files/roboto-latin-700-normal.woff"));
setFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
export { wasm };

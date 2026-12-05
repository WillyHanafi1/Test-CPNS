/**
 * Backward-compatible entrypoint for generating the TIU CPNS PDF guide.
 * Delegates to the shared multi-guide engine in frontend/scripts/generate-guide.mjs.
 *
 * Usage:
 *   node frontend/scripts/generate-tiu-guide.mjs [--output <path>]
 */

import path from "node:path";
import { runGuideGenerator } from "./generate-guide.mjs";

let output = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === "--output" && argv[i + 1]) {
    output = path.resolve(argv[i + 1]);
    i += 1;
  }
}

runGuideGenerator("tiu", output).catch((err) => {
  console.error(err);
  process.exit(1);
});

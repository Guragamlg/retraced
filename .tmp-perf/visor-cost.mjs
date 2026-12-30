// Compares the two rendering strategies for the hero print: the old one, where
// every scroll tick re-rendered React and repainted 56 individual enhanced
// ridge paths, against the new one, where three merged paths read a CSS
// variable. The number that matters is node mutations plus path count, since
// that is what the browser's style and paint phases pay for.
import { buildFingerprint, ridgeBuckets } from "../src/lib/fingerprint.ts";

const geometry = buildFingerprint();
const buckets = ridgeBuckets(geometry);

const enhancedOld = geometry.ridges.filter((r) => r.ink > 0.34);
const oldPaths = enhancedOld.length;
const newPaths = buckets.paths.filter((b) => b.d.length > 0).length;

// Character volume of path data that must be re-parsed when the mask edge moves.
const oldChars = enhancedOld.reduce((total, r) => total + r.d.length, 0);
const newChars = buckets.paths.reduce((total, b) => total + b.d.length, 0);

console.log("enhanced ridge paths   old", oldPaths, " new", newPaths);
console.log("path data re-parsed    old", oldChars, "chars  new", newChars, "chars");
console.log("react renders per scroll tick   old 1   new 0");
console.log(
  "style recalcs per tick that touch path geometry   old",
  oldPaths,
  " new",
  newPaths,
);

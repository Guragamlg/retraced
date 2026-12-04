import { buildFingerprint } from "../src/lib/fingerprint.ts";
const g = buildFingerprint();
const base = g.ridges.map(r => r.d).join(" ").length;
const enhanced = g.ridges.filter(r => r.ink > 0.34);
console.log("base merged chars", base);
console.log("old svg path nodes (base 56 + enhanced " + enhanced.length + ")", 56 + enhanced.length);
console.log("new svg path nodes", 1 + 3);

import { buildFingerprint } from "../src/lib/fingerprint.ts";
const t=performance.now();
const g=buildFingerprint();
console.log("ridges", g.ridges.length, "points", g.stats.totalPoints, "minutiae", g.minutiae.length, "build ms", (performance.now()-t).toFixed(1));
console.log("path data chars", g.ridges.reduce((a,r)=>a+r.d.length,0));

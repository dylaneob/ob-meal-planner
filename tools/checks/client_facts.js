"use strict";
const fs = require("fs"), path = require("path");
const T = require(path.join(__dirname, "loader.js"));
const [recFile, ansFile] = process.argv.slice(2);
if(!recFile || !ansFile){ console.error("usage: node tools/checks/client_facts.js <record.json> <answers.md>"); process.exit(2); }
const rec = JSON.parse(fs.readFileSync(recFile, "utf8")), txt = fs.readFileSync(ansFile, "utf8");
const head = (/^---\n([\s\S]*?)\n---/.exec(txt) || [,""])[1];
const raw = key => { const m = new RegExp(`^${key}:\\s*\\[(.*)\\]\\s*$`, "m").exec(head); return m ? m[1] : null; };
const list = key => { const r = raw(key); if(r === null){ console.error(`${path.basename(ansFile)}: no readable "${key}: [...]" line in the header`); process.exit(2); }
  return r.split(/,\s+/).map(s => s.trim()).filter(Boolean).map(s => new RegExp(s, "i")); };
const avoid = list("avoid"), allow = list("allow"), loves = list("loves");
const only = (raw("only") || "").split(/,\s+/).filter(Boolean).map(s => { const [f, m] = s.split("=>"); return { f:new RegExp(f.trim(), "i"), m:new RegExp((m||"").trim(), "i"), src:s.trim() }; });
const where = new Map();
const note = (id, w) => { const f = T.FOOD_BY_ID[id]; if(!f) return; const n = f.name.toLowerCase(); (where.get(n) || where.set(n, new Set()).get(n)).add(w); };
(rec.week||[]).forEach(d => (d.meals||[]).forEach(m => (m.items||[]).forEach(it => note(it.id, `${d.name} ${m.name}: ${m.dish||""}`))));
const P = rec.profile || {};
(P.trades||[]).forEach(t => (t.items||[]).forEach(it => note(it.id, `${t.head||t.name} (trade)`)));
[P.buildMeals, P.buildLunch].filter(Boolean).forEach(bm => (bm.blocks || [{ title:"Build your own lunch", groups:bm.groups }]).forEach(b =>
  (b.groups||[]).forEach(g => (g.items||[]).forEach(it => note(it.id, `${b.title} list`)))));
const hits = [];
where.forEach((w, n) => { const a = avoid.find(re => re.test(n)); if(a && !allow.some(re => re.test(n))) hits.push(`${n}: matches "${a.source}" (on ${[...w].slice(0,3).join(", ")}${w.size > 3 ? " and more" : ""})`); });
where.forEach((w, n) => only.forEach(o => { if(!o.f.test(n)) return; const bad = [...w].filter(x => !o.m.test(x));
  if(bad.length) hits.push(`${n}: only in ${o.m.source}, but on ${bad.slice(0,3).join(", ")}${bad.length > 3 ? " and more" : ""}`); }));
const names = [...where.keys()];
const present = loves.filter(re => names.some(n => re.test(n))).map(re => re.source), missing = loves.filter(re => !names.some(n => re.test(n))).map(re => re.source);
if(hits.length){ console.log("FOODS THE CLIENT SAID THEY AVOID:"); hits.forEach(h => console.log("   " + h)); }
if(missing.length) console.log(`loved, not on the plan: ${missing.join(", ")}`);
console.log(`${names.length} foods checked against ${path.basename(ansFile)}: ${hits.length} the client avoids; ${present.length} of ${loves.length} loved foods on the plan`);
process.exit(hits.length ? 1 : 0);

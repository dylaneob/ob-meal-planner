"use strict";
const fs = require("fs"), path = require("path");
const dayKey = (P, seed) => seed + "|" + JSON.stringify(P);
module.exports = function install(T){
  const dir = process.env.OB_DAYCACHE;
  if(!dir || !T || typeof T.buildOneDay !== "function") return 0;
  const cache = new Map();
  fs.readdirSync(dir).filter(f => /^days-.*\.json$/.test(f)).forEach(f => {
    const part = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    Object.entries(part).forEach(([k, v]) => cache.set(k, v));
  });
  const build = T.buildOneDay;
  T.buildOneDay = function(P, seed){
    const hit = cache.get(dayKey(P, seed));
    return hit === undefined ? build.apply(this, arguments) : JSON.parse(hit);
  };
  return cache.size;
};
module.exports.dayKey = dayKey;

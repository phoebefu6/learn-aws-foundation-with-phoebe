// Runs assets/awf-live.js headlessly in node (the same file the browser runs) and prints the canon JSON.
// Usage: node materials/awf-node.js > node.json | node materials/awf-node.js --rows <rung> | --selftest
var fs = require("fs"), path = require("path");
global.window = {};
global.document = undefined;
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "awf-sample.js"), "utf8"));
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "awf-live.js"), "utf8"));
var E = window.AWF_ENGINE;
if (process.argv[2] === "--rows") {
  var s = E.run(process.argv[3]);
  s.rows.forEach(function (r) { console.log(r.id + "\t" + (r.allowed ? "ALLOW" : "BLOCK") + "\t" + r.hop + "\t" + r.via.join("+")); });
  console.log(JSON.stringify({ reach: s.reach, held: s.held, edge: s.edge, exposed: s.exposed, keys: s.keys, cost: s.cost }));
} else if (process.argv[2] === "--selftest") {
  console.log(JSON.stringify({ clean: E.selfTest(null), shortest: E.selfTest("shortest"), nodeny: E.selfTest("nodeny") }));
} else {
  process.stdout.write(JSON.stringify(E.canon(), null, 1));
}

/* awf-live.js - the reachability bench for learn-aws-foundation-with-phoebe.
   The engine is real: every verdict is computed in the browser from the config in awf-sample.js
   (security group egress, longest-prefix route match, gateway / NAT / endpoint, endpoint policy,
   trust policy, permissions boundary, permission policy). The config is the CONSTRUCTED Ironbark
   Freight foundation. Costs are modelled from list prices. materials/awf_reference.py reproduces
   every number in canon() and materials/compare-ladder.py checks the two by value. */
(function () {
  "use strict";
  var D = window.AWF_DATA, M = D.meta, PR = M.price;

  /* ---------- addresses ---------- */
  function ip2int(ip) { var p = String(ip).split("."); return (+p[0]) * 16777216 + (+p[1]) * 65536 + (+p[2]) * 256 + (+p[3]); }
  function int2ip(n) { return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join("."); }
  function parseCidr(c) { var s = String(c).split("/"), len = +s[1], raw = ip2int(s[0]), size = Math.pow(2, 32 - len); return { base: raw - (raw % size), raw: raw, len: len, size: size }; }
  function inCidr(ip, c) { var k = parseCidr(c), n = ip2int(ip); return n >= k.base && n < k.base + k.size; }
  function cidrsOf(dest) { return M.prefixLists[dest] || [dest]; }
  function keys(o) { return Object.keys(o).sort(); }

  /* wildcard match: * is any run of characters, ? is exactly one */
  function glob(pat, s) {
    var p = 0, i = 0, star = -1, mark = 0;
    while (i < s.length) {
      if (p < pat.length && (pat.charAt(p) === "?" || pat.charAt(p) === s.charAt(i))) { p++; i++; }
      else if (p < pat.length && pat.charAt(p) === "*") { star = p; mark = i; p++; }
      else if (star !== -1) { p = star + 1; mark++; i = mark; }
      else return false;
    }
    while (p < pat.length && pat.charAt(p) === "*") p++;
    return p === pat.length;
  }
  function list(x) { return Array.isArray(x) ? x : [x]; }
  function anyGlob(pats, v) { return list(pats).some(function (p) { return glob(p, v); }); }

  /* allow / deny / none for one policy document; an explicit deny wins inside the document */
  function decide(policy, action, resource) {
    var out = "none";
    policy.Statement.forEach(function (st) {
      if (anyGlob(st.Action, action) && anyGlob(st.Resource, resource)) {
        if (st.Effect === "Deny") out = "deny"; else if (out !== "deny") out = "allow";
      }
    });
    return out;
  }

  /* ---------- the network leg ---------- */
  function sgAllows(rules, ip, port, field) {
    return rules.some(function (r) {
      return (r.port === "all" || r.port === port) && cidrsOf(r[field]).some(function (c) { return inCidr(ip, c); });
    });
  }
  function lpm(cfg, rt, ip, fault) {
    var best = null;
    cfg.routeTables[rt].forEach(function (r) {
      cidrsOf(r.dest).forEach(function (c) {
        if (!inCidr(ip, c)) return;
        var len = parseCidr(c).len;
        if (best === null || (fault === "shortest" ? len < best.len : len > best.len)) best = { route: r, len: len, cidr: c };
      });
    });
    return best;
  }
  function resolve(cfg, w, svc) {
    var names = keys(cfg.endpoints), i, j;
    for (i = 0; i < names.length; i++) {
      var ep = cfg.endpoints[names[i]];
      if (ep.type !== "interface" || ep.service !== svc) continue;
      var az = cfg.subnets[w.subnet].az, pick = ep.subnets[0];
      for (j = 0; j < ep.subnets.length; j++) if (cfg.subnets[ep.subnets[j]].az === az) pick = ep.subnets[j];
      return { ip: int2ip(parseCidr(cfg.subnets[pick].cidr).base + 100 + i), endpoint: names[i] };
    }
    return { ip: M.services[svc].ip, endpoint: null };
  }
  function netLeg(cfg, w, leg, fault) {
    var path = [], svc = M.services[leg.service], r = resolve(cfg, w, leg.service), policy = null, via;
    function stop(hop, detail) { path.push({ hop: hop, ok: false, detail: detail }); return { ok: false, hop: hop, path: path, via: null }; }
    path.push({ hop: "name lookup", ok: true, detail: svc.host + " answers " + r.ip + (r.endpoint ? " (private DNS of " + r.endpoint + ")" : " (the service's public address)") });
    if (!sgAllows(cfg.sgs[w.sg].egress, r.ip, leg.port, "dest")) return stop("security group egress", w.sg + " has no outbound rule for port " + leg.port + " to " + r.ip);
    path.push({ hop: "security group egress", ok: true, detail: w.sg + " allows outbound port " + leg.port });
    var rt = cfg.subnets[w.subnet].rt, m = lpm(cfg, rt, r.ip, fault);
    if (!m) return stop("route table", rt + " has no route that matches " + r.ip + "; only local traffic leaves this subnet");
    var t = m.route.target;
    path.push({ hop: "route table", ok: true, detail: rt + ": most specific match is " + m.route.dest + (m.route.dest !== m.cidr ? " (" + m.cidr + ")" : "") + " to " + t });
    if (t === "local") {
      if (!r.endpoint) return stop("route table", r.ip + " is inside the VPC but nothing listens there");
      var ep = cfg.endpoints[r.endpoint];
      if (!sgAllows(cfg.sgs[ep.sg].ingress, w.ip, leg.port, "src")) return stop("interface endpoint", ep.sg + " does not allow port " + leg.port + " in from " + w.ip);
      path.push({ hop: "interface endpoint", ok: true, detail: r.endpoint + " takes the call on a private address; " + ep.sg + " allows port " + leg.port + " from the VPC" });
      via = "interface"; policy = ep.policy;
    } else if (t === "igw") {
      if (!w.publicIp) return stop("internet gateway", "the caller has no public address, so the internet gateway cannot carry the call");
      path.push({ hop: "internet gateway", ok: true, detail: "leaves through the internet gateway from a public address" });
      via = "igw";
    } else if (cfg.nats[t]) {
      var nrt = cfg.subnets[cfg.nats[t].subnet].rt, nm = lpm(cfg, nrt, r.ip, fault);
      if (!nm || nm.route.target !== "igw") return stop("NAT gateway", t + " sits in a subnet with no route to the internet gateway");
      path.push({ hop: "NAT gateway", ok: true, detail: t + " in " + cfg.nats[t].subnet + " forwards the call to the internet gateway; every GB is metered" });
      via = "nat";
    } else if (cfg.endpoints[t] && cfg.endpoints[t].type === "gateway") {
      path.push({ hop: "gateway endpoint", ok: true, detail: t + " carries the call to " + svc.label + " with no hourly or per-GB charge" });
      via = "gateway"; policy = cfg.endpoints[t].policy;
    } else return stop("route table", "the route points at " + t + ", which does not exist");
    if (policy && leg.action) {
      var wire = leg.wire || leg;
      if (decide(policy, wire.action, wire.resource) !== "allow") return stop("endpoint policy", "the endpoint policy has no Allow for " + wire.action + " on " + wire.resource);
      path.push({ hop: "endpoint policy", ok: true, detail: "allows " + wire.action + " on this resource" });
    } else if (via === "interface" || via === "gateway") {
      path.push({ hop: "endpoint policy", ok: true, detail: "default policy: full access through this endpoint" });
    }
    return { ok: true, via: via, path: path };
  }

  /* ---------- the identity chain ---------- */
  function conditionsHold(cond, token) {
    return keys(cond || {}).every(function (op) {
      return keys(cond[op]).every(function (k) {
        var claim = token[k.split(":").pop()], want = cond[op][k];
        if (claim === undefined) return false;
        return op === "StringLike" ? glob(want, claim) : claim === want;
      });
    });
  }
  function credentials(cfg, req) {
    var w = cfg.workloads[req.source], id, role, name;
    if (w) id = w.identity;
    else if (req.source === "ci") id = cfg.ci.type === "user" ? cfg.ci : { type: "oidc", role: cfg.ci.role };
    else id = { type: "oidc", role: req.role };
    if (id.type === "user") {
      var u = cfg.users[id.user];
      return { ok: true, name: "IAM user " + id.user, policy: u.policy, boundary: u.boundary || null,
        step: { hop: "credentials", ok: true, detail: "IAM user " + id.user + " signs with a stored access key that never expires" } };
    }
    name = id.role; role = cfg.roles[name];
    if (id.type === "role") {
      var okS = role.trust.Statement.some(function (st) { return st.Effect === "Allow" && st.Principal.Service === id.service && st.Action === "sts:AssumeRole"; });
      if (!okS) return { ok: false, name: "role " + name, step: { hop: "trust policy", ok: false, detail: "the trust policy of " + name + " does not name " + id.service } };
      return { ok: true, name: "role " + name, policy: role.policy, boundary: role.boundary,
        step: { hop: "trust policy", ok: true, detail: name + " trusts " + id.service + "; the job gets temporary credentials" } };
    }
    var tk = req.token, prov = cfg.oidcProviders[tk.iss];
    if (!role || !prov) return { ok: false, name: tk.sub, step: { hop: "trust policy", ok: false, detail: "no role in this account trusts " + tk.iss + ", so the token buys nothing" } };
    if (prov.aud.indexOf(tk.aud) === -1) return { ok: false, name: tk.sub, step: { hop: "trust policy", ok: false, detail: "the token audience " + tk.aud + " is not registered on the provider" } };
    var okO = role.trust.Statement.some(function (st) {
      return st.Effect === "Allow" && st.Principal.Federated === prov.arn && st.Action === "sts:AssumeRoleWithWebIdentity" && conditionsHold(st.Condition, tk);
    });
    if (!okO) return { ok: false, name: tk.sub, step: { hop: "trust policy", ok: false, detail: "the sub claim " + tk.sub + " does not satisfy the trust policy of " + name } };
    return { ok: true, name: "role " + name + " as " + tk.sub, policy: role.policy, boundary: role.boundary,
      step: { hop: "trust policy", ok: true, detail: name + " accepts the token: aud and sub both satisfy its conditions" } };
  }
  function permits(cred, leg) {
    if (!leg.action) return { ok: true, step: null };
    var d = decide(cred.policy, leg.action, leg.resource), b = cred.boundary ? decide(cred.boundary, leg.action, leg.resource) : "allow";
    if (d === "deny" || b === "deny") return { ok: false, step: { hop: "permission policy", ok: false, detail: "an explicit Deny covers " + leg.action + "; a Deny always wins" } };
    if (b !== "allow") return { ok: false, step: { hop: "permissions boundary", ok: false, detail: "the boundary does not include " + leg.action + ", so no policy on this role can grant it" } };
    if (d !== "allow") return { ok: false, step: { hop: "permission policy", ok: false, detail: "no statement allows " + leg.action + " on " + leg.resource } };
    return { ok: true, step: { hop: "permission policy", ok: true, detail: "allows " + leg.action } };
  }

  /* ---------- one request, hop by hop ---------- */
  function evaluate(cfg, req, fault) {
    var w = cfg.workloads[req.source], path = [], via = [], cred = null, i;
    function done(allowed, hop) { return { id: req.id, allowed: allowed, hop: hop, via: via, path: path, principal: cred ? cred.name : "" }; }
    for (i = 0; i < req.legs.length; i++) {
      var leg = req.legs[i], svc = M.services[leg.service];
      path.push({ hop: "call", ok: true, detail: (req.legs.length > 1 ? "leg " + (i + 1) + " of " + req.legs.length + ": " : "") + (leg.action || "HTTPS") + " to " + svc.label });
      if (w) {
        var n = netLeg(cfg, w, leg, fault);
        path = path.concat(n.path);
        if (!n.ok) return done(false, n.hop);
        via.push(n.via);
      } else {
        path.push({ hop: "network", ok: true, detail: "the caller is outside the VPC and uses the service's public endpoint" });
        via.push("public");
      }
      if (!leg.action) continue;
      if (!cred) {
        cred = credentials(cfg, req);
        path.push(cred.step);
        if (!cred.ok) return done(false, cred.step.hop);
      }
      var p = permits(cred, leg);
      path.push(p.step);
      if (!p.ok) return done(false, p.step.hop);
    }
    return done(true, "arrives");
  }

  /* ---------- a whole rung ---------- */
  function rung(id) { for (var i = 0; i < D.rungs.length; i++) if (D.rungs[i].id === id) return D.rungs[i]; return null; }
  function exposed(cfg) {
    return keys(cfg.workloads).filter(function (k) {
      var w = cfg.workloads[k], m = lpm(cfg, cfg.subnets[w.subnet].rt, "203.0.113.10");
      return w.publicIp && m && m.route.target === "igw" && cfg.sgs[w.sg].ingress.some(function (r) { return r.src === "0.0.0.0/0"; });
    });
  }
  function run(id, fault) {
    var cfg = rung(id).cfg;
    var rows = D.requests.map(function (q) { var r = evaluate(cfg, q, fault); r.req = q; return r; });
    var s = { id: id, rows: rows, reach: 0, reachTotal: 0, held: 0, heldTotal: 0, edge: 0, intruder: "", requests: {} };
    var natGb = 0, epGb = 0;
    rows.forEach(function (r) {
      s.requests[r.id] = { allowed: r.allowed, hop: r.hop, via: r.via };
      if (r.req.expect === "allow") {
        s.reachTotal++;
        if (r.allowed) { s.reach++; if (r.via.indexOf("nat") !== -1 || r.via.indexOf("igw") !== -1) s.edge++; }
      } else {
        s.heldTotal++;
        if (!r.allowed) s.held++; else if (r.req.source === "outsider") s.intruder = r.req.token.sub;
      }
      if (r.allowed) r.req.legs.forEach(function (leg, i) { if (r.via[i] === "nat") natGb += leg.gb; if (r.via[i] === "interface") epGb += leg.gb; });
    });
    var nats = keys(cfg.nats).length, enis = 0;
    keys(cfg.endpoints).forEach(function (k) { if (cfg.endpoints[k].type === "interface") enis += cfg.endpoints[k].subnets.length; });
    s.exposed = exposed(cfg);
    s.keys = keys(cfg.users).reduce(function (a, k) { return a + cfg.users[k].keys; }, 0);
    s.cost = { nats: nats, enis: enis, natGb: natGb, epGb: epGb, natHours: nats * M.hours * PR.natHour, natData: natGb * PR.natGb, epHours: enis * M.hours * PR.epHour, epData: epGb * PR.epGb };
    s.cost.total = s.cost.natHours + s.cost.natData + s.cost.epHours + s.cost.epData;
    return s;
  }
  /* GB a month above which the all-interface-endpoint design costs less than natCount NAT gateways carrying the same traffic */
  function crossover(natCount) {
    var enis = run("allif").cost.enis;
    return Math.ceil((enis * M.hours * PR.epHour - natCount * M.hours * PR.natHour) / (PR.natGb - PR.epGb));
  }

  /* ---------- session exercises: CIDR, sub claims, lifecycle policy, alarm ---------- */
  function cidrInfo(text, cfg) {
    var m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})\s*$/.exec(text || "");
    if (!m || +m[1] > 255 || +m[2] > 255 || +m[3] > 255 || +m[4] > 255 || +m[5] > 32) return { valid: false, error: "Write a block as four numbers and a prefix length, for example 10.0.12.0/24." };
    var c = parseCidr(m.slice(1, 5).join(".") + "/" + m[5]), vpc = parseCidr(M.vpc), o = { valid: true, len: c.len, total: c.size };
    o.network = int2ip(c.base); o.last = int2ip(c.base + c.size - 1); o.aligned = c.raw === c.base;
    o.sizeOk = c.len >= 16 && c.len <= 28; o.usable = o.sizeOk ? c.size - 5 : 0;
    o.inVpc = c.base >= vpc.base && c.base + c.size <= vpc.base + vpc.size;
    o.overlaps = keys(cfg.subnets).filter(function (k) { var s = parseCidr(cfg.subnets[k].cidr); return c.base < s.base + s.size && s.base < c.base + c.size; });
    return o;
  }
  /* IAM refuses to save a gitlab.com trust policy whose sub condition is missing or is only wildcards */
  function iamAcceptsSub(pattern) { return pattern.replace(/[*?]/g, "").length > 0; }
  function subAdmits(op, pattern, sub) { return op === "StringLike" ? glob(pattern, sub) : pattern === sub; }

  function lifecycle(policy, images) {
    var errs = [], rules = policy && policy.rules, seen = {}, top = 0;
    if (!Array.isArray(rules) || !rules.length) return { errors: ["A lifecycle policy needs a \"rules\" list with at least one rule."], rows: [], expired: 0 };
    rules.forEach(function (r, i) {
      var s = r.selection || {}, n = "Rule " + (i + 1) + ": ";
      if (!(r.rulePriority >= 1) || Math.floor(r.rulePriority) !== r.rulePriority) errs.push(n + "rulePriority must be a positive whole number.");
      else if (seen[r.rulePriority]) errs.push(n + "rulePriority " + r.rulePriority + " is used twice; each rule needs its own.");
      seen[r.rulePriority] = true; top = Math.max(top, r.rulePriority || 0);
      if (["tagged", "untagged", "any"].indexOf(s.tagStatus) === -1) errs.push(n + "tagStatus must be tagged, untagged or any.");
      var lists = (s.tagPrefixList ? 1 : 0) + (s.tagPatternList ? 1 : 0);
      if (s.tagStatus === "tagged" && lists !== 1) errs.push(n + "a tagged rule needs tagPrefixList or tagPatternList, and not both.");
      if (s.tagStatus === "untagged" && lists) errs.push(n + "an untagged rule must leave out the tag lists.");
      if (["imageCountMoreThan", "sinceImagePushed"].indexOf(s.countType) === -1) errs.push(n + "countType here is imageCountMoreThan or sinceImagePushed (the pulled and transitioned types are not modelled).");
      if (!(s.countNumber >= 1) || Math.floor(s.countNumber) !== s.countNumber) errs.push(n + "countNumber must be a positive whole number.");
      if (s.countType === "sinceImagePushed" && s.countUnit !== "days") errs.push(n + "sinceImagePushed needs countUnit \"days\".");
      if (s.countType === "imageCountMoreThan" && s.countUnit !== undefined) errs.push(n + "imageCountMoreThan takes no countUnit.");
      if (!r.action || r.action.type !== "expire") errs.push(n + "action type here is expire (transition to archive is not modelled).");
    });
    rules.forEach(function (r, i) { if (r.selection && r.selection.tagStatus === "any" && r.rulePriority !== top) errs.push("Rule " + (i + 1) + ": a tagStatus any rule must carry the highest rulePriority number."); });
    if (errs.length) return { errors: errs, rows: [], expired: 0 };
    var rows = images.map(function (im) { return { digest: im.digest, days: im.days, tags: im.tags, by: 0 }; });
    rows.sort(function (a, b) { return a.days - b.days; });
    rules.slice().sort(function (a, b) { return a.rulePriority - b.rulePriority; }).forEach(function (r) {
      var s = r.selection;
      var sel = rows.filter(function (im) {
        if (s.tagStatus === "any") return true;
        if (s.tagStatus === "untagged") return im.tags.length === 0;
        if (s.tagPrefixList) return s.tagPrefixList.every(function (p) { return im.tags.some(function (t) { return t.indexOf(p) === 0; }); });
        return s.tagPatternList.every(function (p) { return im.tags.some(function (t) { return glob(p, t); }); });
      });
      var out = s.countType === "imageCountMoreThan" ? sel.slice(s.countNumber) : sel.filter(function (im) { return im.days > s.countNumber; });
      out.forEach(function (im) { if (!im.by) im.by = r.rulePriority; });
    });
    return { errors: [], rows: rows, expired: rows.filter(function (r) { return r.by; }).length };
  }

  function alarm(series, threshold, m, n, treat) {
    var state = "INSUFFICIENT_DATA", states = [], notes = 0;
    series.forEach(function (v, i) {
      var win = series.slice(Math.max(0, i - n + 1), i + 1), miss = 0, breach = 0, next = state;
      win.forEach(function (x) { if (x === null) miss++; else if (x > threshold) breach++; });
      if (treat === "ignore" && v === null) next = state;
      else if (treat === "missing" && miss === win.length) next = "INSUFFICIENT_DATA";
      else next = breach + (treat === "breaching" ? miss : 0) >= m ? "ALARM" : "OK";
      if (next === "ALARM" && state !== "ALARM") notes++;
      state = next; states.push(state);
    });
    return { states: states, notifications: notes };
  }

  /* ---------- canon + self-test ---------- */
  function canon() {
    var c = { rungs: {}, crossover: { oneNat: crossover(1), natPerAz: crossover(2) }, lifecycle: {}, alarm: {}, cidr: {}, sub: {} };
    D.rungs.forEach(function (r) {
      var s = run(r.id);
      c.rungs[r.id] = { reach: s.reach, reachTotal: s.reachTotal, held: s.held, heldTotal: s.heldTotal, edge: s.edge, exposed: s.exposed, keys: s.keys, intruder: s.intruder, cost: s.cost, requests: s.requests };
    });
    keys(D.lifecycle).forEach(function (k) {
      var l = lifecycle(D.lifecycle[k], D.images);
      c.lifecycle[k] = { expired: l.expired, kept: l.rows.length - l.expired, by: l.rows.map(function (r) { return r.by; }) };
    });
    D.alarm.presets.forEach(function (p) { c.alarm[p[0]] = alarm(D.alarm.series, D.alarm.threshold, p[1], p[2], p[3]); });
    ["10.0.12.0/24", "10.0.10.128/25", "10.0.20.0/28", "10.1.0.0/24", "10.0.12.0/29"].forEach(function (t) {
      var i = cidrInfo(t, rung("oidc").cfg);
      c.cidr[t] = { total: i.total, usable: i.usable, inVpc: i.inVpc, sizeOk: i.sizeOk, overlaps: i.overlaps, last: i.last };
    });
    [["StringEquals", D.subOk], ["StringLike", "project_path:ironbark-freight/data-platform:ref_type:branch:ref:*"], ["StringLike", "project_path:ironbark-freight/*"], ["StringLike", "project_path:*:ref_type:branch:ref:main"], ["StringLike", "*"]].forEach(function (p) {
      c.sub[p[0] + " " + p[1]] = { saved: iamAcceptsSub(p[1]), own: subAdmits(p[0], p[1], D.subOk), outsider: subAdmits(p[0], p[1], D.subOut) };
    });
    return c;
  }
  /* properties that must hold; each one fails when its fault is planted */
  function selfTest(fault) {
    var fails = [], s4 = run("s3gw", fault), s6 = run("oidc", fault);
    if (s4.requests["raw-read"].via[0] !== "gateway") fails.push("longest-prefix match: the S3 call must take the gateway endpoint, not the default route");
    s6.rows.forEach(function (r) { if ((r.req.expect === "allow") !== r.allowed) fails.push("rung 6: " + r.id + " should " + r.req.expect); });
    var pol = { Statement: [{ Effect: "Allow", Action: ["s3:*"], Resource: ["*"] }, { Effect: fault === "nodeny" ? "Allow" : "Deny", Action: ["s3:DeleteObject"], Resource: ["*"] }] };
    if (decide(pol, "s3:DeleteObject", "arn:aws:s3:::x/y") !== "deny") fails.push("an explicit Deny must beat an Allow");
    if (run("wide", fault).intruder !== D.subOut) fails.push("the widened sub condition must admit the outside project");
    if (alarm([3, 3, 0], 2, 2, 3, "missing").states[1] !== "ALARM") fails.push("2 of 3 breaching datapoints must raise the alarm");
    return { pass: fails.length === 0, fails: fails };
  }

  var ENGINE = { glob: glob, decide: decide, lpm: lpm, evaluate: evaluate, run: run, rung: rung, crossover: crossover, cidrInfo: cidrInfo, iamAcceptsSub: iamAcceptsSub, subAdmits: subAdmits, lifecycle: lifecycle, alarm: alarm, canon: canon, selfTest: selfTest };
  window.AWF_ENGINE = ENGINE;

  /* ---------- widgets ---------- */
  if (typeof document === "undefined" || !document.createElement) return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function usd(e4) { return "$" + (Math.round(e4 / 100) / 100).toFixed(2); }
  function rate(e4) { return "$" + (e4 / 10000).toFixed(e4 % 100 ? 3 : 2); }
  function num(n) { return n.toLocaleString("en-GB"); }
  var VIA = { igw: "internet gateway", nat: "NAT gateway", gateway: "gateway endpoint", "interface": "interface endpoint", "public": "public endpoint" };
  var CASE = M.case;
  var WHY = {
    "public": "Where Ironbark started. Everything sits in public subnets with public addresses, so every call leaves through the internet gateway and nothing extra is billed. It all works. It is also reachable from the internet on two open ports, three access keys that never expire are stored on disk and in CI, and the deploy key can create IAM users.",
    "private": "The workloads move to private subnets and run as roles. The private route table holds only the local route, so every outbound call stops at the route table. Nothing is exposed any more and nothing works either. The CI pipeline is outside the VPC, so its push still arrives, on a stored key.",
    "nat": "One NAT gateway in a public subnet, and a default route to it from the private subnets. Every call arrives again. Every GB, including 444 GB a month of S3 traffic, is now metered by the NAT gateway.",
    "s3gw": "A gateway endpoint for S3 adds a more specific route. Longest-prefix match sends S3 calls to the endpoint, which has no hourly or per-GB charge, and the default route keeps carrying everything else. Same verdicts, lower bill.",
    "ecr": "Two interface endpoints, ecr.api and ecr.dkr, in both zones. The image pull no longer touches the NAT gateway: the manifest comes through the interface endpoints and the layers through the S3 gateway endpoint. The bill goes up, because interface endpoints are billed per zone per hour. What you buy is a pull that does not depend on the internet path.",
    "oidc": "The stored deploy key is deleted. The pipeline presents a short-lived GitLab token and the deploy role's trust policy accepts one exact sub claim. A permissions boundary on the role stops the leftover iam:* line. Zero stored keys, both must-block requests held.",
    "allif": "The obvious next step that backfires at this size: remove the NAT gateway and put an interface endpoint in front of every service in both zones, S3 included. Exposure is unchanged at zero. The bill is the highest on the board, and the one call that needs the public internet now has no route.",
    "wide": "One edit to the trust policy: the sub condition becomes StringLike with a wildcard where the project path was. IAM saves it, because the value is not only wildcards. Any GitLab.com project with a main branch can now assume Ironbark's deploy role.",
    "tight": "A well-meant tightening: the S3 endpoint policy now lists only the two lake buckets. The open weather read stops at the endpoint policy, and so does the image pull, because ECR stores image layers in an S3 bucket that the policy no longer names."
  };

  function costLine(c) {
    var parts = [];
    if (c.nats) parts.push(c.nats + " NAT gateway x " + M.hours + " h = " + usd(c.natHours));
    if (c.natGb) parts.push(c.natGb + " GB through NAT = " + usd(c.natData));
    if (c.enis) parts.push(c.enis + " endpoint network interfaces (one per endpoint per zone) x " + M.hours + " h = " + usd(c.epHours));
    if (c.epGb) parts.push(c.epGb + " GB through interface endpoints = " + usd(c.epData));
    if (!parts.length) parts.push("no NAT gateway and no interface endpoints, so nothing on these two price lines");
    return parts.join(" · ");
  }
  function pathList(r) {
    var ol = el("ol", "awf-path");
    r.path.forEach(function (p) {
      var li = el("li", p.ok ? (p.hop === "call" ? "awf-leg" : "") : "awf-stop");
      li.appendChild(el("b", null, p.hop === "call" ? "Call" : p.hop.charAt(0).toUpperCase() + p.hop.slice(1)));
      li.appendChild(el("span", null, " " + p.detail + (p.ok ? "" : " (blocked here)")));
      ol.appendChild(li);
    });
    ol.appendChild(el("li", r.allowed ? "awf-ok" : "awf-stop", r.allowed ? "Arrives." : "Blocked at: " + r.hop + "."));
    return ol;
  }
  function verdict(r) {
    var good = (r.req.expect === "allow") === r.allowed;
    var txt = r.allowed ? (r.req.expect === "allow" ? "arrives" : "gets in") : (r.req.expect === "allow" ? "blocked" : "held out");
    return el("td", "awf-verdict " + (good ? "awf-good" : "awf-bad"), txt);
  }
  function rail(root, extra) {
    root.appendChild(el("p", "awf-rail", CASE + ". The network, roles and policies are invented; the checks are computed live in your browser. " + extra));
  }

  function mountFull(root) {
    var state = { rung: root.getAttribute("data-rung") || "public", open: null };
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "The reachability bench · Ironbark Freight's foundation (constructed)"));
    rail(root, "Costs are modelled from list price: " + M.regionName + ", read " + M.priceRead + ", " + M.hours + " hours a month, at Ironbark's stated 460 GB a month. Addresses for AWS services are documentation ranges, not real ones.");
    var presets = el("div", "awf-presets");
    D.rungs.forEach(function (rg) {
      var trap = ["allif", "wide", "tight"].indexOf(rg.id) !== -1;
      var b = el("button", "awf-preset" + (trap ? " awf-trap" : ""), rg.label);
      b.type = "button"; b.setAttribute("data-rung", rg.id);
      b.addEventListener("click", function () { api.setRung(rg.id); });
      presets.appendChild(b);
    });
    var sb = el("button", "awf-preset", "Scorecard");
    sb.type = "button"; sb.setAttribute("data-rung", "scorecard");
    sb.addEventListener("click", function () { api.setRung("scorecard"); });
    presets.appendChild(sb);
    root.appendChild(presets);
    root.appendChild(el("p", "awf-note", "Rungs 1 to 6 climb the ladder. The dashed buttons start from rung 6: one is the obvious fix that costs more, two break the foundation on purpose. Click a row to see its path hop by hop."));
    var headline = el("div", "awf-headline"), why = el("p", "awf-why"), tw = el("div", "awf-tablewrap"), detail = el("div", "awf-detail"), foot = el("p", "awf-foot");
    root.appendChild(headline); root.appendChild(why); root.appendChild(tw); root.appendChild(detail); root.appendChild(foot);

    function scorecard() {
      headline.innerHTML = ""; detail.innerHTML = "";
      headline.appendChild(el("div", "awf-big", "Every rung, side by side"));
      why.textContent = "No single column tells you which foundation is best. Rung 1 is the cheapest and reaches everything. Rung 6 holds every line and costs the most of the six. The cost columns are modelled from list price; your traffic will move them.";
      tw.innerHTML = "";
      var t = el("table", "clean awf-table"), hr = el("tr");
      ["Foundation", "Intended requests that arrive", "Must-block requests held", "Workloads open to the internet", "Stored keys", "Calls through NAT or the internet gateway", "Modelled cost a month"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      t.appendChild(hr);
      D.rungs.forEach(function (rg) {
        var s = run(rg.id), tr = el("tr");
        tr.appendChild(el("td", "awf-q", rg.label));
        tr.appendChild(el("td", "awf-num" + (s.reach < s.reachTotal ? " awf-bad" : ""), s.reach + " of " + s.reachTotal));
        tr.appendChild(el("td", "awf-num" + (s.held < s.heldTotal ? " awf-bad" : ""), s.held + " of " + s.heldTotal));
        tr.appendChild(el("td", "awf-num" + (s.exposed.length ? " awf-bad" : ""), String(s.exposed.length)));
        tr.appendChild(el("td", "awf-num" + (s.keys ? " awf-bad" : ""), String(s.keys)));
        tr.appendChild(el("td", "awf-num", String(s.edge)));
        tr.appendChild(el("td", "awf-num", usd(s.cost.total)));
        t.appendChild(tr);
      });
      tw.appendChild(t);
    }
    function render() {
      [].forEach.call(presets.children, function (b) { b.classList.toggle("is-on", b.getAttribute("data-rung") === state.rung); });
      if (state.rung === "scorecard") { scorecard(); footer(); return; }
      var s = run(state.rung);
      headline.innerHTML = "";
      var big = el("div", "awf-big");
      big.appendChild(el("b", null, s.reach + " of " + s.reachTotal));
      big.appendChild(el("span", null, "intended requests arrive · modelled cost " + usd(s.cost.total) + " a month"));
      headline.appendChild(big);
      var two = el("div", "awf-two");
      function stat(txt, bad) { two.appendChild(el("span", "awf-stat" + (bad ? " is-bad" : ""), txt)); }
      stat(s.held + " of " + s.heldTotal + " must-block requests held", s.held < s.heldTotal);
      stat(s.exposed.length + " workloads open to the internet", s.exposed.length > 0);
      stat(s.keys + " stored access keys", s.keys > 0);
      stat(s.edge + " requests leave through NAT or the internet gateway", false);
      headline.appendChild(two);
      headline.appendChild(el("p", "awf-cost", "Cost line (modelled from list price): " + costLine(s.cost) + ". Not modelled: data transfer out, public IPv4 address charges, the services themselves."));
      if (s.intruder) headline.appendChild(el("p", "awf-alert", "Got in: " + s.intruder + " assumed ironbark-deploy. That principal belongs to no one at Ironbark."));
      if (state.rung === "allif") headline.appendChild(el("p", "awf-alert", "Crossover: this design only beats one NAT gateway carrying the same traffic above " + num(crossover(1)) + " GB a month. Against one NAT gateway per zone, which is what AWS recommends for resilience, the line falls to " + num(crossover(2)) + " GB. Ironbark moves 460."));
      why.textContent = WHY[state.rung];
      tw.innerHTML = "";
      var t = el("table", "clean awf-table"), hr = el("tr");
      ["#", "Request (constructed)", "Should", "Verdict", "Deciding hop", "Carried by"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      t.appendChild(hr);
      s.rows.forEach(function (r, i) {
        var tr = el("tr", "awf-row");
        tr.tabIndex = 0;
        tr.appendChild(el("td", "awf-num", String(i + 1)));
        tr.appendChild(el("td", "awf-q", r.req.label));
        tr.appendChild(el("td", "awf-id", r.req.expect === "allow" ? "arrive" : "be held out"));
        tr.appendChild(verdict(r));
        tr.appendChild(el("td", "awf-id", r.allowed ? "none" : r.hop));
        tr.appendChild(el("td", "awf-id", r.via.map(function (v) { return VIA[v]; }).filter(function (v, k, a) { return a.indexOf(v) === k; }).join(" + ") || "nothing: it never left"));
        function show() { state.open = r.id; detail.innerHTML = ""; detail.appendChild(el("p", "awf-dt", "Request " + (i + 1) + ", hop by hop: " + r.req.label)); detail.appendChild(pathList(r)); }
        tr.addEventListener("click", show);
        tr.addEventListener("keydown", function (e) { if (e.key === "Enter") show(); });
        t.appendChild(tr);
        if (state.open === r.id) show();
      });
      tw.appendChild(t);
      if (!state.open) detail.innerHTML = "";
      footer();
    }
    function footer() {
      var st = selfTest(null), planted = selfTest("shortest");
      foot.textContent = "Prices used: NAT gateway " + rate(PR.natHour) + " an hour and " + rate(PR.natGb) + " a GB; interface endpoint " + rate(PR.epHour) + " an hour in each zone and " + rate(PR.epGb) + " a GB; gateway endpoint no charge. Engine self-test: " + (st.pass ? "pass" : "FAIL") + "; planted routing fault detected: " + (planted.pass ? "no" : "yes") + ".";
    }
    var api = { setRung: function (id) { state.rung = id; state.open = null; render(); }, open: function (id) { state.open = id; render(); }, canon: canon };
    render();
    return api;
  }

  function mountTry(root) {
    var state = { rung: root.getAttribute("data-rung") || "nat", req: root.getAttribute("data-req") || "raw-read" };
    var only = root.getAttribute("data-rungs"), allow = only === null ? null : only.split(",");
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "Trace one request, hop by hop (constructed)"));
    rail(root, "Pick a foundation and a request; the path below is what the engine walked.");
    var s1 = el("select", "awf-select"), s2 = el("select", "awf-select");
    s1.setAttribute("aria-label", "Foundation"); s2.setAttribute("aria-label", "Request");
    D.rungs.forEach(function (rg) { if (allow && allow.indexOf(rg.id) === -1) return; var o = el("option", null, rg.label); o.value = rg.id; if (rg.id === state.rung) o.selected = true; s1.appendChild(o); });
    D.requests.forEach(function (q) { var o = el("option", null, q.label); o.value = q.id; if (q.id === state.req) o.selected = true; s2.appendChild(o); });
    root.appendChild(s1); root.appendChild(s2);
    var out = el("div", "awf-tryout");
    root.appendChild(out);
    function render() {
      var s = run(state.rung), r = s.rows.filter(function (x) { return x.id === state.req; })[0];
      out.innerHTML = "";
      out.appendChild(el("p", "awf-fired", (r.allowed ? "Arrives" : "Blocked at the " + r.hop) + (r.principal ? " · caller: " + r.principal : "")));
      out.appendChild(pathList(r));
    }
    s1.addEventListener("change", function () { state.rung = s1.value; render(); });
    s2.addEventListener("change", function () { state.req = s2.value; render(); });
    render();
    return { set: function (rg, rq) { state.rung = rg; state.req = rq; s1.value = rg; s2.value = rq; render(); } };
  }

  function mountCidr(root) {
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "Carve a subnet out of 10.0.0.0/16 (constructed)"));
    rail(root, "Ironbark's VPC already holds four subnets: 10.0.0.0/24, 10.0.1.0/24, 10.0.10.0/24 and 10.0.11.0/24. Type a block and the arithmetic is done for real.");
    var inp = el("input", "awf-input"); inp.type = "text"; inp.value = root.getAttribute("data-cidr") || "10.0.12.0/24"; inp.setAttribute("aria-label", "A CIDR block");
    root.appendChild(inp);
    var out = el("div", "awf-tryout"); root.appendChild(out);
    function render() {
      var i = cidrInfo(inp.value, rung("oidc").cfg);
      out.innerHTML = "";
      if (!i.valid) { out.appendChild(el("p", "awf-fired", i.error)); return; }
      var ok = i.sizeOk && i.inVpc && !i.overlaps.length && i.aligned;
      out.appendChild(el("p", "awf-fired", ok ? "Fits: " + num(i.usable) + " usable addresses" : "Does not fit yet"));
      var ul = el("ul", "awf-list");
      ul.appendChild(el("li", null, "Addresses in the block: " + num(i.total) + " (" + i.network + " to " + i.last + ")"));
      ul.appendChild(el("li", null, i.sizeOk ? "Usable by you: " + num(i.usable) + ", because AWS reserves the first four addresses and the last one in every subnet" : "Size: a subnet must be between /16 and /28; this is /" + i.len));
      ul.appendChild(el("li", null, i.aligned ? "Starts on a block boundary" : "Does not start on a block boundary: a /" + i.len + " that contains this address starts at " + i.network));
      ul.appendChild(el("li", null, i.inVpc ? "Inside the VPC range " + M.vpc : "Outside the VPC range " + M.vpc));
      ul.appendChild(el("li", null, i.overlaps.length ? "Overlaps an existing subnet: " + i.overlaps.join(", ") : "Overlaps no existing subnet"));
      out.appendChild(ul);
    }
    inp.addEventListener("input", render); render();
    return { set: function (v) { inp.value = v; render(); } };
  }

  function mountSub(root) {
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "Who does this sub condition let in? (constructed)"));
    rail(root, "The wildcard matching is the engine's own; a real trust policy is evaluated by AWS STS. The save check follows the IAM rule for gitlab.com: the sub condition must be present and must not be only wildcards.");
    var sel = el("select", "awf-select"); sel.setAttribute("aria-label", "Condition operator");
    ["StringEquals", "StringLike"].forEach(function (o) { var e = el("option", null, o); e.value = o; sel.appendChild(e); });
    var pat = el("input", "awf-input"); pat.type = "text"; pat.value = root.getAttribute("data-pattern") || D.subOk; pat.setAttribute("aria-label", "Value of gitlab.com:sub in the trust policy");
    root.appendChild(sel); root.appendChild(pat);
    var out = el("div", "awf-tryout"); root.appendChild(out);
    var callers = [["Ironbark's pipeline, main branch", D.subOk], ["Ironbark's pipeline, a feature branch", "project_path:ironbark-freight/data-platform:ref_type:branch:ref:feature/new-loader"], ["Another Ironbark project, main branch", "project_path:ironbark-freight/website:ref_type:branch:ref:main"], ["An outside project, main branch", D.subOut]];
    function render() {
      out.innerHTML = "";
      var saved = iamAcceptsSub(pat.value), n = 0;
      if (!saved) { out.appendChild(el("p", "awf-fired", "IAM refuses to save this trust policy: the sub value is only wildcards.")); return; }
      var ul = el("ul", "awf-list");
      callers.forEach(function (c) { var a = subAdmits(sel.value, pat.value, c[1]); if (a) n++; ul.appendChild(el("li", a ? "awf-in" : "", (a ? "Admitted: " : "Refused: ") + c[0] + " · " + c[1])); });
      out.appendChild(el("p", "awf-fired", n + " of 4 callers can assume the role"));
      out.appendChild(ul);
      if (sel.value === "StringEquals" && /[*?]/.test(pat.value)) out.appendChild(el("p", "awf-note", "StringEquals compares character by character, so the * here is a literal star and matches nothing a real token carries."));
    }
    sel.addEventListener("change", render); pat.addEventListener("input", render); render();
    return { set: function (op, v) { sel.value = op; pat.value = v; render(); } };
  }

  function mountLifecycle(root) {
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "Lifecycle policy against 14 images in ironbark/data-app (constructed)"));
    rail(root, "A teaching evaluator for the documented rule fields (tagStatus, tagPrefixList, tagPatternList, imageCountMoreThan, sinceImagePushed, expire). On a real repository, run the lifecycle policy preview before applying anything.");
    var presets = el("div", "awf-presets"), ta = el("textarea", "awf-input awf-code");
    ta.rows = 12; ta.spellcheck = false; ta.setAttribute("aria-label", "Lifecycle policy JSON");
    [["keep10", "Keep the last 10"], ["tiered", "Three rules by tag"]].forEach(function (p) {
      var b = el("button", "awf-preset", p[1]); b.type = "button";
      b.addEventListener("click", function () { ta.value = JSON.stringify(D.lifecycle[p[0]], null, 2); render(); });
      presets.appendChild(b);
    });
    root.appendChild(presets); root.appendChild(ta);
    var out = el("div", "awf-tryout"); root.appendChild(out);
    ta.value = JSON.stringify(D.lifecycle[root.getAttribute("data-policy") || "keep10"], null, 2);
    function render() {
      out.innerHTML = "";
      var pol;
      try { pol = JSON.parse(ta.value); } catch (e) { out.appendChild(el("p", "awf-fired", "Not valid JSON yet: check the commas, quotes and braces.")); return; }
      var l = lifecycle(pol, D.images);
      if (l.errors.length) { out.appendChild(el("p", "awf-fired", "The policy would be rejected:")); var ul = el("ul", "awf-list"); l.errors.forEach(function (e) { ul.appendChild(el("li", null, e)); }); out.appendChild(ul); return; }
      out.appendChild(el("p", "awf-fired", l.expired + " of " + l.rows.length + " images expire, " + (l.rows.length - l.expired) + " are kept"));
      var t = el("table", "clean awf-table"), hr = el("tr");
      ["Pushed", "Tags", "Digest", "Outcome"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      t.appendChild(hr);
      l.rows.forEach(function (r) {
        var tr = el("tr");
        tr.appendChild(el("td", "awf-num", r.days + (r.days === 1 ? " day ago" : " days ago")));
        tr.appendChild(el("td", "awf-id", r.tags.length ? r.tags.join(", ") : "(untagged)"));
        tr.appendChild(el("td", "awf-id", r.digest));
        tr.appendChild(el("td", "awf-verdict " + (r.by ? "awf-bad" : "awf-good"), r.by ? "expires (rule " + r.by + ")" : "kept"));
        t.appendChild(tr);
      });
      out.appendChild(t);
    }
    ta.addEventListener("input", render); render();
    return { set: function (text) { ta.value = text; render(); } };
  }

  function mountAlarm(root) {
    var A = D.alarm, state = { m: 1, n: 1, treat: "missing" };
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "One hour of " + A.metric + ", four ways to alarm on it (constructed)"));
    rail(root, "A teaching model of M out of N evaluation over twelve " + A.periodMinutes + " minute periods, threshold: more than " + A.threshold + " failed runs. Real CloudWatch looks at a slightly longer range when datapoints are missing.");
    var presets = el("div", "awf-presets");
    A.presets.forEach(function (p) {
      var b = el("button", "awf-preset", p[0]); b.type = "button";
      b.addEventListener("click", function () { state.m = p[1]; state.n = p[2]; state.treat = p[3]; render(); });
      presets.appendChild(b);
    });
    root.appendChild(presets);
    var out = el("div", "awf-tryout"); root.appendChild(out);
    function render() {
      [].forEach.call(presets.children, function (b, i) { var p = A.presets[i]; b.classList.toggle("is-on", p[1] === state.m && p[2] === state.n && p[3] === state.treat); });
      var r = alarm(A.series, A.threshold, state.m, state.n, state.treat);
      out.innerHTML = "";
      out.appendChild(el("p", "awf-fired", r.notifications + (r.notifications === 1 ? " notification" : " notifications") + " sent in the hour (an action fires only when the state changes to ALARM)"));
      var t = el("table", "clean awf-table"), h1 = el("tr"), h2 = el("tr"), h3 = el("tr");
      h1.appendChild(el("th", null, "Minute")); h2.appendChild(el("th", null, "Failed runs")); h3.appendChild(el("th", null, "State"));
      A.series.forEach(function (v, i) {
        h1.appendChild(el("td", "awf-num", String(i * A.periodMinutes)));
        h2.appendChild(el("td", "awf-num" + (v !== null && v > A.threshold ? " awf-bad" : ""), v === null ? "none" : String(v)));
        var s = r.states[i];
        h3.appendChild(el("td", "awf-st awf-st-" + s, s === "INSUFFICIENT_DATA" ? "NO DATA" : s));
      });
      t.appendChild(h1); t.appendChild(h2); t.appendChild(h3);
      var wrap = el("div", "awf-tablewrap"); wrap.appendChild(t); out.appendChild(wrap);
      out.appendChild(el("p", "awf-note", "Setting: " + state.m + " breaching datapoint" + (state.m === 1 ? "" : "s") + " out of the last " + state.n + "; a missing datapoint is treated as " + state.treat + ". NO DATA is the INSUFFICIENT_DATA state."));
    }
    render();
    return { set: function (m, n, treat) { state.m = m; state.n = n; state.treat = treat; render(); return alarm(A.series, A.threshold, m, n, treat); } };
  }

  function mountPlace(root) {
    var PIECES = [["network", "Network"], ["identity", "Identity"], ["images", "Images"], ["signals", "Signals"]], picks = {};
    root.innerHTML = "";
    root.appendChild(el("h4", "awf-head", "Place ten platform parts on the foundation map (constructed)"));
    rail(root, "For each part of Ironbark's platform, choose the foundation piece that owns it.");
    var list = el("div", "awf-place"), score = el("p", "awf-fired");
    D.parts.forEach(function (p, i) {
      var row = el("div", "awf-prow");
      row.appendChild(el("span", "awf-pname", (i + 1) + " · " + p[0]));
      var btns = el("span", "awf-pbtns");
      PIECES.forEach(function (pc) {
        var b = el("button", "awf-preset", pc[1]); b.type = "button";
        b.addEventListener("click", function () { picks[i] = pc[0]; render(); });
        btns.appendChild(b);
      });
      row.appendChild(btns);
      row.appendChild(el("span", "awf-pres"));
      list.appendChild(row);
    });
    root.appendChild(list); root.appendChild(score);
    function render() {
      var right = 0, done = 0;
      [].forEach.call(list.children, function (row, i) {
        var want = D.parts[i][1], got = picks[i];
        [].forEach.call(row.children[1].children, function (b, k) { b.classList.toggle("is-on", PIECES[k][0] === got); });
        if (got) { done++; if (got === want) right++; }
        row.children[2].textContent = !got ? "" : got === want ? "yes, " + want : "not quite: this belongs to " + want;
        row.children[2].className = "awf-pres " + (!got ? "" : got === want ? "awf-good" : "awf-bad");
      });
      score.textContent = right + " of " + D.parts.length + " placed correctly" + (done < D.parts.length ? " (" + (D.parts.length - done) + " still to place)" : "");
    }
    render();
    return { pick: function (i, piece) { picks[i] = piece; render(); } };
  }

  var MODES = { full: mountFull, "try": mountTry, cidr: mountCidr, sub: mountSub, lifecycle: mountLifecycle, alarm: mountAlarm, place: mountPlace };
  window.AWF_BENCH = null;
  [].forEach.call(document.querySelectorAll(".awf-bench"), function (root) {
    var api = (MODES[root.getAttribute("data-mode")] || mountFull)(root);
    root.awf = api;
    if ((root.getAttribute("data-mode") || "full") === "full") window.AWF_BENCH = api;
  });
})();

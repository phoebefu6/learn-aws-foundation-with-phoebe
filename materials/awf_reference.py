"""Python reference for the reachability bench. Reads the same constructed config the browser reads
(assets/awf-sample.js) and re-implements every check independently of awf-live.js: security group
egress, longest-prefix route match, gateway / NAT / endpoint, endpoint policy, trust policy,
permissions boundary, permission policy, the cost lines, the crossover, the lifecycle evaluator,
the alarm model, the CIDR arithmetic and the sub-claim matcher. Prints the canon as JSON.
Usage: python3 materials/awf_reference.py > py.json ; then materials/compare-ladder.py py.json node.json"""
import ipaddress, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
raw = open(os.path.join(HERE, "..", "assets", "awf-sample.js")).read()
D = json.loads(raw[raw.index("window.AWF_DATA = ") + len("window.AWF_DATA = "):].rstrip().rstrip(";"))
M, PR = D["meta"], D["meta"]["price"]

def cidrs_of(dest): return M["prefixLists"].get(dest, [dest])
def in_cidr(ip, c): return ipaddress.ip_address(ip) in ipaddress.ip_network(c, strict=False)

def glob(pat, s):
    # dynamic programming, written differently from the browser's two-pointer matcher on purpose
    prev = [True] + [False] * len(s)
    for ch in pat:
        cur = [prev[0] and ch == "*"] + [False] * len(s)
        for j in range(1, len(s) + 1):
            if ch == "*": cur[j] = prev[j] or cur[j - 1]
            elif ch == "?" or ch == s[j - 1]: cur[j] = prev[j - 1]
        prev = cur
    return prev[len(s)]

def aslist(x): return x if isinstance(x, list) else [x]
def any_glob(pats, v): return any(glob(p, v) for p in aslist(pats))

def decide(policy, action, resource):
    hits = [st["Effect"] for st in policy["Statement"] if any_glob(st["Action"], action) and any_glob(st["Resource"], resource)]
    return "deny" if "Deny" in hits else ("allow" if hits else "none")

def sg_allows(rules, ip, port, field):
    return any((r["port"] == "all" or r["port"] == port) and any(in_cidr(ip, c) for c in cidrs_of(r[field])) for r in rules)

def lpm(cfg, rt, ip):
    best = None
    for r in cfg["routeTables"][rt]:
        for c in cidrs_of(r["dest"]):
            if in_cidr(ip, c):
                ln = ipaddress.ip_network(c).prefixlen
                if best is None or ln > best[1]: best = (r, ln)
    return best

def resolve(cfg, w, svc):
    for i, name in enumerate(sorted(cfg["endpoints"])):
        ep = cfg["endpoints"][name]
        if ep["type"] != "interface" or ep["service"] != svc: continue
        az = cfg["subnets"][w["subnet"]]["az"]
        pick = ep["subnets"][0]
        for sn in ep["subnets"]:
            if cfg["subnets"][sn]["az"] == az: pick = sn
        base = ipaddress.ip_network(cfg["subnets"][pick]["cidr"]).network_address
        return str(base + 100 + i), name
    return M["services"][svc]["ip"], None

def net_leg(cfg, w, leg):
    ip, epn = resolve(cfg, w, leg["service"])
    if not sg_allows(cfg["sgs"][w["sg"]]["egress"], ip, leg["port"], "dest"): return False, "security group egress", None
    m = lpm(cfg, cfg["subnets"][w["subnet"]]["rt"], ip)
    if m is None: return False, "route table", None
    t, policy = m[0]["target"], None
    if t == "local":
        if epn is None: return False, "route table", None
        ep = cfg["endpoints"][epn]
        if not sg_allows(cfg["sgs"][ep["sg"]]["ingress"], w["ip"], leg["port"], "src"): return False, "interface endpoint", None
        via, policy = "interface", ep["policy"]
    elif t == "igw":
        if not w["publicIp"]: return False, "internet gateway", None
        via = "igw"
    elif t in cfg["nats"]:
        nm = lpm(cfg, cfg["subnets"][cfg["nats"][t]["subnet"]]["rt"], ip)
        if nm is None or nm[0]["target"] != "igw": return False, "NAT gateway", None
        via = "nat"
    elif t in cfg["endpoints"] and cfg["endpoints"][t]["type"] == "gateway":
        via, policy = "gateway", cfg["endpoints"][t]["policy"]
    else:
        return False, "route table", None
    if policy and leg["action"]:
        wire = leg.get("wire", leg)
        if decide(policy, wire["action"], wire["resource"]) != "allow": return False, "endpoint policy", None
    return True, None, via

def conditions_hold(cond, token):
    for op, kv in (cond or {}).items():
        for k, want in kv.items():
            claim = token.get(k.split(":")[-1])
            if claim is None: return False
            if not (glob(want, claim) if op == "StringLike" else claim == want): return False
    return True

def credentials(cfg, req):
    w = cfg["workloads"].get(req["source"])
    if w: ident = w["identity"]
    elif req["source"] == "ci": ident = cfg["ci"] if cfg["ci"]["type"] == "user" else {"type": "oidc", "role": cfg["ci"]["role"]}
    else: ident = {"type": "oidc", "role": req["role"]}
    if ident["type"] == "user":
        u = cfg["users"][ident["user"]]
        return True, u["policy"], u.get("boundary")
    role = cfg["roles"].get(ident["role"])
    if ident["type"] == "role":
        ok = any(st["Effect"] == "Allow" and st["Principal"].get("Service") == ident["service"] and st["Action"] == "sts:AssumeRole" for st in role["trust"]["Statement"])
        return (True, role["policy"], role["boundary"]) if ok else (False, None, None)
    tk = req["token"]; prov = cfg["oidcProviders"].get(tk["iss"])
    if role is None or prov is None or tk["aud"] not in prov["aud"]: return False, None, None
    ok = any(st["Effect"] == "Allow" and st["Principal"].get("Federated") == prov["arn"] and st["Action"] == "sts:AssumeRoleWithWebIdentity"
             and conditions_hold(st.get("Condition"), tk) for st in role["trust"]["Statement"])
    return (True, role["policy"], role["boundary"]) if ok else (False, None, None)

def evaluate(cfg, req):
    w = cfg["workloads"].get(req["source"]); via = []; cred = None
    for leg in req["legs"]:
        if w:
            ok, hop, v = net_leg(cfg, w, leg)
            if not ok: return {"allowed": False, "hop": hop, "via": via}
            via.append(v)
        else:
            via.append("public")
        if not leg["action"]: continue
        if cred is None:
            cred = credentials(cfg, req)
            if not cred[0]: return {"allowed": False, "hop": "trust policy", "via": via}
        d = decide(cred[1], leg["action"], leg["resource"])
        b = decide(cred[2], leg["action"], leg["resource"]) if cred[2] else "allow"
        if d == "deny" or b == "deny": return {"allowed": False, "hop": "permission policy", "via": via}
        if b != "allow": return {"allowed": False, "hop": "permissions boundary", "via": via}
        if d != "allow": return {"allowed": False, "hop": "permission policy", "via": via}
    return {"allowed": True, "hop": "arrives", "via": via}

def run(rid):
    cfg = next(r["cfg"] for r in D["rungs"] if r["id"] == rid)
    s = dict(reach=0, reachTotal=0, held=0, heldTotal=0, edge=0, intruder="", requests={})
    nat_gb = ep_gb = 0
    for q in D["requests"]:
        r = evaluate(cfg, q); s["requests"][q["id"]] = r
        if q["expect"] == "allow":
            s["reachTotal"] += 1
            if r["allowed"]:
                s["reach"] += 1
                if "nat" in r["via"] or "igw" in r["via"]: s["edge"] += 1
        else:
            s["heldTotal"] += 1
            if not r["allowed"]: s["held"] += 1
            elif q["source"] == "outsider": s["intruder"] = q["token"]["sub"]
        if r["allowed"]:
            for leg, v in zip(q["legs"], r["via"]):
                if v == "nat": nat_gb += leg["gb"]
                if v == "interface": ep_gb += leg["gb"]
    s["exposed"] = []
    for k in sorted(cfg["workloads"]):
        w = cfg["workloads"][k]; m = lpm(cfg, cfg["subnets"][w["subnet"]]["rt"], "203.0.113.10")
        if w["publicIp"] and m and m[0]["target"] == "igw" and any(r["src"] == "0.0.0.0/0" for r in cfg["sgs"][w["sg"]]["ingress"]): s["exposed"].append(k)
    s["keys"] = sum(u["keys"] for u in cfg["users"].values())
    nats = len(cfg["nats"]); enis = sum(len(e["subnets"]) for e in cfg["endpoints"].values() if e["type"] == "interface")
    c = dict(nats=nats, enis=enis, natGb=nat_gb, epGb=ep_gb, natHours=nats * M["hours"] * PR["natHour"], natData=nat_gb * PR["natGb"],
             epHours=enis * M["hours"] * PR["epHour"], epData=ep_gb * PR["epGb"])
    c["total"] = c["natHours"] + c["natData"] + c["epHours"] + c["epData"]
    s["cost"] = c
    return s

def crossover(nat_count):
    num = run("allif")["cost"]["enis"] * M["hours"] * PR["epHour"] - nat_count * M["hours"] * PR["natHour"]
    den = PR["natGb"] - PR["epGb"]
    return -(-num // den)

def lifecycle(policy, images):
    rows = sorted(({"days": im["days"], "tags": im["tags"], "by": 0} for im in images), key=lambda r: r["days"])
    for r in sorted(policy["rules"], key=lambda r: r["rulePriority"]):
        s = r["selection"]
        def match(im):
            if s["tagStatus"] == "any": return True
            if s["tagStatus"] == "untagged": return not im["tags"]
            if "tagPrefixList" in s: return all(any(t.startswith(p) for t in im["tags"]) for p in s["tagPrefixList"])
            return all(any(glob(p, t) for t in im["tags"]) for p in s["tagPatternList"])
        sel = [im for im in rows if match(im)]
        out = sel[s["countNumber"]:] if s["countType"] == "imageCountMoreThan" else [im for im in sel if im["days"] > s["countNumber"]]
        for im in out:
            if not im["by"]: im["by"] = r["rulePriority"]
    exp = sum(1 for r in rows if r["by"])
    return {"expired": exp, "kept": len(rows) - exp, "by": [r["by"] for r in rows]}

def alarm(series, threshold, m, n, treat):
    state, states, notes = "INSUFFICIENT_DATA", [], 0
    for i, v in enumerate(series):
        win = series[max(0, i - n + 1): i + 1]
        miss = sum(1 for x in win if x is None); breach = sum(1 for x in win if x is not None and x > threshold)
        if treat == "ignore" and v is None: nxt = state
        elif treat == "missing" and miss == len(win): nxt = "INSUFFICIENT_DATA"
        else: nxt = "ALARM" if breach + (miss if treat == "breaching" else 0) >= m else "OK"
        if nxt == "ALARM" and state != "ALARM": notes += 1
        state = nxt; states.append(state)
    return {"states": states, "notifications": notes}

def cidr_info(text, cfg):
    n = ipaddress.ip_network(text, strict=False); vpc = ipaddress.ip_network(M["vpc"])
    size_ok = 16 <= n.prefixlen <= 28
    return {"total": n.num_addresses, "usable": n.num_addresses - 5 if size_ok else 0, "inVpc": n.subnet_of(vpc), "sizeOk": size_ok,
            "overlaps": [k for k in sorted(cfg["subnets"]) if n.overlaps(ipaddress.ip_network(cfg["subnets"][k]["cidr"]))], "last": str(n.broadcast_address)}

def canon():
    c = {"rungs": {}, "crossover": {"oneNat": crossover(1), "natPerAz": crossover(2)}, "lifecycle": {}, "alarm": {}, "cidr": {}, "sub": {}}
    for r in D["rungs"]:
        s = run(r["id"])
        c["rungs"][r["id"]] = {k: s[k] for k in ["reach", "reachTotal", "held", "heldTotal", "edge", "exposed", "keys", "intruder", "cost", "requests"]}
    for k in sorted(D["lifecycle"]): c["lifecycle"][k] = lifecycle(D["lifecycle"][k], D["images"])
    for p in D["alarm"]["presets"]: c["alarm"][p[0]] = alarm(D["alarm"]["series"], D["alarm"]["threshold"], p[1], p[2], p[3])
    cfg6 = next(r["cfg"] for r in D["rungs"] if r["id"] == "oidc")
    for t in ["10.0.12.0/24", "10.0.10.128/25", "10.0.20.0/28", "10.1.0.0/24", "10.0.12.0/29"]: c["cidr"][t] = cidr_info(t, cfg6)
    for op, pat in [["StringEquals", D["subOk"]], ["StringLike", "project_path:ironbark-freight/data-platform:ref_type:branch:ref:*"],
                    ["StringLike", "project_path:ironbark-freight/*"], ["StringLike", "project_path:*:ref_type:branch:ref:main"], ["StringLike", "*"]]:
        adm = lambda sub: glob(pat, sub) if op == "StringLike" else pat == sub
        c["sub"][op + " " + pat] = {"saved": len(pat.replace("*", "").replace("?", "")) > 0, "own": adm(D["subOk"]), "outsider": adm(D["subOut"])}
    return c

if __name__ == "__main__":
    json.dump(canon(), sys.stdout, indent=1)

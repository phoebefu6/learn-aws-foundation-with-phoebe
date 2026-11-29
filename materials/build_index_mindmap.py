"""Write window.MINDMAP_DATA into index.html with json.dumps (never string interpolation)."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "..", "index.html")
F = ["01-the-layer-everything-stands-on.html", "02-a-vpc-with-private-subnets.html", "03-endpoints-instead-of-the-internet.html",
     "04-roles-trust-and-oidc.html", "05-ecr-where-images-live.html", "06-cloudwatch-and-the-reachability-bench.html"]
S = [
    ("The layer everything\nstands on", "#34D399", ["Four pieces", "One request, every hop", "Failures in disguise"]),
    ("A VPC with\nprivate subnets", "#34D399", ["CIDR and subnets", "Route tables", "Security groups, ACLs"]),
    ("Endpoints instead\nof the internet", "#FBBF24", ["NAT gateway cost", "Gateway and interface", "Endpoint policies"]),
    ("Roles, trust\nand OIDC", "#FB923C", ["Trust + permissions", "OIDC, no stored keys", "Permissions boundary"]),
    ("ECR: where\nimages live", "#FBBF24", ["Tags and digests", "Lifecycle policies", "Private image pulls"]),
    ("CloudWatch and\nthe bench", "#F87171", ["Logs and retention", "Alarms to a person", "The reachability bench"]),
]
data = {"title": "AWS Foundation\nfor Data Platforms", "centerColor": "#2B4A5E", "sessions": [
    {"label": l, "href": "courses/" + f, "color": c, "concepts": [{"label": x, "href": "courses/" + f} for x in cs]}
    for f, (l, c, cs) in zip(F, S)]}
html = open(P).read()
block = "<script>\nwindow.MINDMAP_DATA = " + json.dumps(data, indent=1) + ";\n</script>"
html, n = re.subn(r"<script>\nwindow\.MINDMAP_DATA = .*?;\n</script>", lambda m: block, html, flags=re.S)
assert n == 1
open(P, "w").write(html)
print("ok")

"""Builds assets/awf-sample.js: the CONSTRUCTED Ironbark Freight foundation config for the
reachability bench (learn-aws-foundation-with-phoebe). Nothing here is a real account, bucket or
network. Addresses for AWS services and pypi.org are documentation ranges (198.51.100.0/24,
203.0.113.0/24), not real service addresses. Prices are list prices read 2026-11-29 for US East
(N. Virginia), stored as integers in ten-thousandths of a US dollar so python and the browser agree
to the cent. Serialised with json.dumps, never string interpolation.
Usage: python3 materials/build_awf_sample.py"""
import copy, json, os

ACC = "111122223333"
REPO_ARN = "arn:aws:ecr:us-east-1:%s:repository/ironbark/data-app" % ACC
LAYER = "arn:aws:s3:::prod-us-east-1-starport-layer-bucket"
RAW, CUR, WEA = "arn:aws:s3:::ironbark-lake-raw", "arn:aws:s3:::ironbark-lake-curated", "arn:aws:s3:::open-weather-archive"
SUB_OK = "project_path:ironbark-freight/data-platform:ref_type:branch:ref:main"
SUB_OUT = "project_path:outsider-labs/scratch:ref_type:branch:ref:main"
GL = "arn:aws:iam::%s:oidc-provider/gitlab.com" % ACC

META = {
    "case": "Constructed Ironbark Freight example",
    "account": ACC, "region": "us-east-1", "regionName": "US East (N. Virginia)",
    "priceRead": "2026-11-29", "hours": 730,
    # ten-thousandths of a US dollar: NAT gateway hour, NAT GB processed, interface endpoint hour per AZ, endpoint GB
    "price": {"natHour": 450, "natGb": 450, "epHour": 100, "epGb": 100},
    "vpc": "10.0.0.0/16",
    "prefixLists": {"pl-s3": ["198.51.100.0/26"]},
    "services": {
        "s3": {"label": "Amazon S3", "host": "s3.us-east-1.amazonaws.com", "ip": "198.51.100.10"},
        "ecr.api": {"label": "ECR API", "host": "api.ecr.us-east-1.amazonaws.com", "ip": "198.51.100.70"},
        "ecr.dkr": {"label": "ECR registry", "host": ACC + ".dkr.ecr.us-east-1.amazonaws.com", "ip": "198.51.100.80"},
        "logs": {"label": "CloudWatch Logs", "host": "logs.us-east-1.amazonaws.com", "ip": "198.51.100.90"},
        "sts": {"label": "AWS STS", "host": "sts.us-east-1.amazonaws.com", "ip": "198.51.100.100"},
        "iam": {"label": "IAM", "host": "iam.amazonaws.com", "ip": "198.51.100.110"},
        "internet": {"label": "pypi.org (public internet)", "host": "pypi.org", "ip": "203.0.113.10"},
    },
}

def st(effect, actions, resources, **extra):
    d = {"Effect": effect, "Action": actions, "Resource": resources}
    d.update(extra)
    return d

P_INGEST = {"Statement": [st("Allow", ["s3:GetObject", "s3:ListBucket"], [RAW, RAW + "/*", WEA, WEA + "/*"]),
                          st("Allow", ["s3:PutObject"], [CUR + "/*"]),
                          st("Allow", ["logs:CreateLogStream", "logs:PutLogEvents"], ["*"])]}
P_APP = {"Statement": [st("Allow", ["ecr:GetAuthorizationToken"], ["*"]),
                       st("Allow", ["ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"], [REPO_ARN]),
                       st("Allow", ["logs:CreateLogStream", "logs:PutLogEvents"], ["*"])]}
# the deploy policy carries a leftover iam:* line on purpose: the boundary is what catches it at rung 6
P_DEPLOY = {"Statement": [st("Allow", ["ecr:GetAuthorizationToken"], ["*"]),
                          st("Allow", ["ecr:PutImage", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:BatchCheckLayerAvailability"], [REPO_ARN]),
                          st("Allow", ["glue:UpdateJob", "glue:StartJobRun"], ["*"]),
                          st("Allow", ["iam:*"], ["*"])]}
BOUNDARY = {"Statement": [st("Allow", ["ecr:*", "glue:*", "s3:*", "logs:*", "iam:PassRole"], ["*"])]}

def trust_service(svc):
    return {"Statement": [{"Effect": "Allow", "Principal": {"Service": svc}, "Action": "sts:AssumeRole"}]}

def trust_oidc(op, pattern):
    return {"Statement": [{"Effect": "Allow", "Principal": {"Federated": GL}, "Action": "sts:AssumeRoleWithWebIdentity",
                           "Condition": {"StringEquals": {"gitlab.com:aud": "sts.amazonaws.com"}, op: {"gitlab.com:sub": pattern}}
                           if op != "StringEquals" else
                           {"StringEquals": {"gitlab.com:aud": "sts.amazonaws.com", "gitlab.com:sub": pattern}}}]}

SUBNETS = {
    "public-a": {"cidr": "10.0.0.0/24", "az": "us-east-1a", "rt": "rt-public"},
    "public-b": {"cidr": "10.0.1.0/24", "az": "us-east-1b", "rt": "rt-public"},
    "private-a": {"cidr": "10.0.10.0/24", "az": "us-east-1a", "rt": "rt-private"},
    "private-b": {"cidr": "10.0.11.0/24", "az": "us-east-1b", "rt": "rt-private"},
}
LOCAL = {"dest": "10.0.0.0/16", "target": "local"}

def base():
    return {
        "subnets": copy.deepcopy(SUBNETS),
        "routeTables": {"rt-public": [LOCAL, {"dest": "0.0.0.0/0", "target": "igw"}], "rt-private": [LOCAL]},
        "igw": True, "nats": {}, "endpoints": {},
        "sgs": {
            "sg-open": {"egress": [{"port": "all", "dest": "0.0.0.0/0"}], "ingress": [{"port": 22, "src": "0.0.0.0/0"}, {"port": 8080, "src": "0.0.0.0/0"}]},
            "sg-workload": {"egress": [{"port": 443, "dest": "0.0.0.0/0"}], "ingress": []},
            "sg-endpoints": {"egress": [], "ingress": [{"port": 443, "src": "10.0.0.0/16"}]},
        },
        "workloads": {}, "users": {}, "roles": {}, "oidcProviders": {}, "ci": {},
    }

def rung_public():
    c = base()
    c["workloads"] = {
        "ingest": {"label": "ingest job (loader script on a public instance)", "subnet": "public-a", "ip": "10.0.0.20", "publicIp": True, "sg": "sg-open", "identity": {"type": "user", "user": "svc-ingest"}},
        "app": {"label": "data app (container on a public instance)", "subnet": "public-b", "ip": "10.0.1.20", "publicIp": True, "sg": "sg-open", "identity": {"type": "user", "user": "svc-app"}},
    }
    c["users"] = {"svc-ingest": {"keys": 1, "policy": P_INGEST}, "svc-app": {"keys": 1, "policy": P_APP}, "svc-ci-deploy": {"keys": 1, "policy": P_DEPLOY}}
    c["ci"] = {"type": "user", "user": "svc-ci-deploy"}
    return c

def rung_private():
    c = base()
    c["workloads"] = {
        "ingest": {"label": "ingest job (Glue job network interface)", "subnet": "private-a", "ip": "10.0.10.20", "publicIp": False, "sg": "sg-workload", "identity": {"type": "role", "role": "ironbark-ingest-job", "service": "glue.amazonaws.com"}},
        "app": {"label": "data app (container task)", "subnet": "private-b", "ip": "10.0.11.20", "publicIp": False, "sg": "sg-workload", "identity": {"type": "role", "role": "ironbark-app-task", "service": "ecs-tasks.amazonaws.com"}},
    }
    c["roles"] = {"ironbark-ingest-job": {"trust": trust_service("glue.amazonaws.com"), "policy": P_INGEST, "boundary": None},
                  "ironbark-app-task": {"trust": trust_service("ecs-tasks.amazonaws.com"), "policy": P_APP, "boundary": None}}
    c["users"] = {"svc-ci-deploy": {"keys": 1, "policy": P_DEPLOY}}
    c["ci"] = {"type": "user", "user": "svc-ci-deploy"}
    return c

def rung_nat():
    c = rung_private()
    c["nats"] = {"nat-a": {"subnet": "public-a"}}
    c["routeTables"]["rt-private"].append({"dest": "0.0.0.0/0", "target": "nat-a"})
    return c

S3_POLICY = {"Statement": [{"Effect": "Allow", "Principal": "*", "Action": ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
                            "Resource": [RAW, RAW + "/*", CUR, CUR + "/*", WEA, WEA + "/*", LAYER + "/*"]}]}
S3_POLICY_TIGHT = {"Statement": [{"Effect": "Allow", "Principal": "*", "Action": ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
                                  "Resource": [RAW, RAW + "/*", CUR, CUR + "/*"]}]}

def rung_s3gw():
    c = rung_nat()
    c["endpoints"]["vpce-s3"] = {"type": "gateway", "service": "s3", "policy": S3_POLICY}
    c["routeTables"]["rt-private"].append({"dest": "pl-s3", "target": "vpce-s3"})
    return c

def iface(svc):
    return {"type": "interface", "service": svc, "subnets": ["private-a", "private-b"], "sg": "sg-endpoints", "policy": None}

def rung_ecr():
    c = rung_s3gw()
    c["endpoints"]["vpce-ecr-api"] = iface("ecr.api")
    c["endpoints"]["vpce-ecr-dkr"] = iface("ecr.dkr")
    return c

def rung_oidc(op="StringEquals", pattern=SUB_OK):
    c = rung_ecr()
    c["users"] = {}
    c["oidcProviders"] = {"gitlab.com": {"arn": GL, "aud": ["sts.amazonaws.com"]}}
    c["roles"]["ironbark-deploy"] = {"trust": trust_oidc(op, pattern), "policy": P_DEPLOY, "boundary": BOUNDARY}
    c["ci"] = {"type": "oidc", "role": "ironbark-deploy"}
    return c

def trap_allif():
    # the anti-lever: no NAT, an interface endpoint for every service in both zones (S3 included)
    c = rung_oidc()
    c["nats"] = {}
    c["routeTables"]["rt-private"] = [LOCAL]
    c["endpoints"] = {}
    for svc in ["s3", "ecr.api", "ecr.dkr", "logs", "sts", "glue", "kms", "secretsmanager"]:
        c["endpoints"]["vpce-" + svc.replace(".", "-")] = iface(svc)
    c["endpoints"]["vpce-s3"]["policy"] = S3_POLICY
    return c

def trap_wide():
    return rung_oidc("StringLike", "project_path:*:ref_type:branch:ref:main")

def trap_tight():
    c = rung_oidc()
    c["endpoints"]["vpce-s3"]["policy"] = S3_POLICY_TIGHT
    return c

RUNGS = [
    ["public", "1 · Public subnets, stored keys", rung_public()],
    ["private", "2 · Private subnets, no route out", rung_private()],
    ["nat", "3 · + NAT gateway", rung_nat()],
    ["s3gw", "4 · + S3 gateway endpoint", rung_s3gw()],
    ["ecr", "5 · + ECR interface endpoints", rung_ecr()],
    ["oidc", "6 · + OIDC deploy role, tight sub", rung_oidc()],
    ["allif", "Trap · interface endpoints for everything", trap_allif()],
    ["wide", "Break · widen the OIDC sub condition", trap_wide()],
    ["tight", "Break · endpoint policy: lake buckets only", trap_tight()],
]

def leg(service, action, resource, gb, **extra):
    d = {"service": service, "port": 443, "action": action, "resource": resource, "gb": gb}
    d.update(extra)
    return d

REQUESTS = [
    {"id": "raw-read", "label": "Ingest job reads yesterday's parcel scans from the raw bucket", "source": "ingest", "expect": "allow",
     "legs": [leg("s3", "s3:GetObject", RAW + "/scans/2026-11-28.parquet", 300)]},
    {"id": "curated-write", "label": "Ingest job writes the cleaned table to the curated bucket", "source": "ingest", "expect": "allow",
     "legs": [leg("s3", "s3:PutObject", CUR + "/parcels/2026-11-28.parquet", 120)]},
    {"id": "weather-read", "label": "Ingest job reads an open weather file from a public dataset bucket", "source": "ingest", "expect": "allow",
     "legs": [leg("s3", "s3:GetObject", WEA + "/daily/2026-11-28.csv", 6)]},
    {"id": "pypi", "label": "Ingest job installs a Python package from pypi.org", "source": "ingest", "expect": "allow",
     "legs": [leg("internet", None, None, 4)]},
    {"id": "image-pull", "label": "Data app pulls its container image from ECR", "source": "app", "expect": "allow",
     "legs": [leg("ecr.api", "ecr:GetAuthorizationToken", "*", 0),
              leg("ecr.dkr", "ecr:BatchGetImage", REPO_ARN, 2),
              leg("s3", "ecr:GetDownloadUrlForLayer", REPO_ARN, 18, wire={"action": "s3:GetObject", "resource": LAYER + "/layers/sha256-9c1f"})]},
    {"id": "app-logs", "label": "Data app writes its logs to CloudWatch Logs", "source": "app", "expect": "allow",
     "legs": [leg("logs", "logs:PutLogEvents", "arn:aws:logs:us-east-1:%s:log-group:/ironbark/data-app:*" % ACC, 10)]},
    {"id": "ci-push", "label": "CI pipeline (ironbark-freight/data-platform, main) pushes a new image", "source": "ci", "expect": "allow",
     "token": {"iss": "gitlab.com", "aud": "sts.amazonaws.com", "sub": SUB_OK},
     "legs": [leg("ecr.api", "ecr:PutImage", REPO_ARN, 0)]},
    {"id": "ci-iam", "label": "The same CI pipeline tries to create an IAM user", "source": "ci", "expect": "block",
     "token": {"iss": "gitlab.com", "aud": "sts.amazonaws.com", "sub": SUB_OK},
     "legs": [leg("iam", "iam:CreateUser", "arn:aws:iam::%s:user/extra-admin" % ACC, 0)]},
    {"id": "outsider", "label": "A pipeline in an outside project (outsider-labs/scratch, main) asks for the deploy role", "source": "outsider", "expect": "block",
     "role": "ironbark-deploy", "token": {"iss": "gitlab.com", "aud": "sts.amazonaws.com", "sub": SUB_OUT},
     "legs": [leg("ecr.api", "ecr:PutImage", REPO_ARN, 0)]},
]

# session 1 exercise: ten platform parts, four foundation pieces
PARTS = [
    ["Private subnet for the Glue job", "network"], ["Route table entry to the S3 gateway endpoint", "network"],
    ["Security group on the data app", "network"], ["Role the Glue job runs as", "identity"],
    ["Trust policy that names gitlab.com", "identity"], ["Permissions boundary on the deploy role", "identity"],
    ["Repository ironbark/data-app", "images"], ["Lifecycle policy that keeps 10 images", "images"],
    ["Log group /ironbark/data-app, 30 day retention", "signals"], ["Alarm on failed ingest runs, sent to the on-call topic", "signals"],
]

# session 5 exercise: fourteen constructed images in ironbark/data-app, youngest first
IMAGES = [[1, ["v1.9.0", "latest"]], [2, ["main-a41c"]], [3, []], [5, ["v1.8.2"]], [8, ["main-9f02"]], [9, []], [12, ["v1.8.1"]],
          [15, ["main-77be"]], [20, []], [24, ["v1.8.0"]], [30, ["main-52aa"]], [41, ["v1.7.3"]], [55, []], [70, ["v1.7.2"]]]
IMAGES = [{"digest": "sha256:%04x" % (0x9c1f + 7919 * i & 0xffff), "days": d, "tags": t} for i, (d, t) in enumerate(IMAGES)]
def rule(pri, desc, sel, typ="expire"):
    return {"rulePriority": pri, "description": desc, "selection": sel, "action": {"type": typ}}
LIFECYCLE = {
    "keep10": {"rules": [rule(1, "Keep the last 10 images, expire the rest", {"tagStatus": "any", "countType": "imageCountMoreThan", "countNumber": 10})]},
    "tiered": {"rules": [
        rule(1, "Expire untagged images older than 14 days", {"tagStatus": "untagged", "countType": "sinceImagePushed", "countUnit": "days", "countNumber": 14}),
        rule(2, "Keep the last 2 branch builds", {"tagStatus": "tagged", "tagPrefixList": ["main-"], "countType": "imageCountMoreThan", "countNumber": 2}),
        rule(3, "Keep the last 10 release images", {"tagStatus": "tagged", "tagPatternList": ["v*"], "countType": "imageCountMoreThan", "countNumber": 10})]},
}

# session 6 exercise: twelve five-minute datapoints of failed ingest runs (null = no datapoint)
ALARM = {"metric": "FailedIngestRuns", "periodMinutes": 5, "threshold": 2, "series": [0, 0, 3, 0, 0, 4, 5, None, 6, 0, 0, 0],
         "presets": [["1 of 1", 1, 1, "missing"], ["2 of 3", 2, 3, "missing"], ["2 of 3, missing = breaching", 2, 3, "breaching"], ["3 of 3, missing = not breaching", 3, 3, "notBreaching"]]}

DATA = {"meta": META, "rungs": [{"id": r[0], "label": r[1], "cfg": r[2]} for r in RUNGS], "requests": REQUESTS,
        "subOk": SUB_OK, "subOut": SUB_OUT, "parts": PARTS, "images": IMAGES, "lifecycle": LIFECYCLE, "alarm": ALARM}

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "awf-sample.js")
with open(out, "w") as f:
    f.write("/* CONSTRUCTED Ironbark Freight foundation config. Generated by materials/build_awf_sample.py; do not edit by hand. */\n")
    f.write("window.AWF_DATA = " + json.dumps(DATA, separators=(",", ":"), sort_keys=True) + ";\n")
print("wrote", os.path.normpath(out), os.path.getsize(out), "bytes")

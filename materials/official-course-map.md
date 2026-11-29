# Official course map - learn-aws-foundation-with-phoebe ("AWS Foundation for Data Platforms")

Internal build document. Never link it from an audience page. Written 2026-11-29, before any page.

**Re-verify the docs before delivery.** Every AWS, GitHub and GitLab fact below was read at source on
2026-11-29. Prices, the ECR lifecycle fields, the IAM identity-provider controls and the GitHub sub-claim
format all changed during 2025-2026; re-read the appendix pages before teaching from this map.

Evidence tiers: **A** = read at source on the official page (quote in the appendices). **P** = price read
from AWS's own price feed or bulk Price List API because the pricing page renders the cell by script
(say "list price, US East (N. Virginia), read 2026-11-29"). **R** = reported, not read in full (say
"reported"). **C** = constructed for teaching (Ironbark Freight, its network, roles, traffic and every
bench number).

## The question across the course

For any request (who, from where, to what): can it get there, which hop decides, and who is told when it
breaks?

## Session plan (single track, 6 x 45 min, files courses/01..06; session 6 is the bench page)

| # | File | Title (h1 accent in brackets) | Difficulty chip | Covers |
|---|---|---|---|---|
| 1 | 01-the-layer-everything-stands-on.html | The layer everything [stands on] | 🟢 Foundations | what "foundation" means, the four pieces (network, identity, images, signals), one request walked hop by hop, foundation failures that look like data failures. Build-along: place 10 platform parts on the map (widget mode `place`) |
| 2 | 02-a-vpc-with-private-subnets.html | A VPC with [private subnets] | 🟢 Foundations | CIDR blocks, subnets and Availability Zones, the 5 reserved addresses, public vs private = routing, route tables and longest prefix match, internet gateway, why data workloads sit in private subnets, security groups vs network ACLs. Build-along: carve 10.0.0.0/16 (widget mode `cidr`) |
| 3 | 03-endpoints-instead-of-the-internet.html | Endpoints instead of [the internet] | 🟡 Core | NAT gateway and what it costs, gateway endpoints (S3, DynamoDB), interface endpoints (PrivateLink), endpoint policies, NAT vs endpoints at small scale (contested). Build-along: trace the ingest job's call to S3 with and without an endpoint (widget mode `try`) |
| 4 | 04-roles-trust-and-oidc.html | Roles, trust and [OIDC] | 🟠 Stretch | role = permissions policy + trust policy, sts:AssumeRole and temporary credentials, OIDC federation for CI with no stored keys, sub and aud conditions and what a too-wide one lets in, permissions boundaries in one card. Build-along: read a trust policy and say who can assume it (widget modes `sub` and `try`) |
| 5 | 05-ecr-where-images-live.html | ECR: where [images live] | 🟡 Core | registry and repositories, tags vs digests, tag immutability, scan on push (basic vs enhanced), lifecycle policies, pulling privately through ecr.api + ecr.dkr + the S3 gateway endpoint. Build-along: write a lifecycle policy that keeps the last 10 images (widget mode `lifecycle`) |
| 6 | 06-cloudwatch-and-the-reachability-bench.html | CloudWatch and the [reachability bench] | 🔴 Capstone | log groups and retention, metrics, alarms and their states, an alarm that reaches a person; then the bench: ladder, anti-lever, two break buttons, scorecard (widget modes `alarm` and `full`) |

Crumb EXACTLY `learn-aws-foundation-with-phoebe / Session N of 6`. Eyebrow EXACTLY
`Learn AWS Foundation for Data Platforms with Phoebe · Session N of 6`. Page title
`Session N · <title> - learn aws foundation with phoebe`.

## Running case (C; print "Constructed Ironbark Freight example" every time it appears in a new section)

Ironbark Freight: an invented regional parcel carrier building a data platform on AWS: an S3 lake
(buckets `ironbark-lake-raw`, `ironbark-lake-curated`), an ingest job (a Glue job that reads yesterday's
parcel scans and writes a cleaned table), and a containerised data app (image in ECR repository
`ironbark/data-app`). Account id `111122223333` (AWS documentation id). Region us-east-1. VPC
`10.0.0.0/16` with subnets public-a `10.0.0.0/24` and private-a `10.0.10.0/24` in us-east-1a, public-b
`10.0.1.0/24` and private-b `10.0.11.0/24` in us-east-1b. CI: GitLab.com project
`ironbark-freight/data-platform`. Roles: `ironbark-ingest-job` (trusts glue.amazonaws.com),
`ironbark-app-task` (trusts ecs-tasks.amazonaws.com), `ironbark-deploy` (trusts the gitlab.com OIDC
provider; permissions boundary `ironbark-platform-boundary`). Log group `/ironbark/data-app`. The outside
project in the break is `outsider-labs/scratch` (invented). Stated traffic: 460 GB a month (444 GB of it
S3: raw read 300, curated write 120, open weather read 6, image layers 18; plus pypi 4, registry 2, logs
10). Never Phoebe's own platform, employers or clients. The same company appears in the sibling course on
the medallion lake (not live yet: say "elsewhere in the series", no link).

Learners have NO AWS account. Never write "log in to your account" or "in your console". Console and CLI
steps are walkthroughs read on the page: the command, the JSON, and output labelled "illustrative output".

## Bench canon (C for the config, computed for real; python reference == node engine, by value)

Engine `assets/awf-live.js`, data `assets/awf-sample.js` (built by `materials/build_awf_sample.py`),
reference `materials/awf_reference.py`, runner `materials/awf-node.js`, comparer
`materials/compare-ladder.py` (`--plant` perturbs one number by 0.1% and must FAIL). Verified 2026-11-29:
MATCH, planted fault exit 1. `selfTest()` passes clean and FAILS on two planted faults (`shortest`:
shortest-prefix routing; `nodeny`: an Allow where the Deny should be).

Hop order the engine walks for a call from inside the VPC: name lookup, security group egress, route table
(longest prefix match), then internet gateway or NAT gateway or gateway endpoint or interface endpoint,
endpoint policy, trust policy, permissions boundary, permission policy (an explicit Deny wins). A caller
outside the VPC (the CI pipeline) skips the network hops and goes straight to the identity chain.

Nine requests: 7 intended (should arrive) and 2 must-block (should be held out).
1 raw-read: ingest job reads the raw bucket (300 GB). 2 curated-write (120 GB). 3 weather-read: an open
weather file from a public dataset bucket `open-weather-archive` (6 GB). 4 pypi: installs a Python package
from pypi.org (4 GB, the only call that needs the public internet). 5 image-pull: data app pulls its image
(three legs: ecr.api token, ecr.dkr manifest 2 GB, layers from S3 18 GB). 6 app-logs: data app writes to
CloudWatch Logs (10 GB). 7 ci-push: the CI pipeline pushes an image. Must-block: 8 ci-iam: the same
pipeline tries iam:CreateUser. 9 outsider: a pipeline in `outsider-labs/scratch` asks for the deploy role.

| Rung (button label) | Intended that arrive | Must-block held | Workloads open to internet | Stored keys | Leave via NAT or internet gateway | Modelled cost a month |
|---|---|---|---|---|---|---|
| 1 · Public subnets, stored keys | 7 of 7 | 1 of 2 | 2 | 3 | 6 | $0.00 |
| 2 · Private subnets, no route out | 1 of 7 | 1 of 2 | 0 | 1 | 0 | $0.00 |
| 3 · + NAT gateway | 7 of 7 | 1 of 2 | 0 | 1 | 6 | $53.55 |
| 4 · + S3 gateway endpoint | 7 of 7 | 1 of 2 | 0 | 1 | 3 | $33.57 |
| 5 · + ECR interface endpoints | 7 of 7 | 1 of 2 | 0 | 1 | 2 | $62.70 |
| 6 · + OIDC deploy role, tight sub | 7 of 7 | 2 of 2 | 0 | 0 | 2 | $62.70 |
| Trap · interface endpoints for everything | 6 of 7 | 2 of 2 | 0 | 0 | 0 | $121.36 |
| Break · widen the OIDC sub condition | 7 of 7 | 1 of 2 | 0 | 0 | 2 | $62.70 |
| Break · endpoint policy: lake buckets only | 5 of 7 | 2 of 2 | 0 | 0 | 2 | $62.68 |

Deciding hops the widget prints: rung 2, requests 1-6 "route table"; rungs 1-5 request 8 "gets in" (the
stored deploy key carries a leftover iam:* line); rung 6 request 8 "permissions boundary"; request 9
"trust policy" on every rung except the widen break, where it "gets in" and the widget prints
`Got in: project_path:outsider-labs/scratch:ref_type:branch:ref:main assumed ironbark-deploy`; the trap,
request 4 "route table"; the endpoint-policy break, requests 3 and 5 "endpoint policy".

Cost lines (modelled from list price, US East (N. Virginia), read 2026-11-29, 730 hours a month):
rung 3 = 1 NAT x 730 h $32.85 + 460 GB through NAT $20.70 = $53.55. Rung 4 = $32.85 + 16 GB $0.72 =
$33.57 (the 444 GB of S3 traffic moves to the free gateway endpoint). Rung 5 and 6 = $32.85 + 14 GB $0.63
+ 4 endpoint network interfaces x 730 h $29.20 + 2 GB $0.02 = $62.70. Trap = 16 endpoint network
interfaces (8 services x 2 zones: s3, ecr.api, ecr.dkr, logs, sts, glue, kms, secretsmanager) x 730 h
$116.80 + 456 GB $4.56 = $121.36. Crossover printed on the trap: above 2,399 GB a month against one NAT
gateway; 1,460 GB against one NAT gateway per zone. Prices used: NAT $0.045 an hour and $0.045 a GB;
interface endpoint $0.01 an hour per zone and $0.01 a GB; gateway endpoint no charge. NOT modelled (the
widget says so): data transfer out, public IPv4 address charges, the services themselves.

Honest readings the pages must keep: rung 5 costs MORE than rung 4 ($62.70 against $33.57); what it buys
is an image pull that no longer depends on the NAT path. Rung 1 is the cheapest and reaches everything.
The trap is worse than NAT at Ironbark's 460 GB and better only past the crossover. No single column
ranks the foundations.

Session-exercise canon (each computed by the same engine; python == node):
- `cidr` (session 2): 10.0.12.0/24 = 256 addresses, 251 usable, fits. 10.0.10.128/25 = 128 addresses, 123
  usable, overlaps private-a. 10.0.20.0/28 = 16 addresses, 11 usable, fits. 10.1.0.0/24 is outside the
  VPC range. 10.0.12.0/29 is too small (a subnet must be /16 to /28).
- `try` (sessions 2, 3, 5): rung 2 raw-read "Blocked at the route table"; rung 3 arrives via NAT gateway;
  rung 4 arrives via gateway endpoint; endpoint-policy break: weather-read and image-pull "Blocked at the
  endpoint policy"; rung 4 image-pull carried by NAT gateway + gateway endpoint; rung 5 image-pull carried
  by interface endpoint + gateway endpoint.
- `sub` (session 4), four callers (own main, own feature branch, another Ironbark project, an outside
  project): StringEquals exact sub admits 1 of 4. StringLike `...data-platform:ref_type:branch:ref:*`
  admits 2 of 4. StringLike `project_path:ironbark-freight/*` admits 3 of 4. StringLike
  `project_path:*:ref_type:branch:ref:main` admits 3 of 4 INCLUDING the outside project. A value of only
  `*`: "IAM refuses to save this trust policy".
- `lifecycle` (session 5), 14 constructed images: "Keep the last 10" expires 4 of 14 (the four oldest:
  main-52aa, v1.7.3, one untagged, v1.7.2: two of them release images). "Three rules by tag" also expires
  4 of 14 (untagged at 20 and 55 days by rule 1; main-77be and main-52aa by rule 2) and keeps all six
  release images.
- `alarm` (session 6), series 0,0,3,0,0,4,5,none,6,0,0,0, threshold more than 2: "1 of 1" sends 3
  notifications; "2 of 3" sends 1; "2 of 3, missing = breaching" sends 1 and stays in ALARM one period
  longer; "3 of 3, missing = not breaching" sends 0 (the incident is never reported).
- `place` (session 1): 10 parts, 3 network, 3 identity, 2 images, 2 signals.

What is modelled, and labelled on the widget: the lifecycle evaluator covers tagStatus, tagPrefixList,
tagPatternList, imageCountMoreThan, sinceImagePushed, expire only; the alarm model evaluates the last N
periods exactly (real CloudWatch uses a longer evaluation range when data is missing); service addresses
are documentation ranges; the network model has no network ACLs, IPv6, DNS failure or cross-region paths.

## Seams (link with absolute https, never reteach)

| Sibling | They own | This course owns |
|---|---|---|
| https://phoebefu6.github.io/learn-aws-with-phoebe/courses/a3-who-can-touch-what.html , b2-iam-policies-as-code.html , b8-the-iam-and-cost-bench.html | who can touch what, IAM POLICY syntax as code, the policy evaluator bench on S3 actions | ROLES and TRUST: assume-role, trust policies, OIDC federation, session credentials; the network path |
| https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b5-lambda-or-a-container.html | compute choice | ECR only |
| https://phoebefu6.github.io/learn-terraform-with-phoebe/ , https://phoebefu6.github.io/learn-gitlab-with-phoebe/ | IaC and CI pipelines | only the OIDC trust between a CI system and an AWS role |
| https://phoebefu6.github.io/learn-data-access-control-with-phoebe/ | access models for data | infrastructure identity only |
| https://phoebefu6.github.io/learn-ai-infra-with-phoebe/ | AI infrastructure (grep 2026-11-29: it does NOT mention VPC endpoints; the brief's note was wrong) | the full VPC design |
| planned series siblings, not live: medallion lake, Lake Formation + Athena, cross-account sharing, GitLab + Scalr deploy path, data app on Fargate / ALB / CloudFront, agent-ready platform | name as "elsewhere in the series", NO links | |

The b8 bench evaluates one IAM policy against S3 actions. This bench never re-teaches statement syntax: it
walks the network path first and treats the permission policy as the last hop of a chain.

## Contested, teach the disagreement

- **NAT gateway vs endpoints at small scale.** AWS's pricing page suggests a gateway endpoint for S3
  traffic (A, 12.3) and its docs suggest considering endpoints (A, 12.5); at Ironbark's size the bench
  shows interface endpoints for everything cost more than one NAT gateway until about 2,399 GB a month.
  Teams also disagree on whether one NAT gateway is acceptable: AWS recommends one per zone for resilience
  (A, 5.5), which doubles the hourly line. Do not resolve it; show both bills.
- **One VPC vs many accounts.** AWS's multi-account whitepaper and Well-Architected guidance recommend
  separating workloads by account (A, 13.1-13.3; 13.3 carries a historical-reference banner). No official
  page was found that settles how many VPCs or accounts a five-person data team should run. Teach it as
  AWS's stated direction against the running cost of more accounts for a small team.
- **How tight a sub condition should be.** AWS recommends limiting to specific repositories or branches
  (A, F53); GitHub's own example trust policy uses a wildcard for any branch (A, F68-F69). Both are
  official. Show who each admits.

## Corrections to common belief, and to the brief (checked 2026-11-29)

- A bare `*` in the sub condition is NOT saveable for GitHub or GitLab trust policies any more: IAM checks
  that the sub key is present and not only wildcards when the policy is created or updated (A, F49-F57).
  A pattern such as `project_path:*:ref_type:branch:ref:main` still saves. Existing roles are not
  re-checked (A, F57). The break button uses the pattern form.
- A Glue job's network interfaces never get public addresses (A, 11.2), so "Glue in a public subnet"
  does not reach S3 through the internet gateway. Rung 1 therefore models a loader script and a container
  on public instances, not Glue.
- ECR basic scanning is described as "AWS native technology"; the docs read today do not mention Clair
  (A, 4.1-4.3). Do not say "Clair".
- ECR lifecycle policies now have a `transition` (archive) action and four countType values (A, 5.17,
  5.21); tag immutability has exclusion filters (A, 3.3-3.6, and the page contradicts itself).
- CloudWatch Logs: the lower-cost class is now "Essentials (formerly Infrequent Access)" (A, 8.9).
- GitHub's sub claim gains immutable ids for repositories created after 15 July 2026 (A, F73).
- The AWS Principal reference page misprints the GitHub provider host as `tokens.actions...`; use
  `token.actions.githubusercontent.com`.
- NAT and endpoint hourly prices are script-rendered on the pricing pages; the numbers are tier P.

## Not covered (say so on the page where a learner would expect it)

Network ACL rule design beyond the comparison; IPv6 and egress-only internet gateways; Transit Gateway,
peering, VPN and Direct Connect; Route 53 and DNS design; regional NAT gateways (feature page not read);
IAM policy syntax (learn-aws b2); IAM Identity Center and human sign-in; SCP and RCP design; KMS; ECR
replication, pull-through cache and archive storage; ECS, Fargate and load balancers (elsewhere in the
series); CloudWatch Logs Insights, dashboards, composite alarm design, anomaly detection; CloudTrail;
actual AWS bills (only two price lines are modelled).


---

## Appendix A - network facts (section numbers cited above as 1.1 to 13.5)

# VPC networking - verified facts from official AWS pages
Read date: 2026-11-29. Every quote below was read on the live page that day.
Method: each docs page was downloaded as raw HTML (curl) and quotes were copied from the page text; the two pricing pages were also read with WebFetch.
Quotes are verbatim and under 25 words. D = docs.aws.amazon.com. Full URLs are in the citation appendix.
Tier labels: [DOC] = official docs page. [PRICE-PAGE] = text on the aws.amazon.com pricing page. [PRICE-FEED] = AWS pricing data feed (the prices are script-rendered on the page, see section 5).

### 1. VPC and subnet CIDR
- 1.1 VPC block size is /16 to /28. Quote: "The allowed block size is between a /16 netmask (65,536 IP addresses) and /28 netmask (16 IP addresses)." URL: D/vpc/latest/userguide/vpc-cidr-blocks.html
- 1.2 Subnet block size is also /28 to /16. Quote: "The allowed IPv4 CIDR block size for a subnet is between a /28 netmask and /16 netmask." URL: D/vpc/latest/userguide/subnet-sizing.html
- 1.3 Five addresses are reserved per subnet. Quote: "The first four IP addresses and the last IP address in each subnet CIDR block are not available for your use" URL: same as 1.2
- 1.4 Which five, using the page's 10.0.0.0/24 example (URL: same as 1.2):
  - .0 - Quote: "10.0.0.0: Network address."
  - .1 - Quote: "10.0.0.1: Reserved by AWS for the VPC router."
  - .2 - Quote: "The IP address of the DNS server is the base of the VPC network range plus two."
  - .3 - Quote: "10.0.0.3: Reserved by AWS for future use."
  - .255 - Quote: "We do not support broadcast in a VPC, therefore we reserve this address."
- 1.5 A subnet lives in one Availability Zone. Quote: "Each subnet must reside entirely within one Availability Zone and cannot span zones." URL: D/vpc/latest/userguide/configure-subnets.html

### 2. Public vs private subnet
- 2.1 The type is set by routing, not by a flag. Quote: "The subnet type is determined by how you configure routing for your subnets." URL: D/vpc/latest/userguide/configure-subnets.html
- 2.2 Public. Quote: "Public subnet - The subnet has a direct route to an internet gateway." (page uses a dash character) URL: same
- 2.3 Private. Quote: "Private subnet - The subnet does not have a direct route to an internet gateway." URL: same
- 2.4 Private needs NAT for internet. Quote: "Resources in a private subnet require a NAT device to access the public internet." URL: same

### 3. Route tables
- 3.1 What a route table is. Quote: "Each route table contains a set of rules, called routes, that determine where network traffic from your subnet or gateway is directed." URL: D/vpc/latest/userguide/VPC_Route_Tables.html
- 3.2 Local route. Quote: "Local route - A default route for communication within the VPC." (page uses a dash character) URL: D/vpc/latest/userguide/RouteTables.html
- 3.3 Main route table. Quote: "It controls the routing for all subnets that are not explicitly associated with any other route table." URL: same as 3.2
- 3.4 New VPC main table holds only the local route. Quote: "By default, when you create a nondefault VPC, the main route table contains only a local route." URL: D/vpc/latest/userguide/subnet-route-tables.html
- 3.5 One route table per subnet. Quote: "A subnet can only be associated with one route table at a time, but you can associate multiple subnets with the same subnet route table." URL: same as 3.4
- 3.7 Longest prefix match. Quote: "we use the most specific route that matches the traffic (longest prefix match) to determine how to route the traffic." URL: same as 3.4
- 3.8 Gateway endpoint route uses a prefix list as destination. Quote: "a destination that specifies the prefix list ID of the service (pl-xxxxxxxx), and a target with the endpoint ID (vpce-xxxxxxxxxxxxxxxxx)." URL: D/vpc/latest/userguide/route-table-options.html

### 4. Internet gateway
- 4.1 What it is. Quote: "a horizontally scaled, redundant, and highly available VPC component that allows communication between your VPC and the internet." URL: D/vpc/latest/userguide/VPC_Internet_Gateway.html
- 4.3 No charge for the gateway itself. Quote: "There is no charge for an internet gateway, but there are data transfer charges for EC2 instances that use internet gateways." URL: same

### 5. NAT gateway
- 5.1 What it does. Quote: "instances in a private subnet can connect to services outside your VPC but external services can't initiate a connection with those instances." URL: D/vpc/latest/userguide/vpc-nat-gateway.html
- 5.2 Lives in a public subnet, needs an Elastic IP. Quote: "You create a public NAT gateway in a public subnet and must associate an Elastic IP address with the NAT gateway at creation." URL: same as 5.1
- 5.3 Then routes to the internet gateway. Quote: "You route traffic from the NAT gateway to the internet gateway for the VPC." URL: same as 5.1
- 5.4 Zonal. Quote: "Each NAT gateway is created in a specific Availability Zone and implemented with redundancy in that zone." URL: D/vpc/latest/userguide/nat-gateway-basics.html
- 5.5 Per-AZ guidance. Quote: "To improve resiliency, create a NAT gateway in each Availability Zone" URL: same as 5.4
- 5.6 Why. Quote: "if the NAT gateway's Availability Zone is down, resources in the other Availability Zones lose internet access." URL: same as 5.4
- 5.7 No security group on a NAT gateway. Quote: "You can't associate a security group with a NAT gateway." URL: same as 5.4

### NAT gateway pricing (read 2026-11-29)
- 5.9 [PRICE-PAGE] Two charges. Quote: "you are charged for each hour that your NAT gateway is available and each gigabyte of data that it processes." URL: D/vpc/latest/userguide/nat-gateway-pricing.html
- 5.10 [PRICE-PAGE] Data processing applies to all traffic. Quote: "Data processing charges apply for each gigabyte processed through the NAT gateway" (sentence continues: regardless of source or destination) URL: https://aws.amazon.com/vpc/pricing/
- 5.12 The price table on https://aws.amazon.com/vpc/pricing/ IS rendered by script. The raw page holds only placeholders (priceOf!ec2/natgateway!Hourly!charge!for!NAT!Gateways) and a region selector, so the us-east-1 and Singapore table cells could not be read on the page itself.
- 5.13 [PRICE-PAGE, worked example, region US East (Ohio), NOT us-east-1] Quote: "NAT Gateway is charged on an hourly basis. For this region, the rate is $0.045 per hour." URL: same as 5.10
- 5.14 [PRICE-PAGE, same Ohio example] Quote: "your charge will be $0.045 for 1 GB data processed by the NAT gateway" URL: same as 5.10
- 5.15 [PRICE-FEED] Column headers are the feed's own rate names. The feed the pricing page itself loads (data-pricing-endpoint b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps, file ec2/USD/current/natgateway.json, publication date in file 2026-11-24T23:14:17Z):

| Region | Hourly charge for NAT Gateways | Charge for per GB data processed by NatGateways |
|---|---|---|
| US East (N. Virginia) us-east-1 | 0.0450000000 USD | 0.0450000000 USD |
| Asia Pacific (Singapore) ap-southeast-1 | 0.0590000000 USD | 0.0590000000 USD |

- 5.17 The AmazonVPC bulk Price List file (us-east-1 and ap-southeast-1) was read and holds NO NatGateway entries. NAT gateway sits under the AmazonEC2 offer, which was not downloaded (very large). So the NAT numbers are PRICE-FEED tier, cross-checked only against the Ohio example on the page (same 0.045).

### 6. Security groups vs network ACLs
Comparison table read on D/vpc/latest/userguide/infrastructure-security.html, section "Compare security groups and network ACLs". Cells are verbatim.

| Characteristic | Security group | Network ACL |
|---|---|---|
| Level of operation | Instance level | Subnet level |
| Scope | Applies to all instances associated with the security group | Applies to all instances in the associated subnets |
| Rule type | Allow rules only | Allow and deny rules |
| Rule evaluation | Evaluates all rules before deciding whether to allow traffic | Evaluates rules in ascending order until a match for the traffic is found |
| Return traffic | Automatically allowed (stateful) | Must be explicitly allowed (stateless) |

- 6.1 SG stateful. Quote: "Security groups are stateful." URL: D/vpc/latest/userguide/vpc-security-groups.html
- 6.2 SG allow only. Quote: "You can specify allow rules, but not deny rules." URL: D/vpc/latest/userguide/security-group-rules.html
- 6.3 New SG has no inbound. Quote: "When you first create a security group, it has no inbound rules." URL: same as 6.2
- 6.4 New SG allows all outbound. Quote: "it has an outbound rule that allows all outbound traffic from the resource." URL: same as 6.2
- 6.5 The DEFAULT security group of a VPC is different: its inbound rule (quote) "Allows inbound traffic from all resources that are assigned to this security group." URL: D/vpc/latest/userguide/default-security-group.html
- 6.6 NACL level. Quote: "allows or denies specific inbound or outbound traffic at the subnet level." URL: D/vpc/latest/userguide/vpc-network-acls.html
- 6.7 NACL numbered order. Quote: "We evaluate the rules in order, starting with the lowest numbered rule" URL: same as 6.6
- 6.8 First match wins. Quote: "If the traffic matches a rule, the rule is applied and we do not evaluate any additional rules." URL: same as 6.6
- 6.9 NACL stateless. Quote: "NACLs are stateless, which means that information about previously sent or received traffic is not saved." URL: same as 6.6
- 6.11 AWS guidance on which to lead with. Quote: "Use security groups as the primary mechanism for controlling network access to your VPCs." URL: D/vpc/latest/userguide/infrastructure-security.html

### 7. Gateway endpoints
- 7.1 Services: S3 and DynamoDB. Quote: "Gateway VPC endpoints provide reliable connectivity to Amazon S3 and DynamoDB without requiring an internet gateway or a NAT device for your VPC." URL: D/vpc/latest/privatelink/gateway-endpoints.html
- 7.2 Not PrivateLink. Quote: "Gateway endpoints do not use AWS PrivateLink, unlike other types of VPC endpoints." URL: same as 7.1
- 7.3 No charge. Quote: "There is no additional charge for using gateway endpoints." URL: same as 7.1
- 7.4 Works through the route table. Quote: "The destination is a prefix list for the service owned by AWS and the target is the gateway endpoint." URL: same as 7.1
- 7.5 Every subnet route table needs it. Quote: "Each subnet route table must have a route that sends traffic destined for the service to the gateway endpoint using the prefix list" URL: same as 7.1
- 7.6 Region bound. Quote: "A gateway endpoint is available only in the Region where you created it." URL: D/vpc/latest/privatelink/vpc-endpoints-s3.html
- 7.7 Cross-region traffic bypasses it. Quote: "goes to the internet gateway because prefix lists are specific to a Region." URL: same as 7.1
- 7.8 Limits. Quote: "gateway endpoints do not allow access from on-premises networks, from peered VPCs in other AWS Regions, or through a transit gateway." URL: same as 7.6
- 7.10 Policy gotcha. Quote: "You can't use the aws:SourceIp condition in an identity policy or a bucket policy for requests to Amazon S3 that traverse a VPC endpoint." URL: same as 7.6

### 8. Interface endpoints (AWS PrivateLink)
- 8.1 ENI with a private IP per subnet. Quote: "we create an endpoint network interface in the subnet and assign it a private IP address from the subnet address range." URL: D/vpc/latest/privatelink/create-interface-endpoint.html
- 8.2 One subnet per AZ. Quote: "You can configure your VPC endpoint with one subnet per Availability Zone." URL: D/vpc/latest/privatelink/privatelink-access-aws-services.html
- 8.3 Private DNS. Quote: "With private DNS, you can continue to make requests to a service using the DNS name for its public endpoint" URL: same as 8.2
- 8.4 How private DNS works. Quote: "we create a hidden, AWS-managed private hosted zone for you." URL: same as 8.2
- 8.5 Private DNS prerequisite. Quote: "To use private DNS, you must enable DNS hostnames and DNS resolution for your VPC." URL: same as 8.1
- 8.6 Security groups sit on the endpoint ENI. Quote: "The security group rules control the traffic that is allowed to the endpoint network interface from the resources in your VPC." URL: D/vpc/latest/privatelink/interface-endpoints.html

### Interface endpoint pricing (read 2026-11-29)
- 8.9 [DOC] Billing shape. Quote: "You are billed for each hour that your interface VPC endpoint is provisioned in each Availability Zone. You are also billed per GB of data processed." URL: same as 8.2
- 8.10 [PRICE-PAGE] Data tiers are plain text on the page, stated as per AWS Region (no region picker on this table). Quote: "First 1 PB | $0.01 | Next 4 PB | $0.006 | Anything over 5 PB | $0.004" (table cells) URL: https://aws.amazon.com/privatelink/pricing/
- 8.12 The hourly cell ("Pricing per VPC endpoint per AZ ($/hour)") IS script-rendered: the raw page holds the placeholder priceOf!vpc/vpc!Hourly!charge!for!VPC!Endpoints!per!Hrs. Read instead from two AWS sources:
- 8.13 [PRICE-FEED, bulk Price List API, AmazonVPC, us-east-1, publicationDate 2026-11-25T05:52:56Z] usagetype USE1-VpcEndpoint-Hours. Quote: "$0.01 per VPC Endpoint Hour" URL: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json
- 8.14 [PRICE-FEED, same file] usagetype USE1-VpcEndpoint-Bytes, range 0 to 1048576 GB. Quote: "$0.01 per GB for upto 1 PB monthly data processed by VPC Endpoints" URL: same as 8.13
- 8.15 [PRICE-FEED, bulk Price List API, ap-southeast-1] usagetype APS1-VpcEndpoint-Hours. Quote: "$0.013 per VPC Endpoint Hour" URL: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/ap-southeast-1/index.json
- 8.17 The page feed (b0.p.awsstatic.com .../vpc/USD/current/vpc.json) agrees: "Hourly charge for VPC Endpoints per Hrs" = 0.0100000000 (N. Virginia), 0.0130000000 (Singapore).

### 9. VPC endpoint policies
- 9.1 What they are. Quote: "a resource-based policy that you attach to a VPC endpoint to control which AWS principals can use the endpoint to access an AWS service." URL: D/vpc/latest/privatelink/vpc-endpoints-access.html
- 9.2 They do not replace other policies. Quote: "An endpoint policy does not override or replace identity-based policies or resource-based policies." URL: same as 9.1
- 9.3 Default is full access. Quote: "The default endpoint policy grants full access to the endpoint." URL: same as 9.1
- 9.5 Auto-attached. Quote: "If you don't attach an endpoint policy, we attach the default endpoint policy." URL: same as 9.1
- 9.6 Gateway endpoint principal rule. Quote: "With gateway endpoints, the Principal element must be set to *. To specify a principal, use the aws:PrincipalArn condition key." URL: same as 9.1
- 9.8 aws:PrincipalOrgID. Quote: "make sure that IAM principals making the request belong to the" specified organization (first 11 words verbatim). URL: D/IAM/latest/UserGuide/access_policies_data-perimeters.html
- 9.9 Where to use it. Quote: "Use these keys in resource control policies to restrict access to resources, or in VPC endpoint policies to restrict access to your networks." URL: same as 9.8
- 9.10 Key definition. Quote: "compare the identifier of the organization in AWS Organizations to which the requesting principal belongs with the identifier specified in the policy." URL: D/IAM/latest/UserGuide/reference_policies_condition-keys.html
- 9.11 Bucket restriction on an S3 endpoint. Quote: "You can create an endpoint policy that restricts access to only specific Amazon S3 buckets." URL: D/AmazonS3/latest/userguide/privatelink-interface-endpoints.html
- 9.12 The example policy on that page (copied as shown, placeholder bucket name is AWS's):

```json
{ "Version":"2012-10-17", "Id": "Policy1415115909151", "Statement": [ { "Sid": "Access-to-specific-bucket-only", "Principal": "*",
  "Action": [ "s3:GetObject", "s3:PutObject" ], "Effect": "Allow",
  "Resource": ["arn:aws:s3:::amzn-s3-demo-bucket1", "arn:aws:s3:::amzn-s3-demo-bucket1/*"] } ] }
```

- 9.14 The reverse lock, in the bucket policy. Quote: "restricts access to a specific endpoint by using the aws:sourceVpce condition key." URL: D/vpc/latest/privatelink/vpc-endpoints-s3.html

### 10. S3 gateway vs S3 interface endpoint
Table read on D/AmazonS3/latest/userguide/privatelink-interface-endpoints.html, section "Types of VPC endpoints for Amazon S3". Cells are verbatim.

| Gateway endpoints for Amazon S3 | Interface endpoints for Amazon S3 |
|---|---|
| In both cases, your network traffic remains on the AWS network. | (same row, spans both) |
| Use Amazon S3 public IP addresses | Use private IP addresses from your VPC to access Amazon S3 |
| Use the same Amazon S3 DNS names | Require endpoint-specific Amazon S3 DNS names |
| Do not allow access from on premises | Allow access from on premises |
| Do not allow access from another AWS Region | Allow access from a VPC in another AWS Region by using VPC peering or AWS Transit Gateway |
| Not billed | Billed |

- 10.1 Both can coexist. Quote: "If you have an existing gateway endpoint in the VPC, you can use both types of endpoints in the same VPC." URL: same page
- 10.2 Cost pattern AWS suggests. Quote: "optimize your networking costs by using gateway endpoints, which are not billed, for your in-VPC traffic." URL: same page

### 11. AWS Glue jobs in a VPC
- 11.1 Glue puts ENIs in your subnet. Quote: "AWS Glue sets up elastic network interfaces that enable your jobs to connect securely to other resources within your VPC." URL: D/glue/latest/dg/start-connecting.html
- 11.2 Private IPs only. Quote: "Each elastic network interface is assigned a private IP address from the IP address range within the subnet you specified. No public IP addresses are assigned." URL: same as 11.1
- 11.3 S3 needs an endpoint. Quote: "To access Amazon S3 from within your VPC, a VPC endpoint is required." URL: same as 11.1
- 11.4 Internet needs NAT. Quote: "If your job needs to access both VPC resources and the public internet, the VPC needs to have a Network Address Translation (NAT) gateway" URL: same as 11.1
- 11.6 The named Glue error (page heading). Quote: "Error: Could not find S3 endpoint or NAT gateway for subnetId in VPC" URL: D/glue/latest/dg/glue-troubleshooting-errors.html
- 11.7 Its fix. Quote: "Check that you have an Amazon S3 VPC endpoint set up, which is required with AWS Glue." URL: same as 11.6
- 11.9 Cross-region bucket caveat. Quote: "An Amazon S3 VPC endpoint can only route traffic to buckets within an AWS Region." URL: same as 11.6
- 11.10 The S3 endpoint page for Glue. Quote: "you don't need an internet gateway, a NAT device, or a virtual private gateway in your VPC." URL: D/glue/latest/dg/vpc-endpoints-s3.html
- 11.11 It tells you to create type Gateway. Quote: "follow the steps to create an Amazon S3 VPC endpoint of type Gateway." URL: same as 11.10

### 12. Data transfer - NAT to S3 vs gateway endpoint
- 12.1 [PRICE-PAGE] S3 traffic via NAT still pays NAT data processing (Ohio example: 1 GB EC2 to S3 through NAT). Quote: "The Data Processing charge will result in a charge of $0.045." URL: https://aws.amazon.com/vpc/pricing/
- 12.2 [PRICE-PAGE] But no EC2 data transfer charge in-region. Quote: "There was no charge for the data transfer from the EC2 instance to S3, as it is" in-region (first 18 words verbatim). URL: same
- 12.3 [PRICE-PAGE] The gateway endpoint avoids it. Quote: "you could set up a gateway Type VPC endpoint and route the traffic to/from S3 through the VPC endpoint instead of going through the NAT Gateway." URL: same
- 12.4 [PRICE-PAGE] Quote: "There are no data processing or hourly charges for using Gateway Type VPC endpoints." URL: same
- 12.5 [DOC] The VPC user guide says the same in general terms. Quote: "consider creating an interface endpoint or gateway endpoint for these services." URL: D/vpc/latest/userguide/nat-gateway-pricing.html
- 12.7 [DOC] Traffic via NAT and internet gateway to S3 stays on AWS. Quote: "While traffic to Amazon S3 or DynamoDB traverses the internet gateway, it does not leave the AWS network." URL: D/vpc/latest/privatelink/gateway-endpoints.html

### 13. One VPC vs many accounts
- 13.1 Whitepaper thesis. Quote: "Using multiple AWS accounts to help isolate and manage your business applications and data can help you optimize across most of the AWS Well-Architected Framework pillars" URL: D/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html (publication date on page: April 30, 2025)
- 13.2 Scope of impact. Quote: "The inherent isolation provided by an AWS account can be leveraged to limit the scope of impact from issues within your cloud environment." URL: D/whitepapers/latest/organizing-your-aws-environment/benefits-of-using-multiple-aws-accounts.html
- 13.3 Well-Architected SEC01-BP01. Quote: "Account-level separation is strongly recommended, as it provides a strong isolation boundary for security, billing, and access." URL: D/wellarchitected/latest/security-pillar/sec_securely_operate_multi_accounts.html
- 13.5 Caveat: the 13.3 page carries a banner saying this Security Pillar whitepaper is for historical reference and updated guidance lives in the Well-Architected Framework whitepaper.

### NOT READ AT SOURCE
- NAT gateway price cells for us-east-1 and ap-southeast-1 on https://aws.amazon.com/vpc/pricing/ itself: script-rendered. Tried raw HTML and WebFetch; both show only placeholders. Numbers in 5.15 come from the page's own data feed, not the rendered table.
- NAT gateway rates in the bulk Price List API: AmazonVPC regional files read, no NatGateway SKUs in them. AmazonEC2 offer file not downloaded (size). So NAT rates were not confirmed in the bulk API.
- Interface endpoint hourly cell on https://aws.amazon.com/privatelink/pricing/: script-rendered. Read from the bulk Price List API instead (8.13, 8.15).
- Regional NAT gateway (multi-AZ) docs page ("Regional NAT gateways for automatic multi-AZ expansion"): only its contents-entry title and the Ohio pricing example were seen; the feature page was not opened. Do not teach its behaviour from these notes.
- A single Glue sentence saying "a Glue connection places job ENIs in your subnet" in those words: not found. 11.1 to 11.5 are the nearest official wording.
- No official page was found that directly argues "one VPC vs many accounts" as a VPC-count question; section 13 covers the account-separation guidance only.
- The reserved-address explanation for .3 gives no reason beyond "future use"; none exists on the page.

### Citation appendix (all read 2026-11-29)
- https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html - VPC CIDR blocks - Amazon Virtual Private Cloud - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html - Subnet CIDR blocks - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html - Subnets for your VPC - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html - Configure route tables - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/RouteTables.html - Route table concepts - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/subnet-route-tables.html - Subnet route tables - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/route-table-options.html - Example routing options - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html - Enable internet access for a VPC using an internet gateway - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html - NAT gateways - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html - NAT gateway basics - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html - Pricing for NAT gateways - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html - Infrastructure security in Amazon VPC - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html - Control traffic to your AWS resources using security groups - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html - Security group rules - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/default-security-group.html - Default security groups for your VPCs - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html - Control subnet traffic with network access control lists - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html - Gateway endpoints - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html - Gateway endpoints for Amazon S3 - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/create-interface-endpoint.html - Access an AWS service using an interface VPC endpoint - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/interface-endpoints.html - Configure an interface endpoint - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-access-aws-services.html - Access AWS services through AWS PrivateLink - read 2026-11-29
- https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html - Control access to VPC endpoints using endpoint policies - read 2026-11-29
- https://docs.aws.amazon.com/AmazonS3/latest/userguide/privatelink-interface-endpoints.html - AWS PrivateLink for Amazon S3 - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_data-perimeters.html - Establish permissions guardrails using data perimeters - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html - AWS global condition context keys - read 2026-11-29
- https://docs.aws.amazon.com/glue/latest/dg/start-connecting.html - Setting up network access to data stores - AWS Glue - read 2026-11-29
- https://docs.aws.amazon.com/glue/latest/dg/vpc-endpoints-s3.html - Amazon VPC endpoints for Amazon S3 - AWS Glue - read 2026-11-29
- https://docs.aws.amazon.com/glue/latest/dg/connection-JDBC-VPC.html - Connecting to a JDBC data store in a VPC - AWS Glue - read 2026-11-29
- https://docs.aws.amazon.com/glue/latest/dg/glue-troubleshooting-errors.html - Troubleshooting Glue common setup errors - AWS Glue - read 2026-11-29
- https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html - Organizing Your AWS Environment Using Multiple Accounts - read 2026-11-29
- https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/benefits-of-using-multiple-aws-accounts.html - Benefits of using multiple AWS accounts - read 2026-11-29
- https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_securely_operate_multi_accounts.html - SEC01-BP01 Separate workloads using accounts - Security Pillar - read 2026-11-29
- https://aws.amazon.com/vpc/pricing/ - Amazon VPC Pricing - read 2026-11-29 (prose and examples only; price table script-rendered)
- https://aws.amazon.com/privatelink/pricing/ - AWS PrivateLink Pricing - read 2026-11-29 (data tiers readable; hourly cell script-rendered)
- https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/natgateway.json - pricing page data feed, NAT gateway - read 2026-11-29
- https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/vpc/USD/current/vpc.json - pricing page data feed, VPC endpoints - read 2026-11-29
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/us-east-1/index.json - AWS Price List bulk API, AmazonVPC, us-east-1 - read 2026-11-29
- https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/ap-southeast-1/index.json - AWS Price List bulk API, AmazonVPC, ap-southeast-1 - read 2026-11-29

---

## Appendix B - identity facts (cited as F1 to F107)

# IAM roles, trust and OIDC - verified notes (read at source 2026-11-29)

Method: every fact below was read on the official page today (WebFetch, plus curl of the same URL to copy JSON exactly). Quotes are verbatim and under 25 words. Base for AWS IAM User Guide URLs: `UG` = https://docs.aws.amazon.com/IAM/latest/UserGuide/ . Example account ids and org/repo names are the docs' own placeholders.

### 1. What an IAM role is
Source: UG/id_roles.html
- F1 A role is an identity with permissions. Quote: "An IAM role is an IAM identity that you can create in your account that has specific permissions."
- F2 It is not tied to one person. Quote: "a role is intended to be assumable by anyone who needs it"
- F3 No long-term credentials. Quote: "a role does not have standard long-term credentials such as a password or access keys associated with it"
- F4 Assuming it yields temporary credentials. Quote: "when you assume a role, it provides you with temporary security credentials for your role session"
- F5 Who can assume a role (list on page): IAM users in the same or another account, IAM roles in the same account, service principals, and external users from an IdP. Quote: "An external user authenticated by an external identity provider (IdP) service that is compatible with SAML 2.0 or OpenID Connect"

### 2. Trust policy vs permissions policy
- F6 Exact wording for role trust policy. Quote: "A role trust policy is a required resource-based policy that is attached to a role in IAM." Source: UG/id_roles.html (Roles terms and concepts; the old id_roles_terms-and-concepts URL now serves this page)
- F7 Trust policy defines who is trusted. Quote: "A JSON policy document in which you define the principals that you trust to assume the role." Source: UG/id_roles.html
- F8 Permissions policy defines what the role can do. Quote: "Permissions policies are identity-based policies that define what actions and resources the role can use." Source: UG/id_roles.html
- F9 Who vs what, in one sentence. Quote: "a role trust policy that specifies who can assume the role, and a permissions policy that specifies what can be done with the role" Source: https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
- F10 No partial wildcards in the trust principal. Quote: "you cannot specify a wildcard (*) as part of an ARN in the principal element" Source: UG/id_roles.html

### 3. sts:AssumeRole and session duration
Source unless noted: https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
- F11 What it returns. Quote: "These temporary credentials consist of an access key ID, a secret access key, and a security token."
- F12 Minimum and upper bound. Quote: "The value specified can range from 900 seconds (15 minutes) up to the maximum session duration set for the role."
- F13 Max session duration range. Quote: "The maximum session duration setting can have a value from 1 hour to 12 hours."
- F14 Default session length. Quote: "By default, the value is set to `3600` seconds."
- F15 Role default for the max setting. Quote: "If you do not specify a value, the default maximum of 1 hour is applied." Source: UG/id_roles_update-role-settings.html
- F16 Role chaining defined. Quote: "Role chaining is when you use a role to assume a second role." Source: UG/id_roles.html
- F17 Role chaining cap. Quote: "Role chaining limits your AWS CLI or AWS API role session to a maximum of one hour."
- F18 The cap ignores the role setting. Quote: "It applies regardless of the maximum session duration configured for individual roles." Source: UG/id_roles.html
- F19 Asking for more while chaining fails. Quote: "if you assume a role using role chaining and provide a `DurationSeconds` parameter value greater than one hour, the operation fails"
- F20 Same-account shortcut. Quote: "When a resource-based policy grants access to a principal in the same account, no additional identity-based policy is required."

### 4. Policy evaluation logic
Source A: UG/reference_policies_evaluation-logic_policy-eval-denyallow.html ; Source B: UG/reference_policies_evaluation-logic.html ; Source C: UG/reference_policies_evaluation-logic-cross-account.html
- F21 Implicit deny by default. Quote: "By default, all requests are implicitly denied with the exception of the AWS account root user, which has full access." (A)
- F22 Explicit deny wins. Quote: "An explicit deny overrides an explicit allow." (A)
- F23 One deny is final. Quote: "If the enforcement code finds even one explicit deny that applies, the enforcement code returns a final decision of Deny." (A)
- F24 Same account: either policy type is enough. Quote: "If an action is allowed by an identity-based policy, a resource-based policy, or both, then AWS allows the action." (B)
- F25 Exception that matters for roles. Quote: "IAM role trust policies and KMS key policies are exceptions to this logic, because they must explicitly allow access for principals." (A)
- F26 Cross-account needs both sides. Quote: "The request is allowed only if both evaluations return a decision of `Allow`." (C)
- F27 Cross-account naming. Quote: "the account where the principal exists is called the trusted account. The account where the resource exists is the trusting account." (C)
- F28 Order of checks listed on page A after the deny scan: AWS Organizations RCPs, AWS Organizations SCPs, resource-based policies, identity-based policies, IAM permissions boundaries, session policies.
- F29 SCP position. Quote: "If the enforcement code does not find any applicable `Allow` statements in the SCPs, the enforcement code returns a final decision of Deny." (A)
- F30 Boundary position. Quote: "If the policy that is used to set the permissions boundary does not allow the requested action, then the request is implicitly denied." (A)
- F31 Identity policy, SCP and RCP together. Quote: "This means that an action must be allowed by all three policy types." (B)
- F32 Guardrails grant nothing. Quote: "No permissions are granted by SCPs and RCPs." Source: UG/best-practices.html

### 5. Permissions boundaries
Source: UG/access_policies_boundaries.html
- F33 Definition. Quote: "set the maximum permissions that an identity-based policy can grant to an IAM entity"
- F34 Both must allow. Quote: "perform only the actions that are allowed by both its identity-based policies and its permissions boundaries"
- F35 Grants nothing alone. Quote: "it limits the user's permissions but does not provide permissions on its own"
- F36 Intersection. Quote: "The effective permissions are the intersection of both policy types."
- F37 Worked example on the page: boundary allows s3, cloudwatch, ec2; identity policy allows only iam:CreateUser. Quote: "Given these two policies, Shirley does not have permission to perform any operations in AWS."
- F38 With an SCP too. Quote: "The effective permissions are the intersection of all three policy types."
- F39 Roles and resource policies. Quote: "Resource-based policies that grant permissions to an IAM role ARN are limited by an implicit deny in a permissions boundary or session policy."
- F40 Not for service-linked roles. Quote: "You cannot apply a permissions boundary to a service-linked role." Source: UG/id_roles.html

### 6. OIDC identity providers in IAM
Source D: UG/id_roles_providers_create_oidc.html ; Source E: UG/id_roles_create_for-idp_oidc.html ; Source F: UG/id_roles_providers_oidc_secure-by-default.html ; Source G: UG/reference_policies_elements_principal.html
- F41 What they are. Quote: "entities in IAM that describe an external identity provider (IdP) service that supports the OpenID Connect (OIDC) standard" (D)
- F42 Audience must match. Quote: "The aud claim must match the Audience value when creating your IAM OIDC identity provider." (D)
- F43 Same account only. Quote: "OIDC IdPs used in a role trust policy must be in the same account as the role that trusts it." (D)
- F44 The action. Quote: "For the `Action` element, use the `sts:AssumeRoleWithWebIdentity` action." (E)
- F45 What the API does. Quote: "Returns a set of temporary security credentials for users who have been authenticated in a mobile or web application with a web identity provider." Source: https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRoleWithWebIdentity.html
- F46 Federated principal form, verbatim from (E): `"Principal":{"Federated":"arn:aws:iam::123456789012:oidc-provider/server.example.com"}` ; generic form from (G): `"Principal": { "Federated": "arn:aws:iam::AWS-account-ID:oidc-provider/full-OIDC-identity-provider-URL" }`
- F47 Condition key form is provider host plus claim, verbatim from (E): `"Condition": {"StringEquals": {"server.example.com:aud": "appid_from_oidc_idp"}}`. Quote: "use the fully qualified URL of the OIDC IdP with the `aud` context key" (E)
- F48 Trust policies only. Quote: "OIDC federated principals are not supported in policy types other than role trust policies." (G)
- F49 GitHub sub check is enforced by IAM. Quote: "IAM checks the role trust policy condition to verify that the condition key `token.actions.githubusercontent.com:sub` is present" (E)
- F50 A bare wildcard is rejected. Quote: "that its value is not solely a wildcard character (* and ?) or null" (E)
- F51 When, and what happens. Quote: "IAM performs this check when the trust policy is created or updated." and "the request will fail and return an error" (E)
- F52 Why it matters. Quote: "GitHub Actions from organizations or repositories outside of your control are able to assume roles associated with the GitHub IAM IdP" (E)
- F53 AWS recommendation. Quote: "We recommend that you limit the condition to a specific set of repositories or branches within your GitHub organization." (E)
- F54 Console wizard for GitHub: audience `sts.amazonaws.com`. Quote: "You can't use wildcard characters (* and ?) in the GitHub organization name." (E)
- F55 General rule for shared providers. Quote: "IAM requires explicit evaluation of specific claims in role trust policies. These required claims, called identity-provider controls" (F)
- F56 Failure mode. Quote: "the role creation or update will fail with a MalformedPolicyDocument error" (F)
- F57 Existing roles. Quote: "Identity-provider controls will not be evaluated by IAM for existing OIDC role trust policies." (F)
- F58 Provider list in the table on (F), with required condition key: Amazon Cognito (`cognito-identity.amazonaws.com:aud`), Azure Sentinel (`sts:RoleSessionName`), Buildkite (`agent.buildkite.com:sub`), Codefresh SaaS (`oidc.codefresh.io:sub`), DVC Studio (`studio.datachain.ai/api:sub`), GitHub actions (`token.actions.githubusercontent.com:sub` or `token.actions.githubusercontent.com:job_workflow_ref`), GitHub audit log streaming (`oidc-configuration.audit-log.githubusercontent.com:sub`), GitHub vstoken (`vstoken.actions.githubusercontent.com:sub`), GitLab (`gitlab.com:sub`), IBM Turbonomic SaaS (six issuer-specific `:sub` keys), Pulumi Cloud (`api.pulumi.com/oidc:aud`), sandboxes.cloud (`sandboxes.cloud:aud`), Scalr (`scalr.io:sub`), Shisho Cloud (`tokens.cloud.shisho.dev:sub`), Terraform Cloud (`app.terraform.io:sub`), Upbound (`proidc.upbound.io:sub`), Vercel global endpoint (`oidc.vercel.com:aud`).
- F59 Terraform wording. Quote: "AWS STS will deny authorization requests if your role trust policy doesn't evaluate this condition key." (E)
- F60 AWS example trust policy for GitHub from (E), whitespace collapsed to one line, double-brace parts are the doc's own placeholders: `{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Federated":"arn:aws:iam::012345678910:oidc-provider/token.actions.githubusercontent.com"},"Action":"sts:AssumeRoleWithWebIdentity","Condition":{"StringEquals":{"token.actions.githubusercontent.com:aud":"sts.amazonaws.com","token.actions.githubusercontent.com:sub":"repo:{{GitHubOrg}}/{{GitHubRepo}}:ref:refs/heads/{{GitHubBranch}}"}}}]}`
- F61 AWS org-wide variant on (E) uses `StringLike` with `"token.actions.githubusercontent.com:sub": "repo:{{GitHubOrg}}/{{*}}"`, and any-branch variant uses `"repo:{{GitHubOrg}}/{{GitHubRepo}}:{{*}}"`.
- Caution for authors: page (G) today prints the GitHub example ARN as `oidc-provider/tokens.actions.githubusercontent.com` (extra "s"). Pages (E), (F) and GitHub's own docs all use `token.actions.githubusercontent.com`. Do not copy the (G) spelling.

### 7. GitHub Actions - Configuring OpenID Connect in Amazon Web Services
Source H: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws ; Source I: https://docs.github.com/en/actions/reference/security/oidc
- F62 Purpose. Quote: "without needing to store the AWS credentials as long-lived GitHub secrets" (H)
- F63 Provider URL. Quote: "For the provider URL: Use https://token.actions.githubusercontent.com" (H)
- F64 Audience. Quote: "For the "Audience": Use sts.amazonaws.com if you are using the official action." (H)
- F65 At least one condition. Quote: "you must define at least one condition, so that untrusted repositories can't request access tokens for your cloud resources" (H and I; the page uses a curly apostrophe)
- F66 GitHub's wording on sub is softer than AWS's. Quote: "recommends that users evaluate the IAM condition key, token.actions.githubusercontent.com:sub, in the trust policy of any role that trusts GitHub's OIDC identity provider" (H)
- F67 Condition example from (H), whitespace collapsed: `"Condition": { "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com", "token.actions.githubusercontent.com:sub": "repo:octo-org/octo-repo:ref:refs/heads/octo-branch" } }`
- F68 Full example trust policy, verbatim from (H). This is the wildcard example; the page shows no full policy with an exact-match sub:
```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Principal": {
                "Federated": "arn:aws:iam::123456123456:oidc-provider/token.actions.githubusercontent.com"
            },
            "Action": "sts:AssumeRoleWithWebIdentity",
            "Condition": {
                "StringLike": {
                    "token.actions.githubusercontent.com:sub": "repo:octo-org/octo-repo:*"
                },
                "StringEquals": {
                    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
                }
            }
        }
    ]
}
```
- F69 What that wildcard admits. Quote: "to allow any branch, pull request merge branch, or environment from the octo-org/octo-repo organization and repository to assume a role in AWS" (H)
- F70 Sub formats, verbatim Syntax lines from (I): branch `repo:ORG-NAME/REPO-NAME:ref:refs/heads/BRANCH-NAME` ; environment `repo:ORG-NAME/REPO-NAME:environment:ENVIRONMENT-NAME` ; pull request `repo:ORG-NAME/REPO-NAME:pull_request` ; tag `repo:ORG-NAME/REPO-NAME:ref:refs/tags/TAG-NAME`
- F71 Environment takes precedence in sub. Quote: "The subject claim includes the branch name of the workflow, but only if the job doesn't reference an environment" (I)
- F72 Pull request rule. Quote: "includes the pull_request string when the workflow is triggered by a pull request event, but only if the job doesn't reference an environment" (I)
- F73 New in 2026, affects exact-match sub conditions. Quote: "For repositories created after July 15, 2026, or that have opted in to immutable subject claims, the sub claim includes immutable owner and repository IDs" (H). Example on page: `repo:octo-org@123456/octo-repo@456789:ref:refs/heads/octo-branch`
- F74 Permission needed. Quote: "The job or workflow run requires a permissions setting with id-token: write" (H)
- F75 It is not a write grant. Quote: "does not give the workflow permission to modify or write to any resources" (H)
- F76 Without it. Quote: "Without id-token: write, the OIDC JWT ID token cannot be requested." (I)
- F77 Workflow block, verbatim from (H): `permissions:` then `id-token: write   # This is required for requesting the JWT` and `contents: read    # This is required for actions/checkout`
- F78 Token issuer claim is `https://token.actions.githubusercontent.com`; default aud is the repository owner URL, changed by the official action. Quote: "By default, this is the URL of the repository owner" (I)
- F79 AWS limitation. Quote: "Support for custom claims for OIDC is unavailable in AWS." (H)

### 8. GitLab CI/CD - Configure OpenID Connect in AWS
Source J: https://docs.gitlab.com/ci/cloud_services/aws/ ; Source K: https://docs.gitlab.com/ci/cloud_services/
- F80 Purpose. Quote: "retrieve temporary credentials from AWS without storing secrets" (J)
- F81 Provider URL. Quote: "The address of your GitLab instance, such as https://gitlab.com or http://gitlab.example.com." (J)
- F82 Must be reachable. Quote: "This address must be publicly accessible." (J)
- F83 Audience. Quote: "often sts.amazonaws.com or your GitLab instance URL" (J). Also: "The audience should represent the service that validates and accepts the token." (J)
- F84 Action. Quote: "set the Action to sts:AssumeRoleWithWebIdentity" (J)
- F85 Default sub format, verbatim from (K): `project_path:{group}/{project}:ref_type:{type}:ref:{branch_name}`
- F86 Sub filter examples, verbatim from (K): `project_path:mygroup/myproject:ref_type:branch:ref:main` ; any branch `project_path:mygroup/myproject:ref_type:branch:ref:*` ; group wide `project_path:mygroup/*:ref_type:branch:ref:main` ; tag `project_path:mygroup/*:ref_type:tag:ref:1.0`
- F87 Example trust policy, verbatim from (J):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::AWS_ACCOUNT:oidc-provider/gitlab.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "gitlab.com:sub": "project_path:mygroup/myproject:ref_type:branch:ref:main",
          "gitlab.com:namespace_id": "12345",
          "gitlab.com:project_id": "67890"
        }
      }
    }
  ]
}
```
- F88 Extra keys are GitLab.com only. Quote: "For GitLab Self-Managed and GitLab Dedicated, only the sub and aud claims are supported as AWS condition keys." (J)
- F89 id_tokens keyword, verbatim job snippet from (J): `id_tokens:` / `GITLAB_OIDC_TOKEN:` / `aud: https://gitlab.example.com` , then `aws sts assume-role-with-web-identity --role-arn ${ROLE_ARN} ... --web-identity-token ${GITLAB_OIDC_TOKEN} --duration-seconds 3600`
- F90 Old variable is gone. Quote: "CI_JOB_JWT_V2 was removed in GitLab 17.0. Use ID tokens instead." (J)
- Note: the (J) job example sets `aud: https://gitlab.example.com` while the prose prefers a service audience such as `sts.amazonaws.com`. The trust policy on (J) has no `aud` condition.

### 9. Prefer temporary credentials over long-term access keys
Source: UG/best-practices.html
- F91 Headline practice (page heading). Quote: "Require workloads to use temporary credentials with IAM roles to access AWS"
- F92 Recommendation. Quote: "Where possible, we recommend relying on temporary credentials instead of creating long-term credentials such as access keys."
- F93 On AWS compute. Quote: "there is no need to distribute long lived credentials for an IAM user to your workloads running on AWS"
- F94 The OIDC route. Quote: "call the AWS STS `AssumeRoleWithWebIdentity` API to request temporary AWS credentials for your workload using a JSON web token (JWT)"

### 10. Principal types in a trust policy
Source: UG/reference_policies_elements_principal.html
- F95 Types listed on the page. Quote: "AWS account and root user, IAM roles, Role sessions, IAM users, Federated user principals, AWS services, All principals" (bullet list, commas added)
- F96 Account principal forms, verbatim: `"Principal": { "AWS": "arn:aws:iam::123456789012:root" }` and `"Principal": { "AWS": "123456789012" }`
- F97 It delegates to the account. Quote: "an administrator in that account must then grant access to an identity (IAM user or role) in that account"
- F98 `:root` is not the root user. Quote: "Using the account ARN in the Principal element does not limit permissions to only the root user of the account."
- F99 Role principal form, verbatim: `"Principal": { "AWS": "arn:aws:iam::AWS-account-ID:role/role-name" }`. Quote: "that ARN transforms to the role's unique principal ID when you save the policy"
- F100 Service principal. Quote: "usually in the following format: service-name.amazonaws.com" and "The service principal in an IAM policy can't be "Service": "*"."
- F101 Federated principal. Quote: "An OIDC federated principal is the principal used when calling AWS STS AssumeRoleWithWebIdentity API with a JSON web token (JWT)"
- F102 Wildcard warning. Quote: "We strongly recommend that you do not use a wildcard (*) in the Principal element of a resource-based policy with an Allow effect"

### 11. Confused deputy and sts:ExternalId
Source: UG/confused-deputy.html
- F103 Definition. Quote: "an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action"
- F104 Purpose of the external ID. Quote: "The primary function of the external ID is to address and prevent the confused deputy problem."
- F105 Who issues it. Quote: "This is why you get it from Example Corp and you don't come up with it on your own."
- F106 Condition, verbatim: `"Condition": { "StringEquals": { "sts:ExternalId": "12345" } }` with `"Action": "sts:AssumeRole"`
- F107 Cross-service variant. Quote: "We recommend using aws:SourceArn, aws:SourceAccount, aws:SourceOrgID, or aws:SourceOrgPaths in your resource policies wherever an AWS service principal is granted permission"

### NOT READ AT SOURCE
- Item 12, a stated convention for example account ids: not found. No page read today states a rule. Observed only: AWS examples use 111122223333, 123456789012, 012345678910, 111111111111, 222222222222; GitHub uses 123456123456. Tried: every page in the appendix. Did not search for a style guide page.
- Item 6, a dated "2025 change" announcement: the docs pages read carry no date for when the sub validation began. Only the current behaviour (F49 to F57) is confirmed. Tried: UG pages E and F. Did not read the AWS Security Blog or What's New feed.
- Item 7, an explicit GitHub "warning about wildcards": GitHub's pages contain no such warning. The nearest text is F65 and F69; the actual warning is AWS's (F50, F52).
- Item 2, a separate page id_roles_terms-and-concepts.html: that URL returned the id_roles.html content, so quotes are attributed to id_roles.html.
- Item 8, GitLab stating a single fixed audience: not stated; the page gives options only (F83).
- Not read: UG/reference_policies_evaluation-logic_policy-eval-basics.html (single-account flow chart page), UG/id_roles_providers_oidc.html, UG/reference_policies_iam-condition-keys.html (the formal list of `:sub` and `:aud` keys).

### Citation appendix
- https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html - IAM roles - read 2026-11-29
- https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html - AssumeRole - read 2026-11-29
- https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRoleWithWebIdentity.html - AssumeRoleWithWebIdentity - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_update-role-settings.html - Update settings for a role - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html - Policy evaluation logic - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html - How AWS enforcement code logic evaluates requests to allow or deny access - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html - Cross-account policy evaluation logic - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html - Permissions boundaries for IAM entities - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html - Create an OpenID Connect (OIDC) identity provider in IAM - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-idp_oidc.html - Create a role for OpenID Connect federation (console) - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_oidc_secure-by-default.html - Identity-provider controls for shared OIDC providers - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html - AWS JSON policy elements: Principal - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html - Security best practices in IAM - read 2026-11-29
- https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html - The confused deputy problem - read 2026-11-29
- https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws - Configuring OpenID Connect in Amazon Web Services - read 2026-11-29
- https://docs.github.com/en/actions/reference/security/oidc - OpenID Connect reference - read 2026-11-29
- https://docs.gitlab.com/ci/cloud_services/aws/ - Configure OpenID Connect in AWS to retrieve temporary credentials - read 2026-11-29
- https://docs.gitlab.com/ci/cloud_services/ - Connect to cloud services - read 2026-11-29

---

## Appendix C - ECR and CloudWatch facts (cited by section number, Part A and Part B)

# ECR and CloudWatch - verified facts for the AWS foundations course

Read date: 2026-11-29. Method: each official page was downloaded over HTTPS from its public URL and the quote was copied from the page text.
Quote rule: every Q line is verbatim and under 25 words. Only change made: the en or em dash AWS uses after a term is written here as a hyphen.
Short page keys in brackets (for example [ECR-AUTH]) resolve to full URLs in the Citation appendix.

### Part A - Amazon ECR

### 1. What ECR is, registry vs repository, registry URL, authentication
- 1.1 ECR is a managed container image registry. Q: "Amazon Elastic Container Registry (Amazon ECR) is an AWS managed container image registry service that is secure, scalable, and reliable." [ECR-WHAT]
- 1.2 Registry = the per-account container that holds repositories. Q: "Each AWS account is provided with a default private Amazon ECR registry." [ECR-REGISTRY]
- 1.3 Repository = a collection of images inside the registry. Q: "A repository in Amazon ECR is a logical collection where you can store your Docker images" [ECR-CONCEPTS]
- 1.4 One registry, many repositories. Q: "Within a single Amazon ECR registry, you can have multiple repositories to organize your container images." [ECR-CONCEPTS]
- 1.5 Registry URL form. Q: "The URL for your default private registry is https://aws_account_id.dkr.ecr.region.amazonaws.com" [ECR-REGISTRY]
- 1.6 Why a login step exists. Q: "The Docker CLI doesn't support native IAM authentication methods." [ECR-AUTH]
- 1.7 The login command, verbatim from the page [ECR-AUTH]:
  `aws ecr get-login-password --region region | docker login --username AWS --password-stdin aws_account_id.dkr.ecr.region.amazonaws.com`
- 1.8 Token lifetime. Q: "A regional token is valid for 12 hours in the same AWS Region that issued the token." [ECR-AUTH]
- 1.9 NEW in the current doc: there are now two token types. The classic one from `aws ecr get-login-password` is called a "regional token". A "global token" (from `aws signin create-bearer-token`) also exists. Q: "You can use a regional token or a global token to authenticate to an Amazon ECR private registry." [ECR-AUTH]

### 2. Tags vs digests
- 2.1 Tags are mutable by default. Q: "If this parameter is omitted, the default setting of MUTABLE will be used which will allow image tags to be overwritten." [ECR-API-CREATEREPO]
- 2.2 The digest is a sha256 of the manifest. Q: "The sha256 digest of the image manifest." [ECR-API-IMAGEID]
- 2.3 Pull by tag or by digest. Q: "The image name format should be registry/repository [:tag] to pull by tag, or registry /repository[@digest] to pull by digest." [ECR-PULL]
- 2.4 The page's example digest string: `sha256:f1d4ae3f7261a72e98c6ebefe9985cf10a0ea5bd762585a43e0700ed99863807` [ECR-PULL]
- 2.5 The only pull command printed on the page is by tag: `docker pull aws_account_id.dkr.ecr.us-west-2.amazonaws.com/amazonlinux:latest`. The page does NOT print a full pull-by-digest command; build one from the format in 2.3. [ECR-PULL]
- 2.6 NEW: archived images. Q: "You cannot pull an archived image. Archived images must be restored before they can be pulled." [ECR-PULL]

### 3. Tag immutability
- 3.1 The setting and the error. Q: "the ImageTagAlreadyExistsException error is returned if you push an image with a tag that is already in the repository" [ECR-IMMUT]
- 3.2 Console wording for Immutable. Q: "Amazon ECR returns an ImageTagAlreadyExistsException if you attempt to push an image with an existing tag." [ECR-IMMUT]
- 3.3 Four values exist today. Q: "Valid Values: MUTABLE | IMMUTABLE | IMMUTABLE_WITH_EXCLUSION | MUTABLE_WITH_EXCLUSION" [ECR-API-CREATEREPO]
- 3.4 Exclusion filters are shown in the doc. Q: "to enable tag updates for a few immutable tags, enter tag names or use wildcards (*)" [ECR-IMMUT]
- 3.5 CLI form on the page: `aws ecr put-image-tag-mutability --repository-name name --image-tag-mutability IMMUTABLE_WITH_EXCLUSION --image-tag-mutability-exclusion-filters filterType=WILDCARD,filter=latest --region us-east-2` [ECR-IMMUT]
- 3.6 CAUTION, the page contradicts itself. Its intro still says Q: "Tag immutability affects all tags. You cannot make some tags immutable while others aren't." while the same page documents exclusion filters (3.4, 3.5). Teach the exclusion option as current and do not repeat the intro sentence as fact. [ECR-IMMUT]

### 4. Image scanning
- 4.1 Basic scanning engine is AWS native (no Clair). Q: "Amazon ECR basic scanning uses AWS native technology to scan your container images for software vulnerabilities." [ECR-SCAN-BASIC]
- 4.2 Basic = OS vulnerabilities. Q: "Amazon ECR uses AWS native technology with the Common Vulnerabilities and Exposures (CVEs) database to scan for operating system vulnerabilities." [ECR-SCAN]
- 4.3 Clair check: the word "Clair" does not appear on any of the three scanning pages read. The pages do say there is a "new version" of basic scanning (see 4.9) but do not name the old engine. A statement that it "changed from Clair" is listed under NOT READ AT SOURCE.
- 4.4 Basic frequencies. Q: "Two scanning frequencies: Manual and scan on push" [ECR-SCAN]
- 4.5 Enhanced = Amazon Inspector. Q: "Amazon ECR enhanced scanning is an integration with Amazon Inspector which provides vulnerability scanning for your container images." [ECR-SCAN-ENH]
- 4.6 Enhanced covers more. Q: "Your container images are scanned for both operating systems and programming language package vulnerabilities." [ECR-SCAN-ENH]
- 4.7 Enhanced frequencies. Q: "Two scanning frequencies: Scan on push and continuous scan" [ECR-SCAN]
- 4.8 Scan on push. Q: "Each repository can be configured to scan on push. This ensures that each new image pushed to the repository is scanned." [ECR-WHAT]
- 4.9 Where findings appear (basic): console image page, or the DescribeImageScanFindings API. Q: "You can retrieve the scan findings for the last completed basic image scan." [ECR-SCAN-FINDINGS]. Also Q: "Use the DescribeImageScanFindings API instead." [ECR-SCAN]
- 4.10 Where findings appear (enhanced). Q: "You can view the scan findings with both Amazon ECR and with Amazon Inspector directly." [ECR-SCAN-ENH]
- 4.11 Events. Q: "When an image scan is completed, Amazon ECR sends an event to Amazon EventBridge." [ECR-SCAN-BASIC]
- 4.12 Severity levels. Q: "Valid Values: INFORMATIONAL | LOW | MEDIUM | HIGH | CRITICAL | UNDEFINED" [ECR-API-FINDING]
- 4.13 Enhanced cost. Q: "There is no additional cost from Amazon ECR to use this feature, however there is a cost from Amazon Inspector to scan your images." [ECR-SCAN-ENH]

### 5. Lifecycle policies
- 5.1 What a policy is. Q: "A lifecycle policy contains one or more rules, and each rule defines an action for Amazon ECR." [ECR-LP]
- 5.2 Timing, within 24 hours. Q: "you should expect that images become expired within 24 hours after they meet the expiration criteria" [ECR-LP]
- 5.3 Evaluation, all at once then by priority. Q: "All rules are evaluated at the same time, regardless of rule priority." Then Q: "they are then applied based on rule priority" [ECR-LP]
- 5.4 Lower number wins. Q: "A lower rule priority number means higher priority." [ECR-LP]
- 5.5 One rule per image. Q: "An image is expired or archived by exactly one or zero rules." [ECR-LP]
- 5.6 Oldest first. Q: "Expiration is always ordered by pushed_at_time and always expires older images before newer ones." [ECR-LP]
- 5.7 rulePriority (integer, required). Q: "When you add rules to a lifecycle policy, you must give them each a unique value for rulePriority." [ECR-LP-PROPS]
- 5.8 tagStatus any goes last. Q: "A rule with a tagStatus value of any must have the highest value for rulePriority and be evaluated last." [ECR-LP-PROPS]
- 5.9 description (string, optional). Q: "(Optional) Describes the purpose of a rule within a lifecycle policy." [ECR-LP-PROPS]
- 5.10 tagStatus (string, required). Q: "Acceptable options are tagged, untagged, or any." [ECR-LP-PROPS]
- 5.11 tagged needs a list. Q: "If you specify tagged, then you must also specify a tagPrefixList value or a tagPatternList value." [ECR-LP-PROPS]
- 5.12 untagged takes no list. Q: "If you specify untagged, then you must omit both tagPrefixList and tagPatternList." [ECR-LP-PROPS]
- 5.13 Pattern or prefix, not both. Q: "A lifecycle policy rule may specify either tagPatternList or tagPrefixList, but not both." [ECR-LP]
- 5.14 tagPatternList is the recommended one. Q: "it's best practice to use a tagPatternList to specify the tags to expire" [ECR-LP-PROPS]
- 5.15 Wildcard limit. Q: "There is a maximum limit of four wildcards (*) per string." [ECR-LP-PROPS]
- 5.16 Multiple tags mean AND. Q: "If you specify multiple tags, only the images with all specified tags are selected." [ECR-LP-PROPS]
- 5.17 countType now has FOUR values, from the syntax template: `"countType": "imageCountMoreThan"|"sinceImagePushed"|"sinceImagePulled"|"sinceImageTransitioned"` [ECR-LP-EXAMPLES]
- 5.18 imageCountMoreThan. Q: "images are sorted from youngest to oldest based on pushed_at_time and then all images greater than the specified count are expired or archived" [ECR-LP]
- 5.19 countUnit. Q: "Specify a count unit of days to indicate that as the unit of time" [ECR-LP-PROPS]. It is only allowed with the time-based count types. Q: "an error will occur if you specify a count unit when countType is any other value" [ECR-LP-PROPS]
- 5.20 countNumber. Q: "Acceptable values are positive integers (0 is not an accepted value)." [ECR-LP-PROPS]
- 5.21 NEW action type. Q: "The supported values are expire (to delete images) and transition (to move images to archive storage)." [ECR-LP-PROPS]
- 5.22 NEW fields: selection `storageClass` ("standard"|"archive") and action `targetStorageClass`. Q: "archive is the only supported value." [ECR-LP-PROPS]
- 5.23 Archive minimum. Q: "Archived images have a minimum storage duration of 90 days." [ECR-LP-EXAMPLES]
- 5.24 Preview feature. Q: "You can use a lifecycle policy preview to see the impact of a lifecycle policy on an image repository before you apply it." [ECR-LP-PREVIEW]
- 5.25 Preview is best practice. Q: "It is considered best practice to do a preview before applying a lifecycle policy to a repository." [ECR-LP-PREVIEW]
- 5.26 Audit trail. Q: "this action is captured as an event in AWS CloudTrail" [ECR-LP]
- 5.27 Official example, copied verbatim. Page heading "Filtering on image count"; page sentence Q: "a policy that keeps only one untagged image and expires all others" [ECR-LP-EXAMPLES]

```json
{
    "rules": [
        {
            "rulePriority": 1,
            "description": "Keep only one untagged image, expire all others",
            "selection": {
                "tagStatus": "untagged",
                "countType": "imageCountMoreThan",
                "countNumber": 1
            },
            "action": {
                "type": "expire"
            }
        }
    ]
}
```

### 6. ECR VPC endpoints
- 6.1 What they buy you. Q: "You don't need an internet gateway, a NAT device, or a virtual private gateway." [ECR-VPCE]
- 6.2 `com.amazonaws.region.ecr.dkr`. Q: "This endpoint is used for the Docker Registry APIs. Docker client commands such as push and pull use this endpoint." [ECR-VPCE]
- 6.3 `com.amazonaws.region.ecr.api`. Q: "This endpoint is used for calls to the Amazon ECR API. API actions such as DescribeImages and CreateRepository go to this endpoint." [ECR-VPCE]
- 6.4 Private DNS on the dkr endpoint. Q: "When you create this endpoint, you must enable a private DNS hostname." [ECR-VPCE]
- 6.5 The S3 statement, exact. Q: "The gateway endpoint is required because Amazon ECR uses Amazon S3 to store your image layers." [ECR-VPCE]
- 6.6 The sentence before it, exact. Q: "For your Amazon ECS tasks to pull private images from Amazon ECR, you must create a gateway endpoint for Amazon S3." [ECR-VPCE]
- 6.7 Why both are needed. Q: "they must access Amazon ECR to get the image manifest and then Amazon S3 to download the actual image layers" [ECR-VPCE]
- 6.8 S3 gateway endpoint service name on the page: `com.amazonaws.region.s3`; layer bucket ARN on the page: `arn:aws:s3:::prod-region-starport-layer-bucket/*` [ECR-VPCE]
- 6.9 EC2 launch type. Q: "Amazon ECS tasks hosted on Amazon EC2 instances require both Amazon ECR endpoints and the Amazon S3 gateway endpoint." [ECR-VPCE]
- 6.10 Fargate 1.4.0 or later. Q: "Amazon ECS tasks hosted on Fargate using platform version 1.4.0 or later require both Amazon ECR VPC endpoints and the Amazon S3 gateway endpoints." [ECR-VPCE]
- 6.11 Fargate 1.3.0 or earlier. Q: "only require the com.amazonaws.region.ecr.dkr Amazon ECR VPC endpoint and the Amazon S3 gateway endpoints" [ECR-VPCE]
- 6.12 CloudWatch Logs endpoint for awslogs: Fargate tasks in a VPC without an internet gateway that use the awslogs driver. Q: "require that you create the com.amazonaws.region.logs interface VPC endpoint for CloudWatch Logs" [ECR-VPCE]
- 6.13 Security group rule. Q: "The security group attached to the VPC endpoint must allow incoming connections on port 443 from the private subnet of the VPC." [ECR-VPCE]

### 7. Repository policies vs IAM policies, and pull permissions
- 7.1 The one-quote comparison. Q: "repository policies are a subset of IAM policies that are scoped for, and specifically used for, controlling access to individual Amazon ECR repositories." [ECR-REPOPOL]
- 7.2 How the two combine. Q: "A user or role only needs to be allowed permission for an action through either a repository policy or an IAM policy" [ECR-REPOPOL]
- 7.3 Default access. Q: "By default, only the AWS account that created the repository has access to the repository." [ECR-REPOPOL]
- 7.4 GetAuthorizationToken must come from IAM. Q: "Amazon ECR requires that users have permission to make calls to the ecr:GetAuthorizationToken API through an IAM policy" [ECR-REPOPOL]
- 7.5 The four pull actions, as printed in the ECS task execution role example policy: `"ecr:GetAuthorizationToken"` (Resource `*`) and `"ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"` (scoped to the repository ARN). [ECS-EXEC-ROLE]
- 7.6 Framing sentence for 7.5. Q: "The following permissions are required when you need to pull container images from Amazon ECR private repositories." [ECS-EXEC-ROLE]
- 7.7 Note: the ECR VPC endpoint "AllowPull" example lists only three actions (`ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer`, `ecr:GetAuthorizationToken`), without BatchCheckLayerAvailability. [ECR-VPCE]

### Part B - Amazon CloudWatch

### 8. Log groups, log streams, retention
- 8.1 Log stream. Q: "A log stream is a sequence of log events that share the same source." [CWL-CONCEPTS]
- 8.2 Log group. Q: "Log groups define groups of log streams that share the same retention, monitoring, and access control settings." [CWL-CONCEPTS]
- 8.3 Membership. Q: "Each log stream has to belong to one log group." [CWL-CONCEPTS]
- 8.4 Log event. Q: "the timestamp of when the event occurred, and the raw event message" [CWL-CONCEPTS]
- 8.5 Default retention. Q: "By default, log data is stored in CloudWatch Logs indefinitely." [CWL-GROUPS]. The console label for this is "Never Expire". [CWL-GROUPS]
- 8.6 Allowed retention values (days). Q: "Possible values are: 1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365" and Q: "400, 545, 731, 1096, 1827, 2192, 2557, 2922, 3288, and 3653." [CWL-API-RETENTION]
- 8.7 Back to never expire. Q: "To set a log group so that its log events do not expire, use DeleteRetentionPolicy." [CWL-API-RETENTION]
- 8.8 Deletion is not instant. Q: "It typically takes up to 72 hours after that before log events are deleted, but in rare situations might take longer." [CWL-API-RETENTION]
- 8.9 NEW naming: the lower-cost log class is now "Essentials". Q: "The Essentials log class (formerly Infrequent Access) is a lower-cost option for logs that you access less frequently." [CWL-CONCEPTS]
- 8.10 NEW: account-level retention policies exist and override the per-group setting. Q: "Account-level retention policies created with PutAccountPolicy override the retention that you set with PutRetentionPolicy." [CWL-API-RETENTION]

### 9. Metrics
- 9.1 Namespace. Q: "A namespace is a container for CloudWatch metrics." [CW-CONCEPTS]
- 9.2 Metric. Q: "A metric represents a time-ordered set of data points that are published to CloudWatch." [CW-CONCEPTS]
- 9.3 Identity of a metric. Q: "Metrics are uniquely defined by a name, a namespace, and zero or more dimensions." [CW-CONCEPTS]
- 9.4 Dimension. Q: "A dimension is a name/value pair that is part of the identity of a metric." Also Q: "You can assign up to 30 dimensions to a metric." [CW-CONCEPTS]
- 9.5 Standard resolution. Q: "Standard resolution, with data having a one-minute granularity" [CW-CONCEPTS]
- 9.6 High resolution. Q: "High resolution, with data at a granularity of one second" [CW-CONCEPTS]
- 9.7 AWS service default. Q: "Metrics produced by AWS services are standard resolution by default." [CW-CONCEPTS]
- 9.8 Retention, sub-minute. Q: "Data points with a period of less than 60 seconds are available for 3 hours." [CW-CONCEPTS]
- 9.9 Retention, 1 minute. Q: "Data points with a period of 60 seconds (1 minute) are available for 15 days" [CW-CONCEPTS]
- 9.10 Retention, 5 minutes. Q: "Data points with a period of 300 seconds (5 minutes) are available for 63 days" [CW-CONCEPTS]
- 9.11 Retention, 1 hour. Q: "Data points with a period of 3600 seconds (1 hour) are available for 455 days (15 months)" [CW-CONCEPTS]
- 9.12 Metrics are regional and cannot be deleted. Q: "Metrics cannot be deleted, but they automatically expire after 15 months if no new data is published to them." [CW-CONCEPTS]

### 10. Alarms
- 10.1 OK. Q: "OK - The metric or expression is within the defined threshold." [CW-ALARM-EVAL]
- 10.2 ALARM. Q: "ALARM - The metric or expression is outside of the defined threshold." [CW-ALARM-EVAL]
- 10.3 INSUFFICIENT_DATA. Definition for INSUFFICIENT_DATA. Q: "The alarm has just started, the metric is not available, or not enough data is available for the metric to determine the alarm state." [CW-ALARM-EVAL]
- 10.4 Period. Q: "Period is the length of time to use to evaluate the metric or expression to create each individual data point for an alarm." [CW-ALARM-EVAL]
- 10.5 Evaluation Periods. Q: "Evaluation Periods is the number of the most recent periods, or data points, to evaluate when determining alarm state." [CW-ALARM-EVAL]
- 10.6 Datapoints to Alarm. Q: "the number of data points within the Evaluation Periods that must be breaching to cause the alarm to go to the ALARM state" [CW-ALARM-EVAL]
- 10.7 M out of N. Q: "you're setting an "M out of N" alarm. Datapoints to Alarm is ("M") and Evaluation Periods is ("N")." [CW-ALARM-EVAL]
- 10.8 Breaching points need not be consecutive. Q: "The breaching data points don't have to be consecutive" [CW-ALARM-EVAL]
- 10.9 Missing data, notBreaching. Q: "notBreaching - Missing data points are treated as "good" and within the threshold" [CW-ALARM-MISSING]
- 10.10 Missing data, breaching. Q: "breaching - Missing data points are treated as "bad" and breaching the threshold" [CW-ALARM-MISSING]
- 10.11 Missing data, ignore. Q: "ignore - The current alarm state is maintained" [CW-ALARM-MISSING]
- 10.12 Missing data, missing. Q: "missing - If all data points in the alarm evaluation range are missing, the alarm transitions to INSUFFICIENT_DATA." [CW-ALARM-MISSING]
- 10.13 The default. Q: "The default behavior is missing." [CW-ALARM-MISSING]
- 10.14 Actions fire on state change. Q: "An alarm invokes actions only when the alarm changes state." [CW-ALARMS]
- 10.15 The exception. Q: "the alarm continues to invoke the action once per minute that the alarm remains in the new state" (Auto Scaling actions only) [CW-ALARMS]
- 10.16 SNS as an action. Q: "The action can be sending a notification to an Amazon SNS topic" [CW-ALARMS]
- 10.17 Composite alarm. Q: "Composite alarms are alarms that determine their state by monitoring the states of other alarms." [CW-COMPOSITE]
- 10.18 NEW state value seen in the doc: IN_WARM_UP. Q: "The alarm remains in INSUFFICIENT_DATA and does not perform alarm actions until the warm-up period ends." [CW-ALARM-EVAL]. The three core states are still OK, ALARM, INSUFFICIENT_DATA.

### 11. Metric filters
- 11.1 Logs into metrics. Q: "CloudWatch Logs uses these metric filters to turn log data into numerical CloudWatch metrics that you can graph or set an alarm on." [CWL-METRIC-FILTER]
- 11.2 Scope. Q: "Metric filters are assigned to log groups, and all of the filters assigned to a log group are applied to their log streams." [CWL-CONCEPTS]

### 12. Amazon SNS email confirmation
- 12.1 Confirm first. Q: "You must confirm the subscription before the email address can start to receive messages." [SNS-EMAIL]
- 12.2 How. Q: "Check your email inbox and choose Confirm subscription in the email from Amazon SNS." [SNS-EMAIL]
- 12.3 Unconfirmed subscriptions expire. Q: "Amazon SNS deletes all other unconfirmed subscriptions after 48 hours." [SNS-EMAIL]

### 13. VPC Flow Logs
- 13.1 What they capture. Q: "enables you to capture information about the IP traffic going to and from network interfaces in your VPC" [VPC-FLOW]
- 13.2 Destinations. Q: "Flow log data can be published to the following locations: Amazon CloudWatch Logs, Amazon S3, or Amazon Data Firehose." [VPC-FLOW]
- 13.3 ACCEPT. Q: "ACCEPT - The traffic was accepted." [VPC-FLOW-RECORDS]
- 13.4 REJECT. Q: "REJECT - The traffic was rejected. For example, the traffic was not allowed by the security groups or network ACLs" [VPC-FLOW-RECORDS]
- 13.5 No performance impact. Q: "Flow log data is collected outside of the path of your network traffic, and therefore does not affect network throughput or latency." [VPC-FLOW]

### 14. CloudWatch Logs pricing (page read 2026-11-29)
- 14.1 The main price TABLE is script-rendered. In the downloaded page the cells are unresolved placeholders (for example `{priceOf!cloudwatch/cloudwatch!...} per GB/month`), so the table rates were NOT read. See NOT READ AT SOURCE.
- 14.2 The worked examples lower on the same page are plain text and readable. Their basis. Q: "Pricing values displayed here are based on US East (N. Virginia) AWS Regions." [CW-PRICING]
- 14.3 Ingestion rate used in the examples (Standard class). Q: "$0.50 per GB of ingested logs" [CW-PRICING]. Also Q: "Charges for log data ingestion (5 to 30 GB) = $0.50 * 25 = $12.50" [CW-PRICING]
- 14.4 Storage (archive) rate used in the examples. Q: "Charges for 5 GB to 6 GB = $0.03 * 1 GB = $0.03" [CW-PRICING]. The example applies it to compressed data. Q: "Monthly archived log charges (assume log data compresses to 6 GB)" [CW-PRICING]
- 14.5 Infrequent Access ingestion rate used in one example. Q: "Charges for log data ingestion (5 to 30 GB) = $0.25 * 25 = $6.25" [CW-PRICING]
- 14.6 Free tier for logs. Q: "5 GB Data (ingestion, archive storage, and data scanned by Logs Insights queries)" [CW-PRICING]
- 14.7 Teaching caution: 14.3 to 14.5 are example arithmetic on the pricing page, not the rate table. Say "the AWS pricing page examples use $0.50 per GB ingestion and $0.03 per GB storage for N. Virginia" and send learners to the live table.

### NOT READ AT SOURCE
- CloudWatch pricing rate table for us-east-1 (per-GB ingestion and per-GB-month storage cells). Tried: direct download of https://aws.amazon.com/cloudwatch/pricing/ ; the cells are JavaScript placeholders. Only the worked-example figures in section 14 were read.
- "Basic scanning changed from Clair to AWS native". Tried: image-scanning.html, image-scanning-basic.html, image-scanning-enhanced.html; none contains the word Clair. Only "AWS native technology" (4.1) and "new version" of basic scanning (4.9) are confirmed.
- A full docker pull-by-digest command line. Tried: docker-pull-ecr-image.html; it gives the name format (2.3) and a by-tag command only.
- A sentence that says in words "a tag is mutable, a digest is immutable". Not found on the pages read; 2.1 and 2.2 are the closest source statements.
- A single ECR user guide sentence listing all four pull actions together. Tried: repository-policies.html, repository-policy-examples.html, security_iam_id-based-policy-examples.html, vpc-endpoints.html. The four appear together only in the ECS task execution role example policy (7.5).
- The exact sentence "alarm actions are tied to state transitions". The source wording is 10.14.

### Citation appendix (all read 2026-11-29)
- [ECR-WHAT] https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html - What is Amazon Elastic Container Registry? - read 2026-11-29
- [ECR-CONCEPTS] https://docs.aws.amazon.com/AmazonECR/latest/userguide/concept-and-components.html - Concepts and components of Amazon ECR - read 2026-11-29
- [ECR-REGISTRY] https://docs.aws.amazon.com/AmazonECR/latest/userguide/Registries.html - Amazon ECR private registry - read 2026-11-29
- [ECR-AUTH] https://docs.aws.amazon.com/AmazonECR/latest/userguide/registry_auth.html - Private registry authentication in Amazon ECR - read 2026-11-29
- [ECR-PULL] https://docs.aws.amazon.com/AmazonECR/latest/userguide/docker-pull-ecr-image.html - Pulling an image to your local environment from an Amazon ECR private repository - read 2026-11-29
- [ECR-IMMUT] https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-tag-mutability.html - Preventing image tags from being overwritten in Amazon ECR - read 2026-11-29
- [ECR-API-CREATEREPO] https://docs.aws.amazon.com/AmazonECR/latest/APIReference/API_CreateRepository.html - CreateRepository (ECR API Reference) - read 2026-11-29
- [ECR-API-IMAGEID] https://docs.aws.amazon.com/AmazonECR/latest/APIReference/API_ImageIdentifier.html - ImageIdentifier (ECR API Reference) - read 2026-11-29
- [ECR-SCAN] https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning.html - Scan images for software vulnerabilities in Amazon ECR - read 2026-11-29
- [ECR-SCAN-BASIC] https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning-basic.html - Scan images for OS vulnerabilities in Amazon ECR - read 2026-11-29
- [ECR-SCAN-ENH] https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning-enhanced.html - Scan images for OS and programming language package vulnerabilities in Amazon ECR - read 2026-11-29
- [ECR-SCAN-FINDINGS] https://docs.aws.amazon.com/AmazonECR/latest/userguide/describe-scan-findings.html - Retrieving the findings for basic scans in Amazon ECR - read 2026-11-29
- [ECR-API-FINDING] https://docs.aws.amazon.com/AmazonECR/latest/APIReference/API_ImageScanFinding.html - ImageScanFinding (ECR API Reference) - read 2026-11-29
- [ECR-LP] https://docs.aws.amazon.com/AmazonECR/latest/userguide/LifecyclePolicies.html - Automate the cleanup of images by using lifecycle policies in Amazon ECR - read 2026-11-29
- [ECR-LP-PROPS] https://docs.aws.amazon.com/AmazonECR/latest/userguide/lifecycle_policy_parameters.html - Lifecycle policy properties in Amazon ECR - read 2026-11-29
- [ECR-LP-EXAMPLES] https://docs.aws.amazon.com/AmazonECR/latest/userguide/lifecycle_policy_examples.html - Examples of lifecycle policies in Amazon ECR - read 2026-11-29
- [ECR-LP-PREVIEW] https://docs.aws.amazon.com/AmazonECR/latest/userguide/lpp_creation.html - Creating a lifecycle policy preview in Amazon ECR - read 2026-11-29
- [ECR-VPCE] https://docs.aws.amazon.com/AmazonECR/latest/userguide/vpc-endpoints.html - Amazon ECR interface VPC endpoints (AWS PrivateLink) - read 2026-11-29
- [ECR-REPOPOL] https://docs.aws.amazon.com/AmazonECR/latest/userguide/repository-policies.html - Private repository policies in Amazon ECR - read 2026-11-29
- [ECS-EXEC-ROLE] https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_execution_IAM_role.html - Amazon ECS task execution IAM role - read 2026-11-29
- [CWL-CONCEPTS] https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatchLogsConcepts.html - Amazon CloudWatch Logs concepts - read 2026-11-29
- [CWL-GROUPS] https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Working-with-log-groups-and-streams.html - Working with log groups and log streams - read 2026-11-29
- [CWL-API-RETENTION] https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_PutRetentionPolicy.html - PutRetentionPolicy (CloudWatch Logs API Reference) - read 2026-11-29
- [CWL-METRIC-FILTER] https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/MonitoringLogData.html - Creating metrics from log events using filters - read 2026-11-29
- [CW-CONCEPTS] https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html - Metrics concepts - read 2026-11-29
- [CW-ALARMS] https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/AlarmThatSendsEmail.html - Using Amazon CloudWatch alarms - read 2026-11-29
- [CW-ALARM-EVAL] https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-evaluation.html - Alarm evaluation - read 2026-11-29
- [CW-ALARM-MISSING] https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarms-and-missing-data.html - Configuring how CloudWatch alarms treat missing data - read 2026-11-29
- [CW-COMPOSITE] https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-combining.html - Composite alarms - read 2026-11-29
- [SNS-EMAIL] https://docs.aws.amazon.com/sns/latest/dg/sns-email-notifications.html - Amazon SNS email subscription setup and management - read 2026-11-29
- [VPC-FLOW] https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html - Logging IP traffic using VPC Flow Logs - read 2026-11-29
- [VPC-FLOW-RECORDS] https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html - Flow log records - read 2026-11-29
- [CW-PRICING] https://aws.amazon.com/cloudwatch/pricing/ - Amazon CloudWatch Pricing - read 2026-11-29 (rate table unreadable, examples readable)

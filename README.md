# ◈ RepoPilot

A read-only triage inbox for public GitHub projects. Check why reports match before you ask a contributor for more information.

**[Download the standalone dashboard](https://raw.githubusercontent.com/lakshya716/RepoPilot/main/index.html)** — save the file as index.html and open it locally. Or clone this repository and open index.html. No installation, token or AI account required.

1. Explore the fictional demo. Enter a public owner/repository and select **Analyze repository**.
2. Filter for missing details or related reports. Follow issue links to verify a match. Closed matches can indicate regressions.
3. Accept or reject the suggestion locally. Reset reverses a decision. Edits on GitHub invalidate old decisions on the next scan.
4. Export JSON to capture the full sample, including closed issues, report text and decisions. Keep exports private.

## Terminal and self-hosting

Use Node 24. No dependencies.

    node --test test.mjs
    node cli.mjs nodejs/node > triage.json
    docker build -t repopilot .
    docker run --rm -p 127.0.0.1:8080:80 repopilot

Open http://localhost:8080 for Docker. The CLI optionally reads GITHUB_TOKEN for GitHub API access. Use only read access to issues and metadata. The browser uses anonymous GitHub requests. Local storage availability varies for file URLs.

## How matches work

Title rules take precedence over body rules. Only matching repository labels are proposed. For bugs, simple patterns check for steps, environment and expected behavior. Related reports share at least two distinct terms and 24% Jaccard overlap across titles and the first 500 body characters. Scores are lexical overlap, not probabilities. Common templates can cause false matches.

Each scan samples up to 300 recent issues and PRs combined, skips PRs and reads up to 300 labels. Only lower issue numbers qualify as prior evidence. Text reflects current edits, so this is not a historical accuracy benchmark. English classification rules, API quotas and recent history limit coverage.

## Contributing

Add a failing example in test.mjs, edit triage.mjs, run node build.mjs and rerun tests. Submit a PR describing the changed recommendation. Use fictional reports and omit credentials. Report security concerns privately through GitHub if available.

## Roadmap

This alpha uses local rules. Planned work includes GitHub App webhook ingestion, optional model providers, historical evaluations with versioned snapshots and approval-gated GitHub actions.

Apache-2.0

# ◈ RepoPilot

**[Open the live dashboard](https://lakshya716.github.io/RepoPilot/)** · [Test runs](https://github.com/lakshya716/RepoPilot/actions)

Enter a public GitHub repository, for example `nodejs/node`. The dashboard reads public data without signing in. Review decisions never write to GitHub.

## AI analysis

A weighted nearest-neighbor classifier learns labels from earlier issue numbers in the sample. It compares token sets and weights the five closest qualifying examples by squared cosine similarity. Select a proposed label to use it as a local example for later reports. Reset clears that choice. Snapshot agreement uses current text and labels, which can change over time. It does not measure future accuracy.

**Run semantic analysis** downloads Transformers.js and MiniLM from jsDelivr and Hugging Face. The browser computes embeddings and shows up to three earlier reports above 0.65 cosine similarity. Network access and WebAssembly are required. No provider key required. Treat all suggestions as leads for human review.

## Automation

This repository automatically tries to label newly opened issues. To enable it in your project, copy [triage.yml](.github/workflows/triage.yml) to the same path and [automation.mjs](automation.mjs) and [triage.mjs](triage.mjs) to the root of the default branch. Enable GitHub Actions. No personal token needed. Disable the workflow in Actions to stop it.

Only open, unlabeled issues from non-bot accounts qualify. A title rule must match bug, documentation, enhancement or question among the first 100 existing labels. Only one label is added. No comments, closures or code changes. Remove the issues trigger to use manual runs only. In Actions → RepoPilot triage → Run workflow, select the default branch and enter an issue number. Preview is the manual default. Apply adds the label. Remove an incorrect label in GitHub. The workflow uses deterministic rules independently of the dashboard model.

## Offline demo and public issue review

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

Future work includes a multi-tenant GitHub App, versioned snapshots and shared review queues.

Apache-2.0

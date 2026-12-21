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

## Optional draft replies

Run `node brief.mjs owner/repo 123 ollama` with a local Ollama server and llama3.2 installed. Set MODEL to choose another model. Selecting openai instead requires OPENAI_API_KEY and sends the public issue title, up to 4,000 body characters and related titles to OpenAI, with usage billed to your account. Review output locally. Neither provider can post replies.

## Optional GitHub App and historical evaluation

The hosted site does not run a backend. Use this companion instead of the labeling workflow if you need persistent history. Node 24.12 or newer is recommended. Register a GitHub App for selected public repositories with Issues read access (write only for auto-labeling), subscribe to Issues, and point its webhook to your own HTTPS reverse proxy forwarding /webhook to 127.0.0.1:8787. Configure a long random WEBHOOK_SECRET on both sides. Keep keys outside the repository.

- Run `node app.mjs` for local SQLite in memory.sqlite. Default is capture only. Set APP_ID and KEY_FILE (private PEM path) and comma-separated APPLY_REPOS (exact owner/repo names) to enable new issue labeling. Install only on repositories you administer.
- For PostgreSQL, export those settings plus a random URL-safe DB_PASSWORD and run `docker compose up --build -d`. The Compose configuration requires KEY_FILE even in capture mode. Run `docker compose exec webhook node replay.mjs owner/repo` or `node replay.mjs owner/repo` with local SQLite.
- Replay compares predictions made at the first observed unlabeled snapshot to the latest captured labels. It uses earlier snapshots only. Missing events, automated labels and same-second edits can bias results. Use capture-only mode for evaluations.
- This experimental service retains public titles, bodies and labels on disk. Protect backups and purge stale data. Deletion or transfer of an issue clears the repository sample. Removal events purge listed repositories. Monitor delivery failures and redeliver manually. No durable retry queue or shared dashboard is included.

## Render trial deployment

Use render.yaml as a Blueprint for a free Docker service and internal PostgreSQL database. Free Render PostgreSQL expires after 30 days. Export history before expiry. Free web services sleep when idle and cold starts may cause missed webhook deliveries. Check GitHub App delivery logs and redeliver failures. Keep the Actions workflow as the only label writer during the trial.

Verify GET /healthz responds 200, then configure the GitHub App to send Issues events to the service URL plus /webhook using the generated WEBHOOK_SECRET. Install only on the intended public repository. No App private key is needed for capture-only mode.

## Verify automatic labeling

Inspect [a successful labeling run](https://github.com/lakshya716/RepoPilot/actions/runs/50757795421) and [its issue](https://github.com/lakshya716/RepoPilot/issues/1). For a new test, use an unlabeled issue with Documentation in its title. Expect documentation if that label exists. Check Actions → RepoPilot triage for a skipped issue, missing write permissions or disabled workflows. The GitHub App is independent of this test.

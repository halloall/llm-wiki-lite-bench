# LLM Wiki Lite

A wiki that your AI agent writes and GitHub runs. Give the agent articles, papers and notes. It turns them into linked pages, and GitHub Actions publishes them as a website with search and a knowledge graph.

There is nothing to install, no server, and no API key to set up.

**[See the example site](https://halloall.github.io/llm-wiki-lite/)**

## Start

1. Click **Use this template > Create a new repository**.
2. Send your agent this message, with your own link:

   > Set up my wiki: https://github.com/YOU/YOUR-WIKI. Follow AGENTS.md.

The agent asks what the wiki is for and whether you want a website, then does the rest. It needs permission to push to the repo, as Claude Code, Codex and similar agents can have.

If it can't turn on the website for you, choose **Settings > Pages > Source: GitHub Actions**, then run the **Wiki** workflow from the Actions tab.

> [!IMPORTANT]
> The website is public, even when the repo is private. A public repo also exposes everything in `raw/`, so don't put private or copyrighted files there. GitHub Pages for private repos needs a paid plan. Without the website, everything else still works.

## Use

- **Add a source:** send your agent a link or file, or upload files to `raw/` yourself and say "ingest the new sources".
- **Ask:** "What does the wiki say about X?"
- **Tidy up:** "Maintain the wiki."
- **Set rules:** "Always write short pages." Your agent keeps your rules in `purpose.md`.
- **Update:** "Replace `.github/` and `AGENTS.md` with the latest from github.com/halloall/llm-wiki-lite."

If your agent opens a pull request, merge it. The index, and the website if you have one, update after the merge.

## How it works

| Your agent | GitHub Actions, on every push |
|---|---|
| Reads sources | Converts PDF, Word, PowerPoint, Excel, EPUB and HTML to text |
| Writes and links pages | Updates the [index](wiki/index.md) |
| Answers questions | Lists waiting sources, broken links and gaps in the [to-do list](wiki/todo.md) |
| Works through the to-do list | Builds the graph and website |

Your content is plain Markdown in `raw/` and `wiki/`. Your agent follows [AGENTS.md](AGENTS.md). Put your own rules in [purpose.md](purpose.md) instead, because updates replace `AGENTS.md`. The machinery is in `.github/`.

## Credits

This is a lightweight derivative of **[LLM Wiki](https://github.com/nashsu/llm_wiki)** by [nash_su](https://x.com/nash_su) (Yong Su), a full desktop app with chat, semantic search, deep research and a web clipper. Use it if you want those. The pattern comes from Andrej Karpathy's [llm-wiki.md](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f).

**Changes from the original (December 2026):** the app was replaced by agent instructions, one Python script and a GitHub Actions workflow. The page structure, ingest rules, relevance scoring, clusters, graph insights and link checks were adapted from LLM Wiki v0.6.13.

## License

[GPL-3.0](LICENSE), like the original. LLM Wiki is Copyright (C) 2024-2026 Yong Su.
x

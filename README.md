# LitRelay — AI Research Assistant for Chrome

> Stop reading papers that don't matter. LitRelay scores academic papers for credibility and gives you a read/skip verdict in seconds.

A free Chrome extension that lives in your browser's side panel. Open any academic paper and instantly get a summary, credibility score, citation, or a blunt read/skip verdict — powered by free AI providers.

## Features

- 🎯 **Read / Skim / Skip verdict** — one decisive sentence per paper
- ⚡ **Credibility score** — color-coded methodology audit with a visual bar
- ⚡ **Batch Score on Scholar** — score all 10 results at once, re-ranked automatically
- 📝 **Plain-English summary** — core problem, method, findings, significance
- 🔖 **Citation formatting** — APA, IEEE, Harvard, or custom template
- 🔬 **Research Gap Finder** — AI finds what your saved papers leave unanswered
- ⚖️ **Paper comparison** — pin 2 papers, get a full side-by-side AI breakdown
- 🔬 **Insights chat** — ask questions across your entire saved library
- ✏️ **Paper notes** — annotate papers, auto-saved locally
- 🔗 **Drop any URL** — drag a paper link to add it to your library
- 🔥 **Reading streak & stats** — daily habit tracker
- ↓ **BibTeX & CSV export** — Zotero-ready in two clicks

## Supported sites

arXiv · PubMed · Google Scholar · Nature · IEEE Xplore · Springer · ACM Digital Library · bioRxiv · medRxiv · Semantic Scholar · ResearchGate

## Free AI providers (automatic failover)

| Provider | Free tier |
|---|---|
| Google Gemini | 1,500 req/day |
| Groq | Generous free tier |
| Cerebras | Free tier |
| OpenRouter | Free tier |
| GitHub Models | Free with GitHub account |
| HuggingFace | Free open models |

LitRelay tries each provider in order. If one is rate-limited, it moves to the next automatically.

## Installation

### From Chrome Web Store
[Add to Chrome →](https://chrome.google.com/webstore/detail/litrelay) *(coming soon)*

### Load unpacked (developer mode)
1. Clone this repo
2. Open `chrome://extensions`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked** → select the `litrelay-extension/` folder
5. Click the LitRelay icon in your toolbar

## Setup (2 minutes)

1. Get a free Gemini API key at [aistudio.google.com](https://aistudio.google.com) — 1,500 requests/day, no credit card
2. Click the ⚙️ Settings button in LitRelay
3. Paste your key and click **Save Settings**
4. Navigate to any paper on a supported site

## Project structure

```
litrelay-extension/
├── manifest.json          # Extension config (MV3)
├── background.js          # Service worker — AI tasks, storage, tab management
├── content.js             # Content script — paper metadata extraction
├── sidepanel.html/js      # Main side panel UI
├── dashboard.html/js      # Library + Citations + Insights dashboard
├── options.html/js        # Settings page
├── api/
│   ├── failover.js        # Multi-provider AI routing with circuit breaker
│   ├── tasks.js           # Prompt builders for each task type
│   └── memory.js          # Conversation context management
├── config/
│   └── storage.js         # All chrome.storage read/write helpers
├── utils/
│   └── citations.js       # Citation formatters (APA, IEEE, Harvard, custom)
└── assets/                # Extension icons
```

## Privacy

LitRelay has no server. All data is stored locally using `chrome.storage.local`. Paper content is only sent directly from your browser to the AI provider you configured — we never see it.

[Full privacy policy →](https://zaheer2801.github.io/LitRelay/privacy-policy.html)

## Contributing

Pull requests welcome. Open an issue first for large changes.

## License

MIT

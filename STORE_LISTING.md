# Chrome Web Store Listing — LitRelay

## Name
LitRelay

## Short description (132 chars max)
AI research assistant — summarize, score & cite papers on arXiv, PubMed, Scholar, Nature, IEEE. Free. No subscription.

## Category
Productivity

## Language
English

---

## Full description (paste into Chrome Web Store "Detailed description" field)

**Stop wasting hours reading papers that aren't relevant.**

LitRelay is a free AI-powered research assistant that lives in your browser's side panel. Open any academic paper and get an instant summary, credibility score, citation, or read/skip verdict — in seconds.

**Works on 10 sites out of the box:**
arXiv · PubMed · Google Scholar · Nature · IEEE Xplore · Springer · ACM Digital Library · bioRxiv · medrXiv · Semantic Scholar · ResearchGate

---

### Core features

🎯 **Read / Skim / Skip verdict**
One button. One decisive sentence. "Skip — weak methodology, small sample, not relevant to your scope." Know in 3 seconds whether a paper is worth your time.

⚡ **Credibility score with visual bar**
Automatic methodology audit. Key terms like Strong, Weak, Unknown, Randomized, Insufficient are color-coded in every response. A credibility bar summarizes the overall quality at a glance.

⚡ **Batch Score on Google Scholar**
Score all 10 results on a Scholar page at once with a single click. Results re-rank themselves Strong → Moderate → Weak automatically. Find the best paper in 30 seconds.

📝 **Plain-English summary**
What problem did they solve? How? What did they find? Why does it matter? Five clear sentences.

🔖 **Citation formatting**
APA 7th, IEEE, Harvard, or your own custom template. One click copies and saves to your citations library. Export as BibTeX (.bib) or CSV.

🔬 **Research Gap Finder**
Save a few papers, then ask LitRelay what questions your library leaves unanswered. Unique feature that helps with literature reviews.

⚖️ **Side-by-side paper comparison**
Pin any 2 papers from your library. Get a structured breakdown: methodology, sample size, key findings, limitations, and which paper is stronger.

🔬 **Insights — Library Chat**
Chat with your entire saved library at once. "Which paper has the strongest RCT?" · "Write a lit review intro for my AI papers" · "Which findings contradict each other?"

✏️ **Paper notes**
Annotate each paper in your library. Notes auto-save and are always there when you return.

🔗 **Drop any URL**
Drag and drop a paper link into the panel. LitRelay fetches and saves it to your library automatically — even if you're not on a supported site.

🔥 **Reading streak & stats**
Track papers analyzed today, your day streak, and total analyzed. Small gamification that makes daily reading a habit.

---

### Completely free — 6 AI providers with automatic failover

LitRelay uses your own free API keys. Add one key from any provider and it works. If one provider is slow or rate-limited, LitRelay tries the next one automatically.

- **Google Gemini** — 1,500 requests/day free (get key at aistudio.google.com, 2 min setup)
- **Groq** — fast inference, generous free tier
- **Cerebras** — ultra-fast, free tier
- **OpenRouter** — multiple models, free tier
- **GitHub Models** — GPT-4o access, free with GitHub account
- **HuggingFace** — open models, free

---

### Privacy

LitRelay has no server. Everything is stored locally on your device using Chrome's built-in storage. Paper data is only sent to the AI provider you configured, directly from your browser. We collect nothing. See our full privacy policy at: https://zshaik2801.github.io/litrelay/privacy-policy.html

---

### Keyboard shortcuts (in the side panel)

- **N** or **→** — next Scholar result
- **P** or **←** — previous Scholar result

---

## Screenshots needed (1280×800 or 640×400, PNG)

1. Side panel open on an arXiv paper showing the Credibility Score bar with colored keywords
2. Google Scholar page with "Analyze" buttons injected + collapsed side panel showing "3 of 10 · scholar.google.com"
3. Side panel showing a "🎯 Read?" verdict response
4. Dashboard → Library tab showing the stats row + paper grid with notes open
5. Dashboard → Insights tab showing a library chat conversation

## Promotional tile (440×280 PNG)
Text: "LitRelay" large, tagline "Read smarter. Score papers in seconds." Blue gradient background.

## Small tile (96×96 PNG)
Extension icon (the relay/signal icon from assets/icon-128.svg)

---

## Permissions justification (for review)

If Google asks you to justify permissions:

- **storage** — saves your paper library, citations, notes, and API keys locally on your device
- **activeTab** — reads the current paper page to extract title, authors, abstract
- **scripting** — injects the content script that reads paper metadata from the DOM
- **sidePanel** — displays the LitRelay panel next to the browser
- **tabs** — detects when you navigate to a new paper so the panel auto-refreshes
- **Host access to all URLs** — required only for the "Drop a URL" feature: when you drag a paper link into the panel, the extension opens it in a hidden background tab to extract metadata, then immediately closes the tab. The extension does NOT monitor general browsing, does NOT read page content passively, and does NOT send browsing data anywhere.

---

## Launch checklist

- [ ] Chrome developer account created (https://chrome.google.com/webstore/devconsole) — $5 one-time fee
- [ ] Privacy policy hosted at a public URL (push index.html + privacy-policy.html to GitHub Pages)
- [ ] 5 screenshots prepared (1280×800 PNG)
- [ ] Promotional tile prepared (440×280 PNG)
- [ ] Extension zip built: `./build.sh`
- [ ] Zip uploaded to developer console
- [ ] Store listing filled in (use text above)
- [ ] Privacy policy URL entered
- [ ] Permissions justified
- [ ] Submitted for review

## After approval — spread the word

- [ ] Post to r/MachineLearning, r/GradSchool, r/PhD, r/AcademicPhilosophy, r/biology, r/medicine
- [ ] Product Hunt launch (schedule for Tuesday–Thursday 12:01am PT)
- [ ] Tweet with a screen recording of Batch Score on Scholar
- [ ] Post in academic Discord servers
- [ ] Email your university research mailing list

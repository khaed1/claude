# Prompt for the next session: competitor marketing research and an AegisVault marketing plan

Copy everything below the line into a new session that has the `khaed1/claude` repository attached. Attach `khaed1/aegisvault` as well if you want the session to re-read the product docs.

---

You are doing competitor marketing research and building a marketing plan for **AegisVault**, a privacy-first, local-first iOS vault for photos, videos, files, and audio. It is still pre-launch; only the architecture and product docs exist.

## Read first

1. `research/aegisvault-market/REVIEW.md` in the `khaed1/claude` repo, on the `main` branch. It summarises earlier work: a market pain analysis of 1,429 App Store reviews across 18 competing vault apps, and an architecture review of AegisVault. Its section 3 lists marketing constraints you must respect.
2. The two visual reports in `research/aegisvault-market/reports/`.
3. The raw data in `research/aegisvault-market/data/`. `competitors_all.json` holds app IDs and rating counts; `comp_reviews.json` holds the reviews.
4. If `khaed1/aegisvault` is attached, read `README.md`, `docs/product/PRODUCT_VISION_AND_PRINCIPLES.md`, `docs/roadmap/ROADMAP.md`, and both `docs/decisions/PRODUCT_DECISIONS_*.md` files.

## Part 1: competitor marketing research

Cover at least the 8 largest competitors: Private Photo Vault, Keepsafe, Privault, SPV Secret Photo Vault, Secret Photo Album SA, Safe Lock, Hide it Pro, KYMS. Add Photo Vault – Vaultaire as a newer entrant. Add others if they show up as significant. For each, research:

1. **Website:** whether one exists, its positioning and messaging, pricing communication, trust signals, and the call to action that leads to the App Store.
2. **SEO and content:**
   - Whether they run a blog or articles.
   - Publishing cadence (articles per day or week), estimated from sitemaps (`/sitemap.xml`), blog archives, dated posts, or the Wayback Machine.
   - Their main target keywords and topics.
   - Any visible backlink or authority signals.
3. **Paid ads:**
   - Which platforms they use. Check public ad libraries: Meta Ad Library, Google Ads Transparency Center, TikTok Creative Center / Top Ads, and Apple Search Ads where it can be inferred.
   - Ad creatives, angles, and how long ads have been running.
   - Conversion rates are almost never public. Do not invent them. Report industry benchmarks with sources, such as App Store page conversion rates for the Photo & Video and Utilities categories and typical Apple Search Ads conversion rates, and label them clearly as benchmarks, not competitor data.
4. **Influencer and creator marketing:**
   - Whether they sponsor creators, on which platforms (YouTube, TikTok, Instagram, Reddit, podcasts), what kind of creators, and with what message.
   - How this could fit AegisVault: privacy, tech, and security creators fit; creators who frame the app as "hide things from your partner/parents" do not fit our brand.
5. **ASO (App Store Optimization):**
   - App name and subtitle keywords.
   - Screenshot messaging.
   - Preview videos.
   - Rating prompts.
   - Localization across storefronts.
   - In-App Events and Custom Product Pages, if visible.
   - Category choice.
6. **Other channels:** Reddit and community presence, PR and press coverage, product launches (Product Hunt and similar), referral programs, cross-promotion, email, review-response strategy, App Store featuring, and anything else you find.

### Research rules

- Use only public sources. Respect robots.txt and rate limits.
- Do not scrape behind logins or use private or undocumented API tokens. An earlier session was rightly blocked from extracting Apple's web token; don't try that.
- Cite a source URL for every factual claim about a competitor.
- Mark each claim as **observed**, **estimated** (state the method), or **unknown**.
- Third-party estimate tools (Sensor Tower, data.ai, Similarweb, Semrush, Ahrefs) may show partial free data. Say when data is unavailable rather than guessing.

## Part 2: AegisVault marketing plan

Build a plan for **pre-launch, launch, and the first 6 months after launch**. Ground it in Part 1 and in the market pain research. Hard constraints from the product docs:

- **No telemetry, analytics SDKs, or third-party ad SDKs (PD-16).** Measurement must use privacy-preserving sources: App Store Connect analytics, Apple Search Ads attribution, SKAdNetwork/AdAttributionKit, UTM-tagged campaign links to the App Store, and website analytics that are privacy-friendly and disclosed. Explain the trade-offs.
- **Honest claims only (P-PR-07).** No "unhackable", no "invisible", and no protection claims against a compromised unlocked phone.
- **Don't market coercion or decoy protection (PD-26).**
- **Lead with the gap the research found:**
  - "Your photos are always yours": no paywall on viewing, export, restore, recovery, or moving to a new phone (PD-18).
  - Never lose your library when changing phones.
  - No ads, no tracking.
  - Video that works.
- **iOS only in Phase 1.**

The plan should include:

- Positioning and messaging pillars.
- Recommended ASO setup: name, subtitle, keyword field ideas, and a screenshot storyboard.
- A content/SEO strategy: topics, cadence, and target keywords with estimated volume and difficulty where available.
- Which paid channels to use, if any, with a starter budget range and a test plan.
- An influencer approach: creator profile, platforms, budget range, and brief guidelines.
- A community and PR plan.
- A launch sequence.
- KPIs that can be measured under the no-telemetry constraint.
- A risk list, for example the reputational risk of being lumped in with "hide photos from your partner" apps.

## Deliverables

1. **The research and the plan,** published as an Artifact page (a visual report, in Arabic with English terms where natural; the product owner reads Arabic) and also saved as Markdown.
2. **Committed to the `khaed1/claude` repo on the `main` branch** under `research/aegisvault-market/marketing/`. Do **not** commit anything to `khaed1/aegisvault`.
3. **A short chat summary** of the top findings and the top 5 actions.

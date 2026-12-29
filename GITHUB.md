# GitHub repo copy-paste pack

Everything below is ready to paste into GitHub's fields. Pick, paste, done.

---

## 1 · Repo name

```
forever-my-darling
```
Alternatives: `a-garden-made-of-glass` · `her-universe` · `love-letters-app`

---

## 2 · Description (the "About" field — 350 char limit)

**Primary (recommended, 244 chars):**

```
A private little universe for one person: 15 sealed letters, 100 reasons, a glass garden, 5 working games, a naughty corner, a hidden secret room and a cinematic finale. Vanilla HTML/CSS/JS, installable PWA, phone-and-tablet only, works offline.
```

**Shorter (156 chars):**

```
An entire little universe built for one girl — letters, a garden, games and a secret room. Vanilla JS, offline-first PWA, designed for her phone.
```

**Developer-flavoured (203 chars):**

```
Interactive love letter as a single-page app: hand-written glassmorphism design system, WebAudio generative soundtrack, 5 mini-games, canvas petals, service-worker offline mode, in-browser QR encoder. No frameworks, no build step.
```

---

## 3 · Topics (paste into the Topics field, max 20)

```
love-letter  interactive  glassmorphism  vanilla-javascript  pwa  service-worker
offline-first  mobile-first  no-dependencies  canvas-animation  webaudio
responsive-design  css-only-art  romantic  gift  single-file  html5  css3
accessibility  netlify
```

---

## 4 · Website field

Paste her live link, e.g. `https://forever-my-darling.netlify.app`

---

## 5 · Social preview / pinned blurb (for a repo card or README top)

```
forever, my darling ♡
Ten rooms, fifteen letters, one hundred reasons, forty-four hearts in a jar,
five games, a secret room behind a glowing heart, and an ending that closes
the loop. Built for a phone. Works with no signal. No frameworks, no tracking,
no dependencies.
```

---

## 6 · Before you push — read this once

This repo contains **her letters, her nickname, and eventually her photographs.**

- **A public repo makes them public.** Anyone who finds it can read every letter.
- **Recommended:** keep the repo **private** and deploy with **Netlify** (free, works with
  private repos), or push to GitHub Pages only if you're happy for it to be public.
- Before pushing publicly, either replace `config.js` with the placeholder copy, or keep
  `assets/images/` at the generated stand-in artwork.

Add a `.gitignore` so your local noise never lands in the repo:

```gitignore
.DS_Store
Thumbs.db
node_modules/
*.log
.env
shots/
standalone.html
```

---

## 7 · Create and push it

```bash
cd forever-my-darling
git init
git add .
git commit -m "forever, my darling — a phone-first love letter as an app"
git branch -M main
git remote add origin https://github.com/<you>/forever-my-darling.git
git push -u origin main
```

Then: **Settings → Pages → Source: main / (root) → Save.** Your link appears in a minute.
Everything is relative, so it works from `username.github.io/forever-my-darling/` with no
config changes — the service worker, the manifest and the QR gate all follow the domain
automatically.

Deploying to Netlify instead: drag the folder onto **app.netlify.com/drop**. Same result,
private repo still allowed.

---

## 8 · Optional repo extras

**Releases:** tag it `v1.0.0` and attach `standalone.html` as a release asset — that's the
"send her the file directly" download.

**License:** the code is yours; the words are personal. If you publish it publicly, a short
custom licence reads better than MIT here:

```
Personal project. Feel free to learn from the code; please don't reuse the letters,
the photographs, or the copy — they were written for one specific person.
```

---

## 9 · One-line summary for a message or bio

> A phone-first love letter disguised as an app — ten rooms, fifteen sealed letters, five
> games, a secret room, and no way to lose.

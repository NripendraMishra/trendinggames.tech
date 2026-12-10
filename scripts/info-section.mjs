// Turns a game's text (scripts/game-info.mjs) into what build-site.mjs puts on the game page:
//   head(): CSS + a small script + FAQPage JSON-LD, to go before </head>
//   body(): the visible <section> under the game, to go before </body>
//
// Why the canvas becomes position: fixed — every game reads pointer input as e.clientX / e.clientY, which
// only matches the canvas while the canvas sits at the top-left of the viewport. A fixed canvas never moves,
// so the text scrolls up over the game and the game's input stays correct without touching game code.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = `
    <style>
      /* the game page scrolls now: the game stays fixed on screen, the text below slides over it */
      html, body { height: auto; overflow: visible; touch-action: auto; }
      html { overflow-x: hidden; scrollbar-width: none; }
      html::-webkit-scrollbar { display: none; } /* a scrollbar would cover the game's right edge */
      #game { position: fixed; inset: 0; touch-action: none; }
      .tg-info { position: relative; z-index: 1; margin-top: 100vh; margin-top: 100dvh; background: #1c1410; color: #fff3dc;
        font: 16px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; user-select: text; -webkit-user-select: text;
        border-top: 1px solid rgba(255, 243, 220, 0.1); }
      .tg-wrap { max-width: 820px; margin: 0 auto; padding: 36px 20px 40px; }
      .tg-info h1 { margin: 0 0 12px; font-size: clamp(26px, 4.4vw, 38px); line-height: 1.2; }
      .tg-info h2 { margin: 34px 0 10px; font-size: 23px; }
      .tg-info h3 { margin: 18px 0 4px; font-size: 17px; }
      .tg-info p, .tg-info li { color: rgba(255, 243, 220, 0.78); }
      .tg-info p { margin: 0 0 10px; }
      .tg-info ol, .tg-info ul:not(.tg-more) { margin: 0; padding-left: 22px; }
      .tg-info li { margin: 4px 0; }
      .tg-info a { color: #ffd36e; }
      .tg-cover { display: block; width: 100%; max-width: 640px; height: auto; aspect-ratio: 16 / 9; margin: 4px 0 16px; border-radius: 12px; }
      .tg-play { display: inline-block; margin-top: 8px; padding: 10px 24px; border-radius: 10px; background: #ffd36e;
        color: #2a1d14 !important; font-weight: 800; text-decoration: none; }
      .tg-keys { border-collapse: collapse; }
      .tg-keys td { padding: 5px 16px 5px 0; vertical-align: top; color: rgba(255, 243, 220, 0.78); }
      .tg-keys td:first-child { color: #fff3dc; font-weight: 700; white-space: nowrap; }
      .tg-more { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 14px; margin: 0; padding: 0; list-style: none; }
      .tg-more a { display: block; overflow: hidden; border: 1px solid rgba(255, 243, 220, 0.1); border-radius: 12px;
        background: #2a1f18; color: #fff3dc; font-weight: 700; font-size: 15px; text-decoration: none; }
      .tg-more a:hover, .tg-more a:focus-visible { border-color: rgba(255, 211, 110, 0.6); }
      .tg-more img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; }
      .tg-more span { display: block; padding: 8px 10px; }
      .tg-foot { margin-top: 34px; font-size: 14px; }
      .tg-foot a { display: inline-block; color: rgba(255, 243, 220, 0.66); margin-right: 16px; }
      /* phones: a swipe on the game never scrolls the page (touch-action: none), so a small button leads to the text.
         Bottom-left, raised 40px: bottom-centre holds some games' own hint line. */
      .tg-hint { display: none; position: fixed; z-index: 2; left: calc(12px + env(safe-area-inset-left, 0px));
        bottom: calc(40px + env(safe-area-inset-bottom, 0px)); padding: 7px 14px; border-radius: 999px;
        border: 1px solid rgba(255, 211, 110, 0.55); background: rgba(28, 20, 16, 0.82); color: #ffd36e;
        font: 700 14px/1.2 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; text-decoration: none; transition: opacity 0.25s; }
      @media (pointer: coarse) { .tg-hint { display: block; } }
      .tg-hint.tg-off { opacity: 0; pointer-events: none; }
      html[data-theme='horror'] .tg-hint { border-color: rgba(255, 122, 77, 0.55); background: rgba(11, 7, 8, 0.85); color: #ff7a4d; }
      html[data-theme='horror'] .tg-info { background: #0b0708; }
      html[data-theme='horror'] .tg-info a, html[data-theme='horror'] .tg-more a span { color: #ff7a4d; }
      html[data-theme='horror'] .tg-play { background: #d8401c; color: #fff3dc !important; }
      html[data-theme='horror'] .tg-more a { background: #150c0b; }
    </style>`;

// Space / arrows / Page keys would scroll the page while playing; they belong to the game.
// Inside the text section (a focused link) they keep working normally.
const KEY_GUARD = `
    <script>
      addEventListener('keydown', function (e) {
        if (e.target && e.target.closest && e.target.closest('.tg-info')) return;
        if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].indexOf(e.key) >= 0) e.preventDefault();
      });
    </script>`;

/** CSS, key guard and FAQPage structured data for the page's <head>. */
export function head(page) {
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const json = JSON.stringify(faq, null, 2).replace(/</g, '\\u003c').replace(/\n/g, '\n    ');
  return `${CSS}${KEY_GUARD}
    <script type="application/ld+json">
    ${json}
    </script>
`;
}

const list = (items) => items.map((s) => `<li>${esc(s)}</li>`).join('');

/** Horror page (also a horror-only game): what makes it scary. A game with two versions: the other one. */
function versionsHtml(page, other, horror) {
  const effects = horror ? `\n        <h2>What makes it scary</h2>\n        <ul>${list(page.effects)}</ul>` : '';
  if (!other) return effects;
  const heading = horror ? 'Classic or horror?' : 'Classic or horror? Two ways to play';
  return `${effects}
        <h2>${heading}</h2>
        <p>${esc(page.versions)}</p>
        <p><a href="${other.url}">Play ${esc(other.name)} →</a></p>`;
}

/**
 * The visible section under the game.
 * page: { h1, intro: [paragraphs], faq, howTo, controls, versions?, effects? (horror) }
 * others: [{ name, url, img }] — the other game pages to link to
 * other: { name, url } — this game's other version (classic ↔ horror), or null; horror: is this a horror page
 * cover: { img, alt } — this game's own picture, shown under the h1 so search engines pick it as the page's thumbnail
 */
export function body(page, others, other, horror, cover) {
  const keys = page.controls.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
  const faq = page.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('');
  const more = others
    .map((o) => `<li><a href="${o.url}"><img src="${o.img}" width="320" height="180" loading="lazy" alt="${esc(o.name)}" /><span>${esc(o.name)}</span></a></li>`)
    .join('');
  return `    <section class="tg-info" aria-labelledby="tg-title">
      <div class="tg-wrap">
        <h1 id="tg-title">${esc(page.h1)}</h1>
        <img class="tg-cover" src="${cover.img}" width="640" height="360" loading="lazy" alt="${esc(cover.alt)}" />
        ${page.intro.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
        <a class="tg-play" href="#">▶ Play now</a>
        <h2>How to play</h2>
        <ol>${list(page.howTo)}</ol>
        <h2>Controls</h2>
        <table class="tg-keys"><tbody>${keys}</tbody></table>${versionsHtml(page, other, horror)}
        <h2>FAQ</h2>
        ${faq}
        <h2>More free games</h2>
        <ul class="tg-more">${more}</ul>
        <p class="tg-foot"><a href="/">All games</a><a href="/horror-games/">Horror games</a><a href="/addictive-games/">Addictive games</a><a href="/car-games/">Car games</a><a href="/puzzle-games/">Puzzle games</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/contact/">Contact</a><a href="https://buymeacoffee.com/nripendra" target="_blank" rel="noopener">☕ Buy me a coffee</a></p>
      </div>
    </section>
    <a class="tg-hint" href="#tg-title">↓ How to play</a>${HINT_SCRIPT}
`;
}

// The phone button: gone once the player touches the game (it would sit over play) and while the page is scrolled.
const HINT_SCRIPT = `
    <script>
      (function () {
        var hint = document.querySelector('.tg-hint'), playing = false;
        function update() { hint.classList.toggle('tg-off', playing || scrollY > 40); }
        document.getElementById('game').addEventListener('pointerdown', function () { playing = true; update(); });
        addEventListener('scroll', update, { passive: true });
        hint.addEventListener('click', function (e) {
          e.preventDefault();
          document.querySelector('.tg-info').scrollIntoView({ behavior: 'smooth' });
        });
      })();
    </script>`;

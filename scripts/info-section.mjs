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
      .tg-info { position: relative; z-index: 1; margin-top: 100vh; margin-top: 100dvh; background: #080b18; color: #f4f6ff;
        --tg-kind: #ffd22e; --tg-chunky: 900 italic 1em/1.15 'Segoe UI Black', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif;
        font: 16px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; user-select: text; -webkit-user-select: text;
        border-top: 1px solid rgba(160, 180, 255, 0.14); }
      .tg-wrap { max-width: 820px; margin: 0 auto; padding: 36px 20px 40px; }
      .tg-crumb { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 12px; font-size: 14px; color: #a9b2d6; }
      .tg-crumb a { text-decoration: none; }
      .tg-crumb a:hover, .tg-crumb a:focus-visible { text-decoration: underline; }
      .tg-info h1 { margin: 0 0 14px; font: var(--tg-chunky); font-size: clamp(26px, 4.4vw, 42px); letter-spacing: -0.02em; text-wrap: balance; }
      .tg-info h2 { margin: 36px 0 12px; padding-left: 14px; border-left: 7px solid var(--tg-kind); font: var(--tg-chunky); font-size: 23px; }
      .tg-info h3 { margin: 18px 0 4px; font-size: 17px; }
      .tg-info p, .tg-info li { color: #d3d9f2; }
      .tg-info p { margin: 0 0 10px; }
      .tg-info ol, .tg-info ul:not(.tg-more) { margin: 0; padding-left: 22px; }
      .tg-info li { margin: 4px 0; }
      .tg-info a { color: #ffd22e; }
      .tg-warning { margin: 0 0 16px; padding: 12px 16px; border: 2px solid #c0281c; border-radius: 10px; background: #2a0c0a; }
      .tg-info .tg-warning p { margin: 0; color: #ffd8cc; }
      .tg-warning strong { color: #ff5a3c; }
      .tg-cover { display: block; width: 100%; max-width: 640px; height: auto; aspect-ratio: 16 / 9; margin: 4px 0 16px; border-radius: 12px; }
      .tg-play { display: inline-block; margin-top: 8px; padding: 13px 30px; border-radius: 12px; background: #ffd22e; box-shadow: 0 5px 0 #a8840a;
        color: #14100a !important; font-size: 18px; font-weight: 900; text-decoration: none; }
      .tg-keys, .tg-facts { border-collapse: collapse; }
      .tg-facts { width: 100%; margin-top: 6px; }
      .tg-keys td, .tg-facts td, .tg-facts th { padding: 6px 16px 6px 0; vertical-align: top; color: #d3d9f2; }
      .tg-facts td, .tg-facts th { border-bottom: 1px solid rgba(160, 180, 255, 0.14); text-align: left; }
      .tg-keys td:first-child, .tg-facts th { color: #f4f6ff; font-weight: 700; white-space: nowrap; }
      .tg-more { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
      .tg-more a { display: block; overflow: hidden; border-radius: 12px; transition: box-shadow 0.15s;
        background: #161c36; color: #f4f6ff; font-weight: 800; font-size: 15px; text-decoration: none; }
      .tg-more a:hover, .tg-more a:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--tg-kind); }
      .tg-more img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; }
      .tg-more span { display: block; padding: 8px 10px; }
      .tg-foot { margin-top: 34px; font-size: 14px; }
      .tg-foot a { display: inline-block; color: #a9b2d6; margin-right: 16px; }
      /* a small pill leads to the text below without stealing canvas input; fades out as soon as play starts or user scrolls.
         Bottom-left, raised 40px on touch devices: bottom-centre holds some games' own hint line. */
      .tg-hint { display: block; position: fixed; z-index: 2; left: calc(12px + env(safe-area-inset-left, 0px));
        bottom: calc(16px + env(safe-area-inset-bottom, 0px)); padding: 7px 14px; border-radius: 999px;
        border: 1px solid rgba(255, 210, 46, 0.55); background: rgba(8, 11, 24, 0.82); color: #ffd22e;
        font: 700 14px/1.2 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; text-decoration: none; transition: opacity 0.25s; }
      @media (pointer: coarse) { .tg-hint { bottom: calc(40px + env(safe-area-inset-bottom, 0px)); } }
      .tg-hint.tg-off { opacity: 0; pointer-events: none; }
      html[data-theme='horror'] .tg-hint { border-color: rgba(255, 122, 77, 0.55); background: rgba(11, 7, 8, 0.85); color: #ff7a4d; }
      html[data-theme='horror'] .tg-info { background: #0a060a; --tg-kind: #ff3b2f; }
      html[data-theme='horror'] .tg-info a { color: #ff7a6b; }
      html[data-theme='horror'] .tg-info .tg-more a { color: #f4f6ff; }
      html[data-theme='horror'] .tg-play { background: #ff3b2f; box-shadow: 0 5px 0 #a3160d; color: #fff !important; }
      html[data-theme='horror'] .tg-more a { background: #1c1016; }
    </style>`;

// Space / arrows / Page keys would scroll the page while playing; they belong to the game.
// Inside the text section (a focused link) and on a game's own buttons and sliders they keep working normally.
const KEY_GUARD = `
    <script>
      addEventListener('keydown', function (e) {
        if (e.target && e.target.closest && e.target.closest(e.key === ' ' ? '.tg-info, button, input' : '.tg-info, input')) return;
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

// The page's own words, for each language a game page is written in. shelves: the links at the foot of it.
const LABELS = {
  en: {
    games: 'Games', breadcrumb: 'Breadcrumb', playNow: 'Play now', facts: 'Quick facts', howTo: 'How to play', controls: 'Controls', faq: 'FAQ', effects: 'What makes it scary',
    play: 'Play', more: 'More free games', languages: 'This game in other languages',
    shelves: [['/', 'All games'], ['/horror-games/', 'Horror games'], ['/io-games/', '.io games'], ['/snake-games/', 'Snake games'], ['/2-player-games/', '2 player games'], ['/multiplayer-games/', 'Multiplayer games'], ['/cricket-games/', 'Cricket games'], ['/puzzle-games/', 'Puzzle games'], ['/relaxing-games/', 'Relaxing games'], ['/car-games/', 'Car games'], ['/arcade-games/', 'Arcade games'], ['/addictive-games/', 'Addictive games'], ['/games-to-play-when-bored/', 'Games when bored'], ['/about/', 'About'], ['/privacy/', 'Privacy'], ['/contact/', 'Contact']],
    coffee: 'Buy me a coffee',
  },
  es: {
    games: 'Juegos', breadcrumb: 'Ruta de navegación', playNow: 'Jugar ahora', facts: 'Datos rápidos', howTo: 'Cómo se juega', controls: 'Controles', faq: 'Preguntas frecuentes', effects: 'Qué lo hace aterrador',
    play: 'Jugar', more: 'Más juegos gratis', languages: 'Este juego en otros idiomas',
    shelves: [['/es/', 'Todos los juegos'], ['/about/', 'Acerca de (en inglés)'], ['/privacy/', 'Privacidad (en inglés)'], ['/contact/', 'Contacto (en inglés)']],
    coffee: 'Invítame un café',
  },
};

const list = (items) => items.map((s) => `<li>${esc(s)}</li>`).join('');

/** Horror page (also a horror-only game): what makes it scary. A game with two versions: the other one. */
function versionsHtml(page, other, horror, words) {
  const effects = horror ? `\n        <h2>${words.effects}</h2>\n        <ul>${list(page.effects)}</ul>` : '';
  if (!other) return effects;
  const heading = horror ? 'Classic or horror?' : 'Classic or horror? Two ways to play';
  return `${effects}
        <h2>${heading}</h2>
        <p>${esc(page.versions)}</p>
        <p><a href="${other.url}">Play ${esc(other.name)} →</a></p>`;
}

/** The part before or after this game, or ''. */
function relatedHtml(related, words) {
  if (!related) return '';
  return `
        <h2>${esc(related.heading)}</h2>
        <p>${esc(related.text)}</p>
        <p><a href="${related.url}">${words.play} ${esc(related.name)} →</a></p>`;
}

/** The same game in other languages, or ''. */
function languagesHtml(languages, words) {
  if (!languages.length) return '';
  const links = languages.map(({ name, url, language }) => `<a href="${url}" lang="${language}">${esc(name)}</a>`).join(' · ');
  return `\n        <p>${words.languages}: ${links}</p>`;
}

function warningHtml(warning) {
  if (!warning) return '';
  const [label, text] = warning;
  return `\n        <div class="tg-warning" role="note"><p><strong>${esc(label)}</strong> ${esc(text)}</p></div>`;
}

/**
 * The visible section under the game.
 * page: { h1, intro: [paragraphs], facts?: [[label, value]], faq, howTo, controls, versions?, effects? (horror),
 *   related? { heading, text, name, url }: the part before or after this game,
 *   warning? [label, text]: an age warning in a red box under the h1 (e.g. a gory horror page) }
 * others: [{ name, url, img }] — the other game pages to link to
 * other: { name, url } — this game's other version (classic ↔ horror), or null; horror: is this a horror page
 * cover: { img, alt } — this game's own picture, shown under the h1 so search engines pick it as the page's thumbnail
 * crumb: { name, category: { name, url } } — visible breadcrumb matching BreadcrumbList JSON-LD
 * language: what the page is written in, one of LABELS; languages: [{ name, url, language }] — this game in other languages
 */
export function body(page, others, other, horror, cover, crumb, language, languages) {
  const words = LABELS[language];
  const keys = page.controls.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
  const factsHtml = page.facts?.length
    ? `\n        <h2>${words.facts}</h2>\n        <table class="tg-facts"><tbody>${page.facts.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`
    : '';
  const faq = page.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('');
  const more = others
    .map((o) => `<li><a href="${o.url}"><img src="${o.img}" width="320" height="180" loading="lazy" alt="${esc(o.name)}" /><span>${esc(o.name)}</span></a></li>`)
    .join('');
  const crumbHtml = crumb
    ? `\n        <nav class="tg-crumb" aria-label="${words.breadcrumb}"><a href="${words.shelves[0][0]}">${words.games}</a><span aria-hidden="true">›</span><a href="${esc(crumb.category.url)}">${esc(crumb.category.name)}</a><span aria-hidden="true">›</span><span aria-current="page">${esc(crumb.name)}</span></nav>`
    : '';
  return `    <section class="tg-info" aria-labelledby="tg-title">
      <div class="tg-wrap">${crumbHtml}
        <h1 id="tg-title">${esc(page.h1)}</h1>${languagesHtml(languages, words)}${warningHtml(page.warning)}
        <img class="tg-cover" src="${cover.img}" width="1200" height="675" loading="lazy" alt="${esc(cover.alt)}" />
        ${page.intro.map((p) => `<p>${esc(p)}</p>`).join('\n        ')}
        <a class="tg-play" href="#">▶ ${words.playNow}</a>${factsHtml}
        <h2>${words.howTo}</h2>
        <ol>${list(page.howTo)}</ol>
        <h2>${words.controls}</h2>
        <table class="tg-keys"><tbody>${keys}</tbody></table>${versionsHtml(page, other, horror, words)}${relatedHtml(page.related, words)}
        <h2>${words.faq}</h2>
        ${faq}
        <h2>${words.more}</h2>
        <ul class="tg-more">${more}</ul>
        <p class="tg-foot">${words.shelves.map(([url, name]) => `<a href="${url}">${name}</a>`).join('')}<a href="https://buymeacoffee.com/nripendra" target="_blank" rel="noopener">☕ ${words.coffee}</a></p>
      </div>
    </section>
    <a class="tg-hint" href="#tg-title">↓ ${words.howTo}</a>${HINT_SCRIPT}
`;
}

// Hide the floating pill once the player interacts with the game (pointer or keyboard) or scrolls down.
const HINT_SCRIPT = `
    <script>
      (function () {
        var hint = document.querySelector('.tg-hint'), playing = false;
        function update() { hint.classList.toggle('tg-off', playing || scrollY > 40); }
        document.getElementById('game').addEventListener('pointerdown', function () { playing = true; update(); });
        addEventListener('keydown', function (e) {
          if (e.target && e.target.closest && e.target.closest('.tg-info')) return;
          if ([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].indexOf(e.key) >= 0) {
            playing = true;
            update();
          }
        });
        addEventListener('click', function (e) { // games whose menus are buttons on the page
          if (e.target.closest('button')) { playing = true; update(); }
        });
        addEventListener('scroll', update, { passive: true });
        hint.addEventListener('click', function (e) {
          e.preventDefault();
          document.querySelector('.tg-info').scrollIntoView({ behavior: 'smooth' });
        });
      })();
    </script>`;

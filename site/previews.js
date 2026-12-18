// The games move (homepage and category pages): a card plays a few silent seconds of its game under the mouse, or on a
// touch screen while it is near the middle of the screen, where the cards take turns. The homepage's banner changes
// between its picture and the game.
(function () {
  var HOVER_WAIT = 120; // ms: a mouse on its way across the page starts nothing
  var TOUCH_WAIT = 350; // ms: nor does a page that is still being scrolled
  var CARDS = 'a.card, .games li';
  var PICTURE_TIME = 4000; // ms the banner's picture stays between two rounds of the game

  var connection = navigator.connection || {};
  var wantsStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (wantsStill || connection.saveData || /2g/.test(connection.effectiveType || '')) return;

  function createVideo(src) {
    var video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    video.src = src;
    return video;
  }
  // a browser may refuse to play (a phone saving its battery): the picture simply stays
  function playOrStay(video) {
    var started = video.play();
    if (started) started.catch(function () {});
  }

  var playing = null; // { card, video }: one card at a time
  var waiting = 0;
  function stopCard() {
    clearTimeout(waiting);
    if (!playing) return;
    playing.card.classList.remove('playing');
    playing.video.remove();
    playing = null;
  }
  // then(): what follows when the clip is over; without it the clip starts again
  function playCard(card, then) {
    stopCard();
    var picture = card.querySelector('img');
    var video = createVideo(picture.getAttribute('src').replace('/img/', '/video/').replace('.jpg', '.mp4'));
    if (then) video.addEventListener('ended', then);
    else video.loop = true;
    video.addEventListener('playing', function () { card.classList.add('playing'); });
    picture.after(video);
    playing = { card: card, video: video };
    playOrStay(video);
  }
  function playUnderMouse(card) {
    stopCard();
    waiting = setTimeout(playCard, HOVER_WAIT, card);
  }

  function middleCards() {
    return Array.from(document.querySelectorAll(CARDS)).filter(function (card) {
      var box = card.getBoundingClientRect();
      var middle = (box.left + box.right) / 2;
      if (middle < 0 || middle > innerWidth) return false; // further along in a line that scrolls sideways
      var reach = Math.max(innerHeight / 5, box.height / 2); // a card taller than that still gets its turn
      return Math.abs((box.top + box.bottom) / 2 - innerHeight / 2) < reach;
    });
  }
  function playNext() {
    var near = middleCards();
    var last = playing ? near.indexOf(playing.card) : -1;
    if (near.length) playCard(near[(last + 1) % near.length], playNext);
    else stopCard();
  }
  function followScroll() {
    if (playing && middleCards().includes(playing.card)) return;
    stopCard();
    waiting = setTimeout(playNext, TOUCH_WAIT);
  }

  // one listener for all cards: the homepage's "Recently played" line can change while the page is open
  function onCards(event, action) {
    document.addEventListener(event, function (e) {
      var card = e.target.closest && e.target.closest(CARDS);
      var isInsideCard = /^pointer/.test(event) && card !== e.target; // enter and leave also come for what is in the card
      if (card && !isInsideCard) action(card);
    }, true);
  }
  if (matchMedia('(hover: hover)').matches) {
    onCards('pointerenter', playUnderMouse);
    onCards('pointerleave', stopCard);
    onCards('focusin', playUnderMouse);
    onCards('focusout', stopCard);
  } else {
    addEventListener('scroll', followScroll, { passive: true, capture: true }); // capture: also a line scrolled sideways
    addEventListener('load', followScroll); // a category page opens with a game in the middle
  }

  function playBanner(scene) {
    var video = createVideo('/video/basti-se-bhaago-2-banner' + (scene.offsetWidth > 700 ? '' : '-small') + '.mp4');
    var isInView = true;
    var next = 0;
    function go() {
      clearTimeout(next);
      if (isInView && !document.hidden) playOrStay(video);
    }
    function rest() {
      scene.classList.remove('playing');
      next = setTimeout(go, PICTURE_TIME);
    }
    video.addEventListener('playing', function () { scene.classList.add('playing'); });
    video.addEventListener('ended', rest);
    scene.append(video);
    new IntersectionObserver(function (entries) {
      isInView = entries[0].isIntersecting;
      if (!isInView) video.pause();
      else if (video.currentTime > 0 && !video.ended) go();
      else rest();
    }).observe(scene);
  }
  var scene = document.querySelector('.banner .scene');
  if (scene) addEventListener('load', function () { playBanner(scene); }); // after the picture, so the page is not slower
})();

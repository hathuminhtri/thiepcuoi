/* Nhạc nền của thiệp
   - Âm lượng đã được hạ nhỏ sẵn ngay trong file nhạc, nên máy để âm lượng lớn nhất vẫn nghe êm
   - Trình duyệt chỉ cho phát nhạc sau khi khách chạm vào trang: chưa được phép thì đợi lần chạm đầu tiên
   - Khách tắt nhạc thì các trang sau cũng giữ im lặng; chuyển trang thì nghe tiếp từ đoạn đang dở */
(function () {
  'use strict';
  var SRC = 'assets/nhac/nhac-nen.m4a?v=1';
  var FADE_IN = 2500, FADE_OUT = 450;

  function get(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* chế độ ẩn danh: bỏ qua */ } }

  var audio = new Audio();
  if (!audio.canPlayType || !audio.canPlayType('audio/mp4; codecs="mp4a.40.2"')) return;
  audio.loop = true;
  audio.preload = 'none';
  audio.src = SRC;

  var want = get('nhac') !== 'tat';       // khách có muốn nghe không
  var resumeAt = parseFloat(get('nhac-giay')) || 0;
  var filmOn = false;                      // đang xem video love story
  var waiting = false;                     // đang đợi lần chạm đầu tiên
  var away = false;                        // đang rời trang

  // ---- Nút bật / tắt ----
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nhac';
  btn.innerHTML =
    '<span class="nhac-nhan" aria-hidden="true">Chạm để nghe nhạc</span>' +
    '<span class="nhac-nut"><svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M9.2 17.2V6.6l9-1.8v10.4"/><ellipse cx="6.9" cy="17.2" rx="2.3" ry="1.9"/><ellipse cx="15.9" cy="15.2" rx="2.3" ry="1.9"/>' +
    '<path class="nhac-gach" d="M4.5 4.5l15 15"/></svg></span>';
  document.body.appendChild(btn);

  function render() {
    var on = !audio.paused && want;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-label', on ? 'Tắt nhạc nền' : 'Bật nhạc nền');
    btn.title = on ? 'Tắt nhạc' : 'Bật nhạc';
  }

  // ---- To dần / nhỏ dần (iPhone không cho chỉnh, khi đó đã có đoạn mở đầu êm trong file) ----
  var fadeId = 0;
  function fade(to, ms, done) {
    clearInterval(fadeId);
    var from = audio.volume, t0 = Date.now();
    fadeId = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / ms);
      audio.volume = from + (to - from) * p;
      if (p === 1) { clearInterval(fadeId); if (done) done(); }
    }, 40);
  }

  function shouldPlay() { return want && !filmOn && !away && !document.hidden; }

  function play() {
    if (!audio.paused) { fade(1, FADE_IN); return; }
    audio.volume = 0;
    var p = audio.play();
    if (!p || !p.then) { ok(); return; }
    p.then(ok, function (err) {
      if (err && err.name === 'NotAllowedError') listen();
      render();
    });
    function ok() {
      unlisten();
      if (!shouldPlay()) { audio.pause(); render(); return; }
      if (resumeAt > 0 && resumeAt < audio.duration - 8) audio.currentTime = resumeAt;
      resumeAt = 0;
      fade(1, FADE_IN);
      render();
    }
  }

  function sync(now) {
    if (shouldPlay()) { play(); return; }
    if (audio.paused) { render(); return; }
    if (now) { clearInterval(fadeId); audio.pause(); render(); }
    else fade(0, FADE_OUT, function () { if (!shouldPlay()) audio.pause(); render(); });
  }

  // ---- Đợi lần chạm đầu tiên ----
  var EVENTS = ['click', 'touchend', 'keydown'];
  function onTouch(e) {
    if (e.target && e.target.nodeType === 1 && btn.contains(e.target)) return;
    if (shouldPlay()) play();
  }
  function listen() {
    if (waiting) return;
    waiting = true;
    EVENTS.forEach(function (n) { document.addEventListener(n, onTouch, { capture: true, passive: true }); });
    btn.classList.add('is-moi');
    setTimeout(function () { btn.classList.remove('is-moi'); }, 9000);
  }
  function unlisten() {
    btn.classList.remove('is-moi');
    if (!waiting) return;
    waiting = false;
    EVENTS.forEach(function (n) { document.removeEventListener(n, onTouch, { capture: true }); });
  }

  btn.addEventListener('click', function () {
    want = audio.paused || !want;
    put('nhac', want ? 'bat' : 'tat');
    if (!want) unlisten();
    sync();
    render();
  });

  // ---- Nhường tiếng cho video love story ----
  var film = document.getElementById('film'), filmT;
  if (film) {
    film.addEventListener('play', function () { clearTimeout(filmT); filmOn = true; sync(); });
    ['pause', 'ended'].forEach(function (n) {
      film.addEventListener(n, function () {
        clearTimeout(filmT);
        filmT = setTimeout(function () { filmOn = !film.paused && !film.ended; sync(); }, 1200);
      });
    });
  }

  // ---- Khách chuyển sang ứng dụng khác hoặc khoá màn hình thì dừng, quay lại thì nghe tiếp ----
  document.addEventListener('visibilitychange', function () { sync(true); });
  window.addEventListener('pagehide', function () {
    away = true;
    if (audio.currentTime > 0) put('nhac-giay', String(Math.floor(audio.currentTime)));
    sync(true);
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { away = false; want = get('nhac') !== 'tat'; sync(); } });

  render();
  // đợi trang tải xong rồi mới tải nhạc, để ảnh và chữ hiện trước
  if (document.readyState === 'complete') sync();
  else window.addEventListener('load', function () { sync(); });
})();

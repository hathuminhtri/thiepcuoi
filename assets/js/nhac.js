/* Nhạc nền của thiệp
   - Âm lượng đã được hạ nhỏ sẵn ngay trong file nhạc, nên máy để âm lượng lớn nhất vẫn nghe êm
   - Trình duyệt chỉ cho phát nhạc sau khi khách chạm vào trang: chưa được phép thì đợi lần chạm đầu tiên
   - Khách tắt nhạc thì các trang sau cũng giữ im lặng
   - Thiệp và album mở phủ lên nhau trong cùng một trang gốc, nên nhạc chạy liền mạch khi qua lại */
(function () {
  'use strict';
  var SRC = 'assets/nhac/nhac-nen.m4a?v=2';
  var FADE_IN = 2500, FADE_OUT = 450;

  var EVENTS = ['click', 'touchend', 'keydown'];

  function taoNut() {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nhac';
    b.innerHTML =
      '<span class="nhac-nhan" aria-hidden="true">Chạm để nghe nhạc</span>' +
      '<span class="nhac-nut"><svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M9.2 17.2V6.6l9-1.8v10.4"/><ellipse cx="6.9" cy="17.2" rx="2.3" ry="1.9"/><ellipse cx="15.9" cy="15.2" rx="2.3" ry="1.9"/>' +
      '<path class="nhac-gach" d="M4.5 4.5l15 15"/></svg></span>';
    document.body.appendChild(b);
    return b;
  }

  // Tên trang của một đường dẫn trong thiệp ('' nếu là nơi khác)
  function tenTrang(href) {
    var u, goc = window.location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
    try { u = new URL(href, window.location.href); } catch (e) { return ''; }
    var duong = u.origin + u.pathname;
    if (duong.indexOf(goc) !== 0) return '';
    var ten = duong.slice(goc.length) || 'index.html';
    return /^(index|nha-trai|album)\.html$/.test(ten) ? ten : '';
  }
  // Bấm link giữa thiệp và album: đổi trang mà không ngắt nhạc. Mở bằng tab mới thì vẫn như thường.
  function batLink(di) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || a.getAttribute('href').charAt(0) === '#' || !tenTrang(a.href)) return;
      e.preventDefault();
      di(a.href);
    });
  }

  // ---- Đang nằm trong trang gốc: dùng chung nhạc của trang gốc ----
  var goc = null;
  try { goc = window.parent !== window ? window.parent.nhacThiep : null; } catch (e) { /* trang khác nhúng vào: coi như trang riêng */ }
  if (goc) {
    document.documentElement.classList.add('nhung');
    goc.them(taoNut(), document);
    EVENTS.forEach(function (n) { document.addEventListener(n, goc.cham, { capture: true, passive: true }); });
    batLink(goc.di);
    return;
  }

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
  var nut = [taoNut()];                    // nút của trang gốc, thêm nút của trang đang mở phủ lên
  var nhac = false;                        // đang hiện lời nhắc "Chạm để nghe nhạc"

  function render() {
    var on = !audio.paused && want;
    nut.forEach(function (b) {
      b.classList.toggle('is-on', on);
      b.classList.toggle('is-moi', nhac);
      b.setAttribute('aria-label', on ? 'Tắt nhạc nền' : 'Bật nhạc nền');
      b.title = on ? 'Tắt nhạc' : 'Bật nhạc';
    });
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
  function onTouch(e) {
    if (!waiting || nut.some(function (b) { return e.target && e.target.nodeType === 1 && b.contains(e.target); })) return;
    if (shouldPlay()) play();
  }
  function listen() {
    if (waiting) return;
    waiting = true;
    EVENTS.forEach(function (n) { document.addEventListener(n, onTouch, { capture: true, passive: true }); });
    nhac = true;
    setTimeout(function () { nhac = false; render(); }, 9000);
  }
  function unlisten() {
    nhac = false;
    if (!waiting) return;
    waiting = false;
    EVENTS.forEach(function (n) { document.removeEventListener(n, onTouch, { capture: true }); });
  }

  function bam() {
    want = audio.paused || !want;
    put('nhac', want ? 'bat' : 'tat');
    if (!want) unlisten();
    sync();
    render();
  }
  nut[0].addEventListener('click', bam);

  // ---- Nhường tiếng cho video love story ----
  var filmT;
  function nhuong(film) {
    if (!film) return;
    film.addEventListener('play', function () { clearTimeout(filmT); filmOn = true; sync(); });
    ['pause', 'ended'].forEach(function (n) {
      film.addEventListener(n, function () {
        clearTimeout(filmT);
        filmT = setTimeout(function () { filmOn = !film.paused && !film.ended; sync(); }, 1200);
      });
    });
  }
  nhuong(document.getElementById('film'));

  // ---- Qua lại giữa thiệp và album: trang kia mở phủ lên trang gốc, trang gốc không đóng nên nhạc không ngắt ----
  var TRANG = tenTrang(window.location.href), TEN = document.title, mau = document.querySelector('meta[name="theme-color"]'), MAU = mau && mau.content;
  var khung = null, truoc = null;
  function dongKhung() {
    if (!khung) return;
    var k = khung;
    khung = null;
    try { var v = k.firstChild.contentDocument.getElementById('film'); if (v) v.pause(); } catch (e) { /* chưa tải xong */ }
    clearTimeout(filmT);
    filmOn = false;
    nut.length = 1;
    k.classList.remove('is-open');
    setTimeout(function () { k.parentNode.removeChild(k); }, 320);
  }
  // Địa chỉ đang ở trang gốc thì gỡ lớp phủ, ở trang kia thì mở lớp phủ
  function hien() {
    var ten = tenTrang(window.location.href), phu = !!ten && ten !== TRANG, chinh = document.querySelector('main');
    if (phu && khung && khung.getAttribute('data-trang') === ten) return;
    dongKhung();
    if (phu && !truoc) truoc = document.activeElement;
    document.body.classList.toggle('khung-lock', phu);
    if (chinh) chinh.inert = phu;
    if (!phu) {
      document.title = TEN;
      if (mau) mau.content = MAU;
      if (truoc) truoc.focus({ preventScroll: true });
      truoc = null;
      sync();
      return;
    }
    khung = document.createElement('div');
    khung.className = 'khung';
    khung.setAttribute('data-trang', ten);
    var f = document.createElement('iframe');
    f.title = ten === 'album.html' ? 'Kỷ niệm chung đôi' : 'Thiệp mời';
    f.allow = 'autoplay; fullscreen';
    f.allowFullscreen = true;
    f.src = window.location.href;
    khung.appendChild(f);
    document.body.appendChild(khung);
    khung.getBoundingClientRect();
    khung.classList.add('is-open');
    f.focus({ preventScroll: true });
    sync();
  }
  function di(href) {
    window.history.pushState(null, '', href);
    hien();
  }
  if (TRANG && window.history.pushState) {
    window.nhacThiep = {
      di: di,
      cham: onTouch,
      them: function (b, trang) {
        nut.push(b);
        b.addEventListener('click', bam);
        nhuong(trang.getElementById('film'));
        document.title = trang.title;
        var m = trang.querySelector('meta[name="theme-color"]');
        if (mau && m) mau.content = m.content;
        render();
      }
    };
    batLink(di);
    window.addEventListener('popstate', hien);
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

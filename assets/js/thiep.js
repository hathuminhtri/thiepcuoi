/* Thiệp cưới online · Hà Thu & Minh Trí
   - Tên khách mời lấy từ mã có chữ ký số trong link (?k=...), mỗi khách một mã riêng
   - Hiện dần từng phần khi cuộn tới, chờ phông chữ tải xong để không bị nháy chữ. */
(function () {
  'use strict';
  var root = document.documentElement;

  // 1) Tên khách mời: kiểm tra chữ ký số của ?k=... (hoặc #k=...). Chữ ký sai, link sửa tay,
  //    link làm giả hay link cũ dạng ?to=Tên đều giữ lời chào chung "Gia đình & Bạn bè".
  var guest = document.querySelector('[data-guest]');
  // Link khách (?k=...) là base64url của [3 byte riêng][tên UTF-8 đã xáo trộn][64 byte chữ ký số].
  // Chữ ký số ECDSA P-256 + SHA-256. Trang chỉ giữ khoá công khai LINK_PUB để kiểm tra.
  // Sửa một ký tự là chữ ký sai và thiệp về lời chào chung. Link nhà gái không dùng được ở thiệp nhà trai và ngược lại.
  var LINK_KEY = 'HaThu&MinhTri|calla|01.01-02.01.2027';
  var LINK_PUB = 'BA9JRDiFv7C_tuPWq1297NBFNsFkoQfy2bm2EOeRQ8YQF2WEBSmVXTcDcp3y1F-kfN0pLeE0SUvsumLX-usN5Is';
  var LK_ALG = { name: 'ECDSA', namedCurve: 'P-256' }, LK_SIG = { name: 'ECDSA', hash: 'SHA-256' };
  function lkHash(s, seed) {
    var h = (0x811c9dc5 ^ seed) >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  function lkBytes(w, n) { var o = ''; for (var i = 0; i < n; i++) o += String.fromCharCode((w >>> (8 * i)) & 255); return o; }
  function lkStream(nonce, n) { var o = ''; for (var j = 0; o.length < n; j++) o += lkBytes(lkHash(LINK_KEY + '#' + nonce + '#' + j, 0x2545f491), 4); return o.slice(0, n); }
  function lkXor(a, b) { var o = ''; for (var i = 0; i < a.length; i++) o += String.fromCharCode(a.charCodeAt(i) ^ b.charCodeAt(i)); return o; }
  function lkNonce(id, side) { return lkBytes(lkHash('id|' + id + '|' + side, 0x9e3779b9), 3); }
  function lkMsg(side, nonce, plain) { return 'HTMT-link-v2|' + side + '|' + nonce + plain; }
  function lkUtf8(s) { try { return unescape(encodeURIComponent(s)); } catch (e) { return unescape(encodeURIComponent(String(s).replace(/[\ud800-\udfff]/g, ''))); } }
  function lkText(bin) { try { return decodeURIComponent(escape(bin)); } catch (e) { return ''; } }
  function lkB64(bin) { return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function lkUnB64(tok) {
    if (!tok || tok.length > 700 || /[^A-Za-z0-9_-]/.test(tok) || tok.length % 4 === 1) return null;
    var bin;
    try { bin = atob(tok.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((tok.length + 3) % 4)); } catch (e) { return null; }
    return lkB64(bin) === tok ? bin : null;
  }
  function lkU8(bin) { var a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i) & 255; return a; }
  function lkSplit(tok) {
    var bin = lkUnB64(tok);
    if (!bin || bin.length < 3 + 1 + 64) return null;
    var nonce = bin.slice(0, 3), body = bin.slice(3, -64);
    return { nonce: nonce, plain: lkXor(body, lkStream(nonce, body.length)), sig: bin.slice(-64) };
  }
  function checkLink(tok, side, done) {
    var subtle = window.crypto && window.crypto.subtle, parts = lkSplit(tok), pub = lkUnB64(LINK_PUB);
    if (!subtle || !window.Uint8Array || !parts || !pub) return done('');
    try {
      subtle.importKey('raw', lkU8(pub), LK_ALG, false, ['verify'])
        .then(function (key) { return subtle.verify(LK_SIG, key, lkU8(parts.sig), lkU8(lkMsg(side, parts.nonce, parts.plain))); })
        .then(function (ok) { done(ok ? lkText(parts.plain) : ''); }, function () { done(''); });
    } catch (e) { done(''); }
  }
  function readToken() {
    var v = '';
    try {
      v = new URLSearchParams(window.location.search).get('k') || '';
      if (!v && window.location.hash.length > 1) v = new URLSearchParams(window.location.hash.slice(1)).get('k') || '';
    } catch (e) { /* trình duyệt quá cũ: giữ lời chào mặc định */ }
    return v;
  }
  var token = readToken();
  if (guest && token) {
    // chờ kiểm tra chữ ký (chỉ vài phần nghìn giây) rồi mới hiện, để lời chào không bị nháy
    guest.style.visibility = 'hidden';
    var unhide = setTimeout(function () { guest.style.visibility = ''; }, 2500);
    checkLink(token, /nha-trai/i.test(window.location.pathname) ? 't' : 'g', function (name) {
      clearTimeout(unhide);
      name = name.replace(/\s+/g, ' ').trim().slice(0, 80);
      if (name) {
        guest.textContent = name;
        guest.setAttribute('data-k', token);
        // mang mã khách sang trang album để lúc quay lại thiệp vẫn đúng lời chào
        Array.prototype.forEach.call(document.querySelectorAll('a[href^="album.html"]'), function (a) {
          var h = a.getAttribute('href');
          a.setAttribute('href', h + (h.indexOf('?') > -1 ? '&' : '?') + 'k=' + encodeURIComponent(token));
        });
      }
      guest.style.visibility = '';
      if (started) fitGuest();
      try { document.dispatchEvent(new Event('khach')); } catch (e) { /* trình duyệt quá cũ */ }
    });
  }

  // Tên dài thì thu nhỏ cỡ chữ cho vừa một dòng (tối đa còn 62%), dài hơn nữa thì xuống dòng
  function fitGuest() {
    if (!guest) return;
    var box = guest.parentElement;
    box.style.fontSize = '';
    box.style.whiteSpace = '';
    var avail = box.clientWidth * 0.9;
    var w = guest.scrollWidth;
    if (w > avail) {
      var ratio = avail / w;
      if (ratio < 0.62) { ratio = 0.62; box.style.whiteSpace = 'normal'; }
      var fs = parseFloat(getComputedStyle(box).fontSize);
      box.style.fontSize = (fs * ratio) + 'px';
    }
  }

  // 2) Hiện dần khi cuộn tới
  function reveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-reveal], .frame'));
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px 6% 0px', threshold: 0 });
    items.forEach(function (el) { io.observe(el); });

    // Cuộn tới cuối trang thì hiện nốt mọi phần còn lại (chữ ký, nút cuối trang)
    function atEnd() {
      if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 4) {
        items.forEach(function (el) { el.classList.add('is-in'); io.unobserve(el); });
        window.removeEventListener('scroll', atEnd);
      }
    }
    window.addEventListener('scroll', atEnd, { passive: true });
    atEnd();
  }

  var started = false;
  function start() {
    if (started) return;
    started = true;
    root.classList.add('fonts-ready');
    fitGuest();
    // đợi một nhịp để trình duyệt vẽ trạng thái ban đầu rồi mới chạy hiệu ứng
    requestAnimationFrame(function () { requestAnimationFrame(reveal); });
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
    setTimeout(start, 2500);
  } else {
    start();
  }

  var t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(fitGuest, 150);
  });
})();

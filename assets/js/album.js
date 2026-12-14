/* Album: phim cưới + xem ảnh toàn màn hình (vuốt trên điện thoại, phím mũi tên trên máy tính) */
(function () {
  'use strict';

  // ---- Quay lại đúng thiệp (nhà gái / nhà trai), giữ tên khách mời nếu có ----
  var q;
  try { q = new URLSearchParams(window.location.search); } catch (e) { q = null; }
  var fromTrai = q && q.get('tu') === 'nha-trai';
  var tok = q ? (q.get('k') || '') : '';
  if (!/^[A-Za-z0-9_-]{1,400}$/.test(tok)) tok = '';
  var backHref = (fromTrai ? 'nha-trai.html' : 'index.html') + (tok ? '?k=' + tok : '');
  Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (a) { a.href = backHref; });

  // ---- Phim cưới ----
  var film = document.querySelector('.film');
  var video = document.getElementById('film');
  var cover = document.querySelector('.film-cover');
  if (film && video && cover) {
    cover.addEventListener('click', function () {
      film.classList.add('is-playing');
      video.controls = true;
      var p = video.play();
      if (p && p.catch) p.catch(function () { /* để người xem tự bấm nút phát của trình duyệt */ });
    });
  }

  // ---- Xem ảnh ----
  // Danh sách theo đúng thứ tự ảnh xuất hiện trên trang (mỗi ảnh một lần)
  var order = {};
  var links = [];
  Array.prototype.forEach.call(document.querySelectorAll('.album a[href^="album/anh/"]'), function (a) {
    var h = a.getAttribute('href');
    if (order[h] === undefined) { order[h] = links.length; links.push(a); }
  });
  var lb = document.querySelector('.lb');
  if (!links.length || !lb) return;
  var img = lb.querySelector('.lb-img');
  var count = lb.querySelector('.lb-count');
  var idx = 0;
  var lastFocus = null;
  var cache = {};

  function preload(i) {
    var src = links[(i + links.length) % links.length].getAttribute('href');
    if (cache[src]) return;
    cache[src] = new Image();
    cache[src].src = src;
  }

  function show(i, instant) {
    idx = (i + links.length) % links.length;
    var src = links[idx].getAttribute('href');
    var alt = links[idx].querySelector('img').alt;
    count.textContent = (idx + 1) + ' / ' + links.length;
    if (instant) {
      img.src = src; img.alt = alt;
    } else {
      img.classList.add('is-swapping');
      setTimeout(function () {
        img.src = src; img.alt = alt;
        var done = function () { img.classList.remove('is-swapping'); };
        if (img.complete) done(); else { img.onload = done; img.onerror = done; }
      }, 180);
    }
    preload(idx + 1);
    preload(idx - 1);
  }

  function open(i) {
    lastFocus = document.activeElement;
    show(i, true);
    lb.hidden = false;
    document.body.classList.add('lb-lock');
    requestAnimationFrame(function () { lb.classList.add('is-open'); });
    lb.querySelector('.lb-close').focus({ preventScroll: true });
  }

  function close() {
    lb.classList.remove('is-open');
    document.body.classList.remove('lb-lock');
    setTimeout(function () { lb.hidden = true; img.removeAttribute('src'); }, 300);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.album a[href^="album/anh/"]'), function (a) {
    var i = order[a.getAttribute('href')];
    if (i === undefined) return;
    a.addEventListener('click', function (e) { e.preventDefault(); open(i); });
  });
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', function () { show(idx - 1); });
  lb.querySelector('.lb-next').addEventListener('click', function () { show(idx + 1); });
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target.classList.contains('lb-stage')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'ArrowLeft') show(idx - 1);
  });

  // Vuốt trái / phải để chuyển ảnh, vuốt xuống để đóng
  var sx = 0, sy = 0, tracking = false;
  lb.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) return;
    tracking = true;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
  }, { passive: true });
})();

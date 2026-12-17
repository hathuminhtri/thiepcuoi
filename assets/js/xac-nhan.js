/* Xác nhận tham dự: link nhỏ dưới nút chỉ đường, bấm vào mở một hộp nhỏ giữa màn hình.
   GUI_VE là địa chỉ nhận câu trả lời: chỉ ghi vào được, không đọc ra được. */
(function () {
  'use strict';
  var GUI_VE = 'https://script.google.com/macros/s/AKfycbwRzquzwJcWBaDEKC82xq6dNSIAIbNXCDfRjjmD-B--dw3hl1dYEBQk11tDOFlTwTt-/exec';

  var link = document.querySelector('[data-xac-nhan]');
  if (!link || !window.fetch || !window.Promise) return;
  var ben = /nha-trai/i.test(window.location.pathname) ? 't' : 'g';
  var NHO = 'xac-nhan-' + ben;
  var CO_XE = ben === 'g'; // chỉ nhà gái có xe đón, thiệp nhà trai không hỏi phương án di chuyển

  function doc() { try { return JSON.parse(window.localStorage.getItem(NHO)) || {}; } catch (e) { return {}; } }
  function ghi(v) { try { window.localStorage.setItem(NHO, JSON.stringify(v)); } catch (e) { /* chế độ ẩn danh: bỏ qua */ } }
  function maMay() {
    var a = new Uint8Array(8), s = '';
    window.crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function maKhach() { var g = document.querySelector('[data-guest]'); return (g && g.getAttribute('data-k')) || ''; }
  // Chỉ dùng lại câu trả lời cũ khi đúng là khách đó
  function cu() { var v = doc(); return v.k === maKhach() ? v : {}; }

  var LINK_CHU = link.textContent;
  function nhan() { link.textContent = cu().xong ? 'Đã xác nhận, bấm để sửa' : LINK_CHU; }
  link.hidden = false;

  var hop, form, truoc;
  function luaChon(ten, gt, chu) {
    return '<label class="xn-chon"><input type="radio" name="' + ten + '" value="' + gt + '"><span>' + chu + '</span></label>';
  }
  function dung() {
    hop = document.createElement('div');
    hop.className = 'xn';
    hop.hidden = true;
    hop.innerHTML =
      '<div class="xn-hop" role="dialog" aria-modal="true" aria-labelledby="xn-t" tabindex="-1">' +
        '<button class="xn-dong" type="button" aria-label="Đóng"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<h2 class="script xn-t" id="xn-t">Xác nhận tham dự</h2>' +
        '<form class="xn-form" novalidate>' +
          '<p class="xn-mo">Vui lòng xác nhận sự tham gia ' + (CO_XE ? 'và phương án di chuyển ' : '') + 'để gia đình chuẩn bị đón tiếp một cách chu đáo nhất nhé!<br>Trân trọng cảm ơn <svg class="xn-tim" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.800 15.300 3.800 9.400A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.200 1.900C20.200 15.300 12 20 12 20Z"/></svg></p>' +
          '<p class="xn-khach" hidden>Khách mời: <b></b></p>' +
          '<label class="xn-o" data-o="ten" hidden><span class="xn-l">Tên khách mời</span><input name="ten" type="text" maxlength="80" autocomplete="name"></label>' +
          '<fieldset class="xn-o" data-o="thamdu"><legend class="xn-l">Xác nhận tham dự?</legend><div class="xn-hai">' +
            luaChon('thamdu', 'co', 'Tham dự') + luaChon('thamdu', 'khong', 'Không thể tham dự') + '</div></fieldset>' +
          '<div class="xn-di">' +
            '<label class="xn-o" data-o="songuoi"><span class="xn-l">Số người tham dự</span><input name="songuoi" type="text" maxlength="60" autocomplete="off" placeholder="Ví dụ: 2 người lớn, 1 bé"></label>' +
            (!CO_XE ? '' : '<fieldset class="xn-o" data-o="dichuyen"><legend class="xn-l">Phương án di chuyển</legend><div class="xn-xo">' +
              '<button class="xn-nut" type="button" aria-expanded="false" aria-controls="xn-ds"><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></button>' +
              '<div class="xn-ds" id="xn-ds" hidden>' +
                luaChon('dichuyen', 'tu', 'Tự di chuyển') +
                luaChon('dichuyen', 'landmark', 'Di chuyển cùng đoàn tại Landmark72 <small>(Dự kiến 14:00 ngày 1/1/2027)</small>') +
                luaChon('dichuyen', 'caugiay', 'Di chuyển cùng đoàn tại CV Cầu Giấy <small>(Dự kiến 14:15 ngày 1/1/2027)</small>') +
              '</div></div></fieldset>') +
          '</div>' +
          '<label class="xn-o" data-o="loinhan"><span class="xn-l">Lời nhắn đến MT &amp; HT</span><textarea name="loinhan" rows="2" maxlength="600"></textarea></label>' +
          '<p class="xn-loi" role="alert"></p>' +
          '<button class="pill xn-gui" type="submit">Gửi xác nhận</button>' +
        '</form>' +
        '<div class="xn-xong" hidden><p></p><button class="pill" type="button">Đóng</button></div>' +
      '</div>';
    document.body.appendChild(hop);
    form = hop.querySelector('form');
    hop.addEventListener('click', function (e) { if (e.target === hop) dong(); });
    hop.querySelector('.xn-dong').addEventListener('click', dong);
    hop.querySelector('.xn-xong button').addEventListener('click', dong);
    hop.addEventListener('keydown', phim);
    form.addEventListener('change', anHien);
    form.addEventListener('input', function (e) {
      var x = e.target.closest('.xn-o');
      if (x) x.classList.remove('is-thieu');
      if (!form.querySelector('.is-thieu')) form.querySelector('.xn-loi').textContent = '';
    });
    form.addEventListener('submit', gui);
    if (CO_XE) dungXo();
  }
  function dungXo() {
    var nutXo = hop.querySelector('.xn-nut'), ds = hop.querySelector('.xn-ds');
    nutXo.addEventListener('click', function () { xo(ds.hidden); });
    // Bấm chọn hoặc Enter thì danh sách thu lại; phím mũi tên chỉ đổi lựa chọn
    ds.addEventListener('click', function (e) { if (e.detail && e.target.name) { xo(false); nutXo.focus({ preventScroll: true }); } });
    ds.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.checked = true; anHien(); xo(false); nutXo.focus(); } });
    hop.addEventListener('pointerdown', function (e) { if (!e.target.closest('.xn-xo')) xo(false); });
    ds.addEventListener('focusout', function (e) { if (e.relatedTarget && e.relatedTarget !== hop.firstChild && !e.relatedTarget.closest('.xn-xo')) xo(false); });
  }
  function chon(ten) { var r = form.querySelector('[name="' + ten + '"]:checked'); return r ? r.value : ''; }
  function o(ten) { return form.querySelector('[data-o="' + ten + '"]'); }
  function anHien() {
    form.querySelector('.xn-di').hidden = chon('thamdu') === 'khong';
    if (!CO_XE) return;
    var r = form.querySelector('[name="dichuyen"]:checked'), nut = form.querySelector('.xn-nut');
    nut.classList.toggle('is-chon', !!r);
    nut.firstChild.innerHTML = r ? r.nextSibling.innerHTML : 'Chọn phương án di chuyển';
  }
  // Danh sách phương án di chuyển: mở ra, thu lại
  function xo(mo) {
    var ds = hop.querySelector('.xn-ds');
    if (!ds || ds.hidden === !mo) return;
    ds.hidden = !mo;
    hop.querySelector('.xn-nut').setAttribute('aria-expanded', String(mo));
    if (!mo) return;
    (ds.querySelector(':checked') || ds.querySelector('input')).focus({ preventScroll: true });
    ds.scrollIntoView({ block: 'nearest' });
  }

  function mo(e) {
    e.preventDefault();
    if (!hop) dung();
    var k = maKhach(), v = cu();
    form.hidden = false;
    hop.querySelector('.xn-xong').hidden = true;
    form.querySelector('.xn-loi').textContent = '';
    form.querySelector('.xn-khach').hidden = !k;
    form.querySelector('.xn-khach b').textContent = k ? document.querySelector('[data-guest]').textContent : '';
    o('ten').hidden = !!k;
    if (v.xong) {
      ['ten', 'songuoi', 'loinhan'].forEach(function (n) { form.elements[n].value = v[n] || ''; });
      ['thamdu', 'dichuyen'].forEach(function (n) {
        Array.prototype.forEach.call(form.querySelectorAll('[name="' + n + '"]'), function (r) { r.checked = r.value === v[n]; });
      });
    }
    anHien();
    xo(false);
    truoc = document.activeElement;
    hop.hidden = false;
    document.body.classList.add('lb-lock');
    hop.querySelector('.xn-hop').scrollTop = 0;
    requestAnimationFrame(function () { hop.classList.add('is-open'); });
    hop.querySelector('.xn-hop').focus({ preventScroll: true });
  }
  function dong() {
    hop.classList.remove('is-open');
    document.body.classList.remove('lb-lock');
    setTimeout(function () { hop.hidden = true; }, 280);
    if (truoc) truoc.focus({ preventScroll: true });
  }
  // Esc để đóng; Tab chỉ chạy vòng trong hộp
  function phim(e) {
    if (e.key === 'Escape') {
      var ds = hop.querySelector('.xn-ds');
      if (!ds || ds.hidden) dong(); else { xo(false); hop.querySelector('.xn-nut').focus(); }
      return;
    }
    if (e.key !== 'Tab') return;
    var ds = Array.prototype.filter.call(hop.querySelectorAll('button, input, textarea'), function (x) { return x.offsetParent && !x.disabled; });
    var dau = ds[0], cuoi = ds[ds.length - 1];
    if (e.shiftKey && (document.activeElement === dau || document.activeElement === hop.firstChild)) { e.preventDefault(); cuoi.focus(); }
    else if (!e.shiftKey && document.activeElement === cuoi) { e.preventDefault(); dau.focus(); }
  }

  function gui(e) {
    e.preventDefault();
    var loi = form.querySelector('.xn-loi'), nut = form.querySelector('.xn-gui'), k = maKhach(), di = chon('thamdu') !== 'khong';
    var v = {
      ben: ben, k: k, thamdu: chon('thamdu'), ten: k ? '' : form.elements.ten.value.trim(),
      songuoi: di ? form.elements.songuoi.value.trim() : '', dichuyen: !di ? '' : CO_XE ? chon('dichuyen') : 'tu',
      loinhan: form.elements.loinhan.value.trim(), may: ''
    };
    // một máy xác nhận hộ nhiều người bằng link chung thì mỗi tên là một dòng riêng
    v.may = (cu().ten === v.ten && cu().may) || maMay();
    var thieu = [];
    if (!k && !v.ten) thieu.push('ten');
    if (!v.thamdu) thieu.push('thamdu');
    if (di && !v.songuoi) thieu.push('songuoi');
    if (di && !v.dichuyen) thieu.push('dichuyen');
    Array.prototype.forEach.call(form.querySelectorAll('.xn-o'), function (x) { x.classList.toggle('is-thieu', thieu.indexOf(x.getAttribute('data-o')) > -1); });
    if (thieu.length) {
      loi.textContent = 'Vui lòng điền nốt phần còn thiếu nhé.';
      o(thieu[0]).querySelector('button, input').focus();
      return;
    }
    if (!GUI_VE) {
      loi.textContent = 'Phần nhận xác nhận sẽ mở trong ít ngày tới. Trong lúc chờ, bạn nhắn trực tiếp cho MT & HT giúp nhé.';
      return;
    }
    loi.textContent = '';
    nut.disabled = true;
    nut.textContent = 'Đang gửi…';
    var het = new Promise(function (_, sai) { setTimeout(function () { sai(new Error('het-gio')); }, 25000); });
    Promise.race([
      fetch(GUI_VE, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(v) })
        .then(function (r) { return r.json(); }), het
    ]).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.loi) || 'gui');
      v.xong = true;
      ghi(v);
      nhan();
      form.hidden = true;
      var x = hop.querySelector('.xn-xong');
      x.querySelector('p').textContent = v.thamdu === 'co' ? 'Gia đình đã nhận được xác nhận. Trân trọng cảm ơn và hẹn gặp nhau trong ngày vui!' : 'Gia đình đã nhận được lời nhắn. Trân trọng cảm ơn và hẹn gặp nhau vào một dịp gần nhất!';
      x.hidden = false;
      x.querySelector('button').focus({ preventScroll: true });
    }).catch(function () {
      loi.textContent = 'Chưa gửi được. Vui lòng kiểm tra mạng rồi bấm gửi lại giúp nhé.';
    }).then(function () { nut.disabled = false; nut.textContent = 'Gửi xác nhận'; });
  }

  link.addEventListener('click', mo);
  document.addEventListener('khach', nhan);
  nhan();
})();

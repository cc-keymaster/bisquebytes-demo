/* Bisque & Bytes demo: one page, everything in memory. Nothing is stored or sent. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var lang = params.get('lang') || ((navigator.language || 'de').toLowerCase().indexOf('de') === 0 ? 'de' : 'en');
  if (lang !== 'en') lang = 'de';
  var t = function (de, en) { return lang === 'en' ? en : de; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  // Sample texts are stored in the language they were created in; tx shows them in the current one.
  var PAIRS = [['Familie B.', 'Family B.'], ['Geburtstag M.', 'Birthday M.'], ['Team-Abend', 'Team night'], ['Gast L.', 'Guest L.'], ['Anna Muster', 'Anna Sample'], ['Gutschein online', 'Voucher online'], ['Verkauf an der Kasse', 'Till sale'], ['Verkauf ', 'Sale '], ['Anzahlung', 'Deposit'], ['Gutschein', 'Voucher'], ['Gast', 'Guest']];
  var tx = function (s) {
    s = String(s);
    PAIRS.forEach(function (p) { var from = t(p[1], p[0]), i = s.indexOf(from); if (i > -1) s = s.slice(0, i) + t(p[0], p[1]) + s.slice(i + from.length); });
    return s;
  };
  var money = function (n) {
    var s = Math.abs(n).toFixed(2);
    if (lang === 'de') s = s.replace('.', ',');
    return (n < -0.004 ? '−' : '') + (lang === 'en' ? '€' + s : s + ' €');
  };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var VIEWS = ['start', 'website', 'kasse', 'app', 'zahlungen', 'kataloge'];
  var METHODS = { online: ['Online', 'Online'], card: ['Karte', 'Card'], mobile: ['Mobile', 'Mobile'], cash: ['Bar', 'Cash'] };
  var STEPS = [['Erfasst', 'Registered'], ['Glasiert', 'Glazed'], ['Gebrannt', 'Fired'], ['Abholbereit', 'Ready for pickup'], ['Abgeholt', 'Picked up']];
  var COLORS = ['#1f5c4d', '#8a2f4f', '#22508f', '#33333b'];
  var S, timer;

  function day(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
  function dayLabel(n) {
    if (n === 0) return t('Heute', 'Today');
    return day(n).toLocaleDateString(t('de-DE', 'en-GB'), { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function clock() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  function fresh() {
    return {
      name: '', color: COLORS[0],
      products: PRODUCTS.map(function (p) { return { id: p[0], de: p[1], en: p[2], price: p[3], cat: p[4], stock: p[5], min: p[6], till: !!p[7] }; }),
      bookings: [
        { id: 1, offer: 'k', day: 0, time: '10:00', n: 4, name: t('Familie B.', 'Family B.'), deposit: 40, state: 'in' },
        { id: 2, offer: 'b', day: 0, time: '15:00', n: 8, name: t('Geburtstag M.', 'Birthday M.'), deposit: 80, state: 'open' },
        { id: 3, offer: 'w', day: 1, time: '17:30', n: 6, name: t('Team-Abend', 'Team night'), deposit: 60, state: 'open' }
      ],
      vouchers: [],
      works: [
        { tag: 240, id: 456, owner: t('Familie B.', 'Family B.'), step: 1 },
        { tag: 238, id: 471, owner: t('Gast L.', 'Guest L.'), step: 2 }
      ],
      messages: [],
      payments: [
        { time: '09:12', what: t('Gutschein online', 'Voucher online'), m: 'online', sum: 50 },
        { time: '09:40', what: t('Verkauf an der Kasse', 'Till sale'), m: 'card', sum: 34.8 },
        { time: '09:55', what: t('Verkauf an der Kasse', 'Till sale'), m: 'cash', sum: 13.4 }
      ],
      redeemed: 0, orders: [], closing: null,
      form: { offer: 'k', day: 0, time: '15:00', n: 2, name: t('Anna Muster', 'Anna Sample') },
      lastBooking: null, lastVoucher: null, vAmount: 50,
      cat: 'k', cart: {}, booking: null, voucher: null, paying: null, receipt: null,
      tab: 'b', search: '', filter: 'all', nextId: 4, nextTag: 241, nextOrder: 101, guide: true
    };
  }

  /* ---------- helpers on the state ---------- */
  var find = function (list, key, v) { return list.filter(function (x) { return String(x[key]) === String(v); })[0]; };
  var prod = function (id) { return find(S.products, 'id', id); };
  var label = function (p) { return t(p.de, p.en); };
  var offer = function (k) { return OFFERS.filter(function (o) { return o[0] === k; })[0]; };
  var studio = function () { return S.name || t('Muster-Atelier', 'Sample Studio'); };
  var mine = function (b) { return b.mine; };
  function free(d, time) {
    return SEATS - S.bookings.reduce(function (a, b) { return a + (b.day === d && b.time === time ? b.n : 0); }, 0);
  }
  function cartSum() {
    var sum = 0;
    Object.keys(S.cart).forEach(function (id) { sum += prod(id).price * S.cart[id]; });
    sum = r2(sum);
    var b = S.booking && find(S.bookings, 'id', S.booking);
    var dep = b ? Math.min(b.deposit, sum) : 0;
    var v = S.voucher && find(S.vouchers, 'code', S.voucher);
    var vo = v ? Math.min(v.left, r2(sum - dep)) : 0;
    return { sum: sum, dep: dep, vou: vo, total: r2(sum - dep - vo), b: b, v: v };
  }
  function low() { return S.products.filter(function (p) { return p.till && p.stock !== null && p.stock + onOrder(p.id) <= p.min; }); }
  function onOrder(id) {
    return S.orders.reduce(function (a, o) { return a + (o.done ? 0 : o.lines.reduce(function (x, l) { return x + (l.id === id ? l.n : 0); }, 0)); }, 0);
  }
  function suggest(p) { return Math.max(6, Math.ceil((p.min * 2 - p.stock) / 6) * 6); }
  function msg(de, en) { S.messages.unshift({ time: clock(), de: de, en: en }); }
  function toast(text) {
    var el = $('#toast'); el.textContent = text; el.className = 'on';
    clearTimeout(timer); timer = setTimeout(function () { el.className = ''; }, 3600);
  }

  /* ---------- guided tour ---------- */
  var TOUR = [
    ['website', 'Buchen Sie als Gast einen Tisch.', 'Book a table as a guest.', function () { return S.bookings.some(mine); }],
    ['kasse', 'Die Buchung ist schon an der Kasse. Checken Sie den Gast ein.', 'The booking is already at the till. Check the guest in.', function () { return S.bookings.some(function (b) { return b.mine && b.state !== 'open'; }); }],
    ['kasse', 'Tippen Sie auf eine Keramik und kassieren Sie.', 'Tap a ceramic piece and take the payment.', function () { return S.works.some(mine); }],
    ['app', 'Bringen Sie das Werk in der Team-App bis «Abholbereit».', 'Move the artwork to “Ready for pickup” in the team app.', function () { return S.works.some(function (w) { return w.mine && w.step >= 3; }); }],
    ['app', 'Der Gast ist benachrichtigt. Scannen Sie den QR-Code zur Übergabe.', 'The guest has been notified. Scan the QR code to hand it over.', function () { return S.works.some(function (w) { return w.mine && w.step === 4; }); }],
    ['kataloge', 'Der Bestand ist knapp. Bestellen Sie mit einem Klick nach.', 'Stock is low. Reorder with one click.', function () { return S.orders.length > 0; }],
    ['kataloge', 'Die Lieferung ist da. Buchen Sie den Wareneingang.', 'The delivery is here. Book it in.', function () { return S.orders.some(function (o) { return o.done; }); }],
    ['zahlungen', 'Feierabend. Machen Sie den Tagesabschluss.', 'Closing time. Run the daily closing.', function () { return !!S.closed; }]
  ];
  function tourAt() { for (var i = 0; i < TOUR.length; i++) if (!TOUR[i][3]()) return i; return TOUR.length; }
  var pulse = function (n) { return S.guide && tourAt() === n - 1 ? ' pulse' : ''; };

  /* ---------- small drawing helpers ---------- */
  var mark = '<svg class="mk" aria-hidden="true"><use href="#bbMark"/></svg>';
  function pic(id, alt) { return '<img src="img/' + id + '.jpg" alt="' + esc(alt || '') + '" width="120" height="120">'; }
  // decorative pattern, not a readable code
  function qr(seed) {
    var out = '', n = 13, x = seed * 7919 + 13;
    var corner = function (i, j) { return (i < 4 && j < 4) || (i > 8 && j < 4) || (i < 4 && j > 8); };
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      x = (x * 1103515245 + 12345) % 2147483648;
      if (!corner(i, j) && x % 100 < 48) out += '<rect x="' + i + '" y="' + j + '" width="1" height="1"/>';
    }
    [[0, 0], [10, 0], [0, 10]].forEach(function (p) {
      out += '<path fill-rule="evenodd" d="M' + p[0] + ' ' + p[1] + 'h3v3h-3zM' + (p[0] + .6) + ' ' + (p[1] + .6) + 'h1.8v1.8h-1.8z"/><rect x="' + (p[0] + 1) + '" y="' + (p[1] + 1) + '" width="1" height="1"/>';
    });
    return '<svg class="qr" viewBox="-1 -1 15 15" aria-hidden="true" fill="#1f1550">' + out + '</svg>';
  }
  function imgs(list, x, y, s, gap, cols) {
    return list.map(function (id, i) {
      var px = x + (i % cols) * (s + gap), py = y + Math.floor(i / cols) * (s + gap);
      return '<rect x="' + px + '" y="' + py + '" width="' + s + '" height="' + s + '" rx="3" fill="#fff" stroke="#e2dbd0"/><image href="img/' + id + '.jpg" x="' + (px + 2) + '" y="' + (py + 2) + '" width="' + (s - 4) + '" height="' + (s - 4) + '"/>';
    }).join('');
  }
  var ART = {
    website: function () {
      return '<svg viewBox="0 0 220 150"><rect x="26" y="8" width="168" height="112" rx="8" fill="#120838"/><rect x="33" y="15" width="154" height="98" rx="2" fill="#fff"/><rect x="33" y="15" width="154" height="46" fill="' + S.color + '"/><rect x="43" y="24" width="62" height="7" rx="2" fill="#fff"/><rect x="43" y="36" width="44" height="4" rx="2" fill="#fff" opacity=".65"/><rect x="43" y="46" width="34" height="9" rx="2" fill="#ecdb92"/>' + imgs([453, 459, 438, 465], 41, 68, 32, 4, 4) + '<path d="M8 120h204l-9 13a6 6 0 0 1-5 3H22a6 6 0 0 1-5-3z" fill="#cfc8e6"/><rect x="90" y="120" width="40" height="5" rx="2" fill="#a79dcd"/></svg>';
    },
    kasse: function () {
      return '<svg viewBox="0 0 220 150"><path d="M72 4h70v34H72z" fill="#fff" stroke="#e2dbd0"/><path d="M80 12h34M80 19h50M80 26h42" stroke="#8c85a8" stroke-width="2.5"/><rect x="18" y="26" width="184" height="98" rx="10" fill="#120838"/><rect x="26" y="34" width="168" height="82" rx="3" fill="#fbf9f5"/>' + imgs([538, 518, 459, 451, 438, 453], 31, 38, 34, 4, 3) + '<rect x="148" y="38" width="42" height="74" rx="2" fill="#fff" stroke="#e2dbd0"/><path d="M153 47h26M153 55h32M153 63h22" stroke="#8c85a8" stroke-width="2.5"/><rect x="153" y="95" width="32" height="12" rx="2" fill="#22106a"/><path d="M78 124h64l10 18H68z" fill="#cfc8e6"/></svg>';
    },
    app: function () {
      return '<svg viewBox="0 0 220 150"><rect x="72" y="2" width="76" height="146" rx="13" fill="#120838"/><rect x="78" y="9" width="64" height="132" rx="7" fill="#fbf9f5"/><rect x="78" y="9" width="64" height="20" rx="7" fill="' + S.color + '"/><rect x="85" y="17" width="34" height="4" rx="2" fill="#fff"/><image href="img/453.jpg" x="87" y="34" width="46" height="46"/><g transform="translate(94 84) scale(2.3)">' + qr(5).replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g><rect x="85" y="121" width="50" height="13" rx="3" fill="#ecdb92"/><path d="M104 127l4 4 8-8" fill="none" stroke="#22106a" stroke-width="2.4"/></svg>';
    },
    zahlungen: function () {
      return '<svg viewBox="0 0 220 150"><g transform="rotate(-14 62 92)"><rect x="14" y="62" width="104" height="66" rx="8" fill="url(#bbGold)"/><rect x="26" y="78" width="18" height="14" rx="3" fill="#80601f" opacity=".7"/><path d="M26 106h58M26 115h34" stroke="#80601f" stroke-width="4" opacity=".7"/></g><rect x="104" y="8" width="76" height="136" rx="11" fill="#120838"/><rect x="111" y="17" width="62" height="50" rx="3" fill="#fbf9f5"/><path d="M130 42a16 16 0 0 1 24 0M135 48a9 9 0 0 1 14 0M123 35a26 26 0 0 1 38 0" fill="none" stroke="#22106a" stroke-width="3.4" stroke-linecap="round"/><circle cx="142" cy="55" r="3" fill="#22106a"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '<rect x="' + (114 + (i % 3) * 20) + '" y="' + (76 + Math.floor(i / 3) * 15) + '" width="16" height="10" rx="2" fill="#4c3c96"/>'; }).join('') + '<rect x="114" y="124" width="56" height="11" rx="2" fill="#2a7a4c"/></svg>';
    },
    kataloge: function () {
      return '<svg viewBox="0 0 220 150"><path d="M110 24C86 8 46 8 14 18v112c32-10 72-10 96 6 24-16 64-16 96-6V18c-32-10-72-10-96 6z" fill="#120838"/><path d="M107 28C86 15 52 15 22 23v97c30-7 64-6 85 7zM113 28c21-13 55-13 85-5v97c-30-7-64-6-85 7z" fill="#fff"/>' + imgs([475, 460, 537, 532], 30, 28, 34, 4, 2) + imgs([533, 476, 464, 541], 120, 28, 34, 4, 2) + '</svg>';
    }
  };
  var PARTS = [
    ['kasse', 'Sunmi Kasse', 'Sunmi till', 'Kasse, Scanner und Drucker in einem Gerät', 'Till, scanner and printer in one device'],
    ['app', 'Ihre App', 'Your app', 'In Ihrem Namen, für Gäste und Team', 'In your name, for guests and team'],
    ['zahlungen', 'Zahlungen', 'Payments', 'Karte, Mobile, Bar und Gutschein', 'Card, mobile, cash and voucher'],
    ['kataloge', 'Kataloge', 'Catalogues', 'Grosshändler-Sortiment direkt an der Kasse', 'Wholesaler range right at the till'],
    ['website', 'Ihre Website', 'Your website', 'Buchung und Gutscheine rund um die Uhr', 'Bookings and vouchers around the clock']
  ];

  /* ---------- views ---------- */
  var V = {};
  V.start = function () {
    return '<section class="hero"><div class="wrap"><p class="soon">' + t('Klickbare Demo', 'Interactive demo') + '</p><h1>' + t('Ein Studio. Fünf Teile. Alles verbunden.', 'One studio. Five parts. All connected.') + '</h1>' +
      '<p class="lead">' + t('Probieren Sie aus, wie eine Buchung von der Website zur Kasse, in die App und bis zum Tagesabschluss läuft.', 'See how a booking travels from the website to the till, into the app and through to the daily closing.') + '</p>' +
      '<div class="ring"><svg class="orbit" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="50" cy="50" rx="36" ry="35" fill="none" stroke="url(#bbGold)" stroke-width="1.6" vector-effect="non-scaling-stroke" pathLength="100"/></svg>' +
      '<div class="hub">' + mark + '<b>' + esc(S.name || t('Ihr Studio', 'Your studio')) + '</b></div>' +
      PARTS.map(function (p, i) {
        return '<a class="node n' + i + '" href="#' + p[0] + '">' + ART[p[0]]() + '<strong>' + t(p[1], p[2]) + '</strong><span>' + t(p[3], p[4]) + '</span></a>';
      }).join('') + '</div><p class="center"><a class="cta" href="#' + (TOUR[tourAt()] || TOUR[0])[0] + '" data-a="tour">' + t('Rundgang starten', 'Start the tour') + '</a></p></div></section>';
  };

  function head(title, text) { return '<div class="wrap vhead"><h1>' + title + '</h1><p>' + text + '</p></div>'; }
  var chip = function (a, v, on, html, dis) { return '<button type="button" class="chip" data-a="' + a + '" data-v="' + v + '" aria-pressed="' + !!on + '"' + (dis ? ' disabled' : '') + '>' + html + '</button>'; };

  V.website = function () {
    var f = S.form, o = offer(f.offer), left = free(f.day, f.time);
    var done = S.lastBooking && find(S.bookings, 'id', S.lastBooking);
    var v = S.lastVoucher && find(S.vouchers, 'code', S.lastVoucher);
    return head(t('Ihre Website', 'Your website'), t('So sehen Ihre Gäste das Studio. Tragen Sie Ihren Namen ein und wählen Sie eine Farbe: Website, Kasse und App passen sich an.', 'This is what your guests see. Enter your name and pick a colour: website, till and app all follow.')) +
      '<div class="wrap"><div class="brandbar"><label>' + t('Studioname', 'Studio name') + ' <input data-i="name" maxlength="28" value="' + esc(S.name) + '" placeholder="' + esc(t('Muster-Atelier', 'Sample Studio')) + '"></label><div class="swatches" role="group" aria-label="' + t('Farbe', 'Colour') + '">' +
      COLORS.map(function (c, i) { return '<button type="button" data-a="color" data-v="' + c + '" style="background:' + c + '" aria-pressed="' + (c === S.color) + '" aria-label="' + t('Farbe ', 'Colour ') + (i + 1) + '"></button>'; }).join('') + '</div></div>' +
      '<div class="browser"><div class="bar" aria-hidden="true"><i></i><i></i><i></i><span>www.' + t('ihr-studio', 'your-studio') + '.example</span></div>' +
      '<div class="site-hero"><div><h2>' + esc(studio()) + '</h2><p>' + t('Keramik bemalen, Workshops und Geburtstage.', 'Ceramic painting, workshops and birthdays.') + '</p></div><div class="site-pics">' + pic(453) + pic(438) + pic(459) + '</div></div>' +
      '<div class="site-body"><div class="booking' + pulse(1) + '"><h3>' + t('Tisch buchen', 'Book a table') + '</h3>' +
      (done ? '<div class="ok"><b>' + t('Gebucht!', 'Booked!') + '</b><p>' + esc(tx(done.name)) + ', ' + dayLabel(done.day) + ' ' + done.time + ', ' + done.n + ' ' + t('Personen', 'people') + '. ' + t('Anzahlung', 'Deposit') + ' ' + money(done.deposit) + '.</p><p class="links"><a href="#kasse">' + t('An der Kasse ansehen', 'See it at the till') + '</a> <a href="#app">' + t('In der App ansehen', 'See it in the app') + '</a></p><button type="button" class="ghost" data-a="again">' + t('Weitere Buchung', 'Another booking') + '</button></div>' :
        '<p class="fl">' + t('Angebot', 'Offer') + '</p><div class="chips">' + OFFERS.map(function (x) { return chip('offer', x[0], x[0] === f.offer, t(x[1], x[2])); }).join('') + '</div><p class="hint">' + t(o[3], o[4]) + '</p>' +
        '<p class="fl">' + t('Tag', 'Day') + '</p><div class="chips">' + [0, 1, 2, 3, 4].map(function (d) { return chip('day', d, d === f.day, dayLabel(d)); }).join('') + '</div>' +
        '<p class="fl">' + t('Uhrzeit', 'Time') + '</p><div class="chips">' + o[5].map(function (x) { var n = free(f.day, x); return chip('time', x, x === f.time, x + '<small>' + n + ' ' + t('frei', 'free') + '</small>', n < 1); }).join('') + '</div>' +
        '<div class="two"><div><p class="fl">' + t('Personen', 'People') + '</p><div class="stepper"><button type="button" data-a="n" data-v="-1" aria-label="' + t('Weniger', 'Fewer') + '">−</button><b>' + f.n + '</b><button type="button" data-a="n" data-v="1" aria-label="' + t('Mehr', 'More') + '">+</button></div></div>' +
        '<label class="fl">' + t('Name (erfunden)', 'Name (made up)') + '<input data-i="guest" maxlength="28" value="' + esc(tx(f.name)) + '" autocomplete="off"></label></div>' +
        '<button type="button" class="buy" data-a="book"' + (left < f.n ? ' disabled' : '') + '>' + (left < f.n ? t('Nicht genug Plätze frei', 'Not enough seats left') : t('Buchen, Anzahlung ', 'Book, deposit ') + money(f.n * DEPOSIT)) + '</button>') + '</div>' +
      '<div class="voucher"><h3>' + t('Gutschein schenken', 'Give a voucher') + '</h3><div class="vcard"><span>' + esc(studio()) + '</span><b>' + money(v ? v.value : S.vAmount) + '</b><small>' + (v ? v.code : t('Einlösbar an der Kasse', 'Redeem at the till')) + '</small></div>' +
      (v ? '<p>' + t('Der Gutschein liegt in der App und kann an der Kasse eingelöst werden.', 'The voucher is in the app and can be redeemed at the till.') + '</p><button type="button" class="ghost" data-a="vagain">' + t('Weiterer Gutschein', 'Another voucher') + '</button>' :
        '<div class="chips">' + [25, 50, 100].map(function (a) { return chip('vamount', a, a === S.vAmount, money(a).replace(/[.,]00/, '')); }).join('') + '</div><button type="button" class="buy" data-a="vbuy">' + t('Gutschein kaufen', 'Buy voucher') + '</button>') +
      '</div></div></div></div>';
  };

  function bookingRow(b) {
    return '<li><div><b>' + b.time + ' ' + esc(tx(b.name)) + '</b><span>' + dayLabel(b.day) + ', ' + t(offer(b.offer)[1], offer(b.offer)[2]) + ', ' + b.n + ' ' + t('Pers.', 'ppl') + '</span></div>' +
      (b.state === 'open' ? '<button type="button" class="' + (b.mine ? 'x' + pulse(2) : '') + '" data-a="checkin" data-v="' + b.id + '">' + t('Einchecken', 'Check in') + '</button>' :
        b.state === 'in' ? (S.booking === b.id ? '<em>' + t('Im Bon', 'On the bill') + '</em>' : '<button type="button" data-a="bill" data-v="' + b.id + '">' + t('Kassieren', 'Bill') + '</button>') : '<em>' + t('Bezahlt', 'Paid') + '</em>') + '</li>';
  }
  V.kasse = function () {
    var c = cartSum(), ids = Object.keys(S.cart), r = S.receipt;
    var list = S.products.filter(function (p) { return p.till && p.cat === S.cat; });
    var vs = S.vouchers.filter(function (v) { return v.left > 0; });
    var side;
    if (S.paying) side = '<div class="paying"><div class="spin"></div><b>' + (S.paying === 'cash' ? t('Schublade offen', 'Drawer open') : S.paying === 'card' ? t('Karte vorhalten', 'Hold the card here') : t('Handy vorhalten', 'Hold the phone here')) + '</b><span>' + money(c.total) + '</span></div>';
    else if (r) side = '<div class="receipt"><b>' + esc(studio()) + '</b><small>' + t('Demo-Beleg, kein Kassenbeleg', 'Demo receipt, not valid') + '</small>' + r.lines.map(function (l) { return '<p><span>' + (l[0] ? l[0] + ' × ' + label(prod(l[1])) : l[1] === 'd' ? t('Anzahlung', 'Deposit') : t('Gutschein', 'Voucher')) + '</span><span>' + money(l[2]) + '</span></p>'; }).join('') + '<p class="sum"><span>' + t('Bezahlt', 'Paid') + (r.m ? ' (' + t(METHODS[r.m][0], METHODS[r.m][1]) + ')' : '') + '</span><span>' + money(r.total) + '</span></p>' +
      (r.tags.length ? '<div class="tags">' + r.tags.map(function (n) { return '<div>' + qr(n) + '<small>' + t('Laufzettel ', 'Tag ') + n + '</small></div>'; }).join('') + '</div>' : '') + '</div><div class="after">' + (r.tags.length ? '<a class="buy" href="#app">' + t('Werk in der App verfolgen', 'Follow the artwork in the app') + '</a>' : '') + '<button type="button" class="ghost" data-a="newsale">' + t('Neuer Verkauf', 'New sale') + '</button></div>';
    else side = '<h3>' + (c.b ? esc(tx(c.b.name)) : t('Bon', 'Bill')) + '</h3>' + (ids.length ? '<ul class="lines">' + ids.map(function (id) {
      var p = prod(id);
      return '<li><span>' + label(p) + '</span><span class="q"><button type="button" data-a="less" data-v="' + id + '" aria-label="' + t('Weniger', 'Fewer') + '">−</button>' + S.cart[id] + '<button type="button" data-a="add" data-v="' + id + '" aria-label="' + t('Mehr', 'More') + '">+</button></span><b>' + money(p.price * S.cart[id]) + '</b></li>';
    }).join('') + '</ul>' : '<p class="empty">' + t('Tippen Sie auf ein Produkt.', 'Tap a product.') + '</p>') +
      (c.dep ? '<p class="row"><span>' + t('Anzahlung von der Website', 'Deposit from the website') + '</span><b>' + money(-c.dep) + '</b></p>' : '') +
      (c.vou ? '<p class="row"><span>' + t('Gutschein ', 'Voucher ') + S.voucher + '</span><b>' + money(-c.vou) + '</b></p>' : '') +
      '<p class="total"><span>' + t('Summe', 'Total') + '</span><b>' + money(c.total) + '</b></p>' +
      (vs.length && !S.voucher && ids.length ? vs.map(function (v) { return '<button type="button" class="ghost" data-a="redeem" data-v="' + v.code + '">' + t('Gutschein scannen: ', 'Scan voucher: ') + money(v.left) + '</button>'; }).join('') : '') +
      '<div class="pay">' + (ids.length && c.total === 0 ? '<button type="button" class="wide" data-a="pay" data-v="none">' + t('Abschliessen', 'Finish') + '</button>' :
        ['card', 'mobile', 'cash'].map(function (m) { return '<button type="button" data-a="pay" data-v="' + m + '"' + (ids.length ? '' : ' disabled') + '>' + t(METHODS[m][0], METHODS[m][1]) + '</button>'; }).join('')) + '</div>';
    return head(t('Ihre Kasse', 'Your till'), t('Auf dem Sunmi V3 Mix: ein Gerät mit 10-Zoll-Touchscreen, Scanner und Bondrucker. Buchungen von der Website sind sofort da.', 'On the Sunmi V3 Mix: one device with a 10-inch touchscreen, scanner and receipt printer. Website bookings show up at once.')) +
      '<div class="wrap"><div class="till"><div class="screen"><div class="tbar">' + mark + '<b>' + esc(studio()) + '</b><span>' + clock() + '</span></div><div class="tgrid"><div class="tmain">' +
      '<details class="guests" open><summary>' + t('Buchungen', 'Bookings') + '</summary><ul>' + S.bookings.slice().sort(function (a, b) { return (b.mine && b.state === 'open' ? 1 : 0) - (a.mine && a.state === 'open' ? 1 : 0) || a.day - b.day || (a.time < b.time ? -1 : 1); }).map(bookingRow).join('') + '</ul></details>' +
      '<div class="chips">' + [['k', 'Keramik', 'Ceramics'], ['g', 'Café', 'Café'], ['m', 'Weiteres', 'More']].map(function (x) { return chip('cat', x[0], x[0] === S.cat, t(x[1], x[2])); }).join('') + '<a class="chip link" href="#kataloge">' + t('Grosshändler-Katalog', 'Wholesaler catalogue') + '</a></div>' +
      '<div class="tiles' + pulse(3) + '">' + list.map(function (p) {
        var out = p.stock !== null && p.stock - (S.cart[p.id] || 0) < 1;
        return '<button type="button" class="tile" data-a="add" data-v="' + p.id + '"' + (out || S.paying ? ' disabled' : '') + '>' + pic(p.id) + '<span>' + label(p) + '</span><b>' + money(p.price) + '</b>' + (p.stock === null ? '' : '<small class="' + (p.stock <= p.min ? 'low' : '') + '">' + p.stock + ' ' + t('da', 'left') + '</small>') + '</button>';
      }).join('') + '</div></div><div class="tside">' + side + '</div></div></div></div></div>';
  };

  V.app = function () {
    var my = S.bookings.filter(mine), vs = S.vouchers, ws = S.works.filter(mine), body;
    if (S.tab === 'b') body = my.length ? my.map(function (b) { return '<div class="card"><b>' + t(offer(b.offer)[1], offer(b.offer)[2]) + '</b><p>' + dayLabel(b.day) + ', ' + b.time + ', ' + b.n + ' ' + t('Personen', 'people') + '</p><em>' + (b.state === 'open' ? t('Bestätigt', 'Confirmed') : t('Eingecheckt', 'Checked in')) + '</em></div>'; }).join('') : '<p class="empty">' + t('Noch keine Buchung.', 'No bookings yet.') + ' <a href="#website">' + t('Tisch buchen', 'Book a table') + '</a></p>';
    if (S.tab === 'v') body = vs.length ? vs.map(function (v) { return '<div class="vcard"><span>' + esc(studio()) + '</span><b>' + money(v.left) + '</b><small>' + v.code + (v.given ? ', ' + t('verschenkt', 'given away') : '') + '</small></div>' + (v.given || !v.left ? '' : '<button type="button" class="ghost" data-a="give" data-v="' + v.code + '">' + t('An Freunde verschenken', 'Give to a friend') + '</button>'); }).join('') : '<p class="empty">' + t('Noch kein Gutschein.', 'No vouchers yet.') + ' <a href="#website">' + t('Gutschein kaufen', 'Buy a voucher') + '</a></p>';
    if (S.tab === 'w') body = ws.length ? ws.map(function (w) { return '<div class="card work">' + pic(w.id) + '<div><b>' + label(prod(w.id)) + '</b><p>' + t('Laufzettel ', 'Tag ') + w.tag + '</p></div>' + qr(w.tag) + '<ol>' + STEPS.map(function (s, i) { return '<li class="' + (i <= w.step ? 'on' : '') + '">' + t(s[0], s[1]) + '</li>'; }).join('') + '</ol></div>'; }).join('') : '<p class="empty">' + t('Noch kein Werk. Sobald an der Kasse Keramik verkauft wird, erscheint sie hier.', 'No artwork yet. As soon as ceramics are sold at the till, they appear here.') + ' <a href="#kasse">' + t('Zur Kasse', 'Go to the till') + '</a></p>';
    if (S.tab === 'm') body = S.messages.length ? S.messages.map(function (m) { return '<div class="msg"><small>' + m.time + '</small><p>' + t(m.de, m.en) + '</p></div>'; }).join('') : '<p class="empty">' + t('Noch keine Nachrichten.', 'No messages yet.') + '</p>';
    var open = S.works.filter(function (w) { return w.step < 4; });
    var first = open.filter(mine)[0];
    return head(t('Ihre App', 'Your app'), t('Eine App in Ihrem Namen. Der Gast sieht seine Buchung und sein Werk, Ihr Team steuert den Brennprozess.', 'One app in your name. The guest sees the booking and the artwork, your team runs the kiln process.')) +
      '<div class="wrap phones"><div><h2>' + t('Gast', 'Guest') + '</h2><div class="phone"><div class="pbar"><b>' + esc(studio()) + '</b></div><div class="tabs" role="group">' +
      [['b', 'Buchungen', 'Bookings'], ['v', 'Gutscheine', 'Vouchers'], ['w', 'Werke', 'Artworks'], ['m', 'Post', 'Inbox']].map(function (x) { return '<button type="button" data-a="tab" data-v="' + x[0] + '" aria-pressed="' + (S.tab === x[0]) + '">' + t(x[1], x[2]) + (x[0] === 'm' && S.messages.length ? ' <i>' + S.messages.length + '</i>' : '') + '</button>'; }).join('') + '</div><div class="pbody">' + body + '</div></div></div>' +
      '<div><h2>' + t('Team', 'Team') + '</h2><div class="phone"><div class="pbar"><b>' + t('Brennprozess', 'Kiln process') + '</b></div><div class="pbody">' + (open.length ? open.map(function (w) {
        var next = w.step === 3 ? t('QR scannen und übergeben', 'Scan QR and hand over') : t('Weiter: ', 'Next: ') + t(STEPS[w.step + 1][0], STEPS[w.step + 1][1]);
        return '<div class="card work">' + pic(w.id) + '<div><b>' + label(prod(w.id)) + '</b><p>' + t('Laufzettel ', 'Tag ') + w.tag + ', ' + esc(tx(w.owner)) + '</p></div><em class="st' + w.step + '">' + t(STEPS[w.step][0], STEPS[w.step][1]) + '</em><button type="button" class="buy' + (w === first ? pulse(4) + pulse(5) : '') + '" data-a="step" data-v="' + w.tag + '">' + next + '</button></div>';
      }).join('') : '<p class="empty">' + t('Alle Werke sind abgeholt.', 'All artworks have been picked up.') + '</p>') + '</div></div></div></div>';
  };

  function sums() {
    var m = { online: 0, card: 0, mobile: 0, cash: 0 }, all = 0;
    S.payments.forEach(function (p) { m[p.m] = r2(m[p.m] + p.sum); all = r2(all + p.sum); });
    return { m: m, all: all };
  }
  V.zahlungen = function () {
    var s = sums();
    return head(t('Zahlungen und Abschluss', 'Payments and closing'), t('Jede Zahlung landet an einer Stelle, egal ob online, per Karte, mobil oder bar. Am Abend genügt ein Klick.', 'Every payment ends up in one place, whether online, by card, mobile or cash. One click closes the day.')) +
      '<div class="wrap"><div class="kpis"><div class="main"><span>' + t('Eingenommen heute', 'Received today') + '</span><b>' + money(s.all) + '</b></div>' + Object.keys(METHODS).map(function (k) { return '<div><span>' + t(METHODS[k][0], METHODS[k][1]) + '</span><b>' + money(s.m[k]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="split"><section class="panel"><h2>' + t('Zahlungen heute', 'Payments today') + '</h2><ul class="plist">' + S.payments.slice().reverse().map(function (p) { return '<li><time>' + p.time + '</time><span>' + esc(tx(p.what)) + '</span><em>' + t(METHODS[p.m][0], METHODS[p.m][1]) + '</em><b>' + money(p.sum) + '</b></li>'; }).join('') + '</ul></section>' +
      '<section class="panel"><h2>' + t('Tagesabschluss', 'Daily closing') + '</h2>' + (S.closing ? '<dl class="close"><div><dt>' + t('Anfangsbestand Bar', 'Opening cash') + '</dt><dd>' + money(CASH_FLOAT) + '</dd></div><div><dt>' + t('Bareinnahmen', 'Cash taken') + '</dt><dd>' + money(S.closing.m.cash) + '</dd></div><div><dt>' + t('Soll in der Schublade', 'Expected in the drawer') + '</dt><dd><b>' + money(CASH_FLOAT + S.closing.m.cash) + '</b></dd></div><div><dt>' + t('Karte, Mobile und Online', 'Card, mobile and online') + '</dt><dd>' + money(r2(S.closing.all - S.closing.m.cash)) + '</dd></div><div><dt>' + t('Gutscheine eingelöst', 'Vouchers redeemed') + '</dt><dd>' + money(S.redeemed) + '</dd></div></dl><p class="okline">' + t('Abgeschlossen um ', 'Closed at ') + S.closing.time + '</p><button type="button" class="ghost" data-a="csv">' + t('Export für die Buchhaltung (CSV)', 'Export for accounting (CSV)') + '</button>' :
        '<p>' + t('Die Demo zählt alle Zahlungen zusammen und zeigt, wie viel Bargeld in der Schublade sein muss.', 'The demo adds up all payments and shows how much cash should be in the drawer.') + '</p><button type="button" class="buy' + pulse(8) + '" data-a="close">' + t('Tag abschliessen', 'Close the day') + '</button>') + '</section></div></div>';
  };

  V.kataloge = function () {
    var l = low(), q = S.search.trim().toLowerCase();
    var list = S.products.filter(function (p) {
      return p.stock !== null && (S.filter === 'all' || (S.filter === 'new') === !p.till) && (!q || (p.de + ' ' + p.en).toLowerCase().indexOf(q) > -1);
    });
    return head(t('Grosshändler-Kataloge', 'Wholesaler catalogues'), t('Das Sortiment Ihrer Lieferanten ist hinterlegt. Verkauft die Kasse ein Stück, sinkt der Bestand und der Bestellvorschlag schreibt sich selbst.', 'Your suppliers’ range is loaded. When the till sells a piece, stock goes down and the order suggestion writes itself.')) +
      '<div class="wrap"><div class="split"><section class="panel"><h2>' + t('Bestellvorschlag', 'Suggested order') + '</h2>' + (l.length ? '<ul class="olist">' + l.map(function (p) { return '<li>' + pic(p.id) + '<span>' + label(p) + '<small>' + t('noch ', '') + p.stock + t('', ' left') + ', ' + t('Mindestbestand ', 'minimum ') + p.min + '</small></span><b>' + suggest(p) + ' ' + t('Stk.', 'pcs') + '</b></li>'; }).join('') + '</ul><button type="button" class="buy' + pulse(6) + '" data-a="order">' + t('Beim Grosshändler bestellen', 'Order from the wholesaler') + '</button>' : '<p class="empty">' + t('Alles ausreichend da oder schon bestellt.', 'Everything is in stock or already ordered.') + '</p>') + '</section>' +
      '<section class="panel"><h2>' + t('Bestellungen', 'Orders') + '</h2>' + (S.orders.length ? '<ul class="olist">' + S.orders.map(function (o) { return '<li><span>' + t('Bestellung ', 'Order ') + o.no + '<small>' + o.lines.map(function (x) { return x.n + ' × ' + label(prod(x.id)); }).join(', ') + '</small></span>' + (o.done ? '<em>' + t('Eingebucht', 'Booked in') + '</em>' : '<button type="button" class="buy' + pulse(7) + '" data-a="receive" data-v="' + o.no + '">' + t('Wareneingang buchen', 'Book delivery in') + '</button>') + '</li>'; }).join('') + '</ul>' : '<p class="empty">' + t('Noch keine Bestellung.', 'No orders yet.') + '</p>') + '</section></div>' +
      '<div class="catbar"><h2>' + t('Katalog', 'Catalogue') + '</h2><div class="chips">' + [['all', 'Alle', 'All'], ['in', 'In der Kasse', 'In the till'], ['new', 'Neu entdecken', 'Discover']].map(function (x) { return chip('filter', x[0], x[0] === S.filter, t(x[1], x[2])); }).join('') + '</div><input type="search" data-i="search" value="' + esc(S.search) + '" placeholder="' + t('Suchen, z. B. Vase', 'Search, e.g. vase') + '" aria-label="' + t('Katalog durchsuchen', 'Search the catalogue') + '"></div>' +
      '<div class="cgrid">' + (list.length ? list.map(function (p) {
        return '<div class="citem">' + pic(p.id) + '<b>' + label(p) + '</b><span>' + t('Verkaufspreis ', 'Sales price ') + money(p.price) + '</span>' + (p.till ? '<em>' + p.stock + ' ' + t('auf Lager', 'in stock') + (onOrder(p.id) ? ', ' + onOrder(p.id) + ' ' + t('bestellt', 'on order') : '') + '</em>' : '<button type="button" class="ghost" data-a="adopt" data-v="' + p.id + '">' + t('In die Kasse übernehmen', 'Add to the till') + '</button>') + '</div>';
      }).join('') : '<p class="empty">' + t('Nichts gefunden.', 'Nothing found.') + '</p>') + '</div></div>';
  };

  /* ---------- actions ---------- */
  var A = {
    lang: function (v) { lang = v; },
    reset: function () { S = fresh(); S.guide = true; location.hash = '#start'; toast(t('Die Demo beginnt von vorn.', 'The demo starts over.')); },
    tour: function () { S.guide = true; },
    hide: function () { S.guide = !S.guide; },
    color: function (v) { if (COLORS.indexOf(v) > -1) S.color = v; },
    offer: function (v) { S.form.offer = v; var ts = offer(v)[5]; if (ts.indexOf(S.form.time) < 0) S.form.time = ts[0]; },
    day: function (v) { S.form.day = +v; },
    time: function (v) { S.form.time = v; },
    n: function (v) { S.form.n = Math.min(12, Math.max(1, S.form.n + +v)); },
    book: function () {
      var f = S.form; if (free(f.day, f.time) < f.n) return;
      var b = { id: S.nextId++, offer: f.offer, day: f.day, time: f.time, n: f.n, name: f.name.trim() || t('Anna Muster', 'Anna Sample'), deposit: f.n * DEPOSIT, state: 'open', mine: true };
      S.bookings.push(b); S.lastBooking = b.id; S.tab = 'b';
      pay(t('Anzahlung ', 'Deposit ') + b.name, 'online', b.deposit);
      msg('Ihre Buchung ist bestätigt. Wir freuen uns auf Sie!', 'Your booking is confirmed. See you soon!');
      toast(t('Gebucht. Kasse und App wissen Bescheid.', 'Booked. The till and the app already know.'));
    },
    again: function () { S.lastBooking = null; },
    vamount: function (v) { S.vAmount = +v; },
    vbuy: function () {
      var v = { code: 'DEMO-' + (4120 + S.vouchers.length * 37), value: S.vAmount, left: S.vAmount };
      S.vouchers.push(v); S.lastVoucher = v.code; pay(t('Gutschein online', 'Voucher online'), 'online', v.value);
      msg('Ihr Gutschein ist da. Sie können ihn in der App verschenken.', 'Your voucher is here. You can give it away in the app.');
      toast(t('Gutschein gekauft.', 'Voucher bought.'));
    },
    vagain: function () { S.lastVoucher = null; },
    give: function (c) { find(S.vouchers, 'code', c).given = true; toast(t('Verschenkt. Einlösbar bleibt er an der Kasse.', 'Given away. It can still be redeemed at the till.')); },
    cat: function (v) { S.cat = v; },
    checkin: function (id) { var b = find(S.bookings, 'id', id); b.state = 'in'; startBill(b); toast(t('Eingecheckt. Der Bon ist offen.', 'Checked in. The bill is open.')); },
    bill: function (id) { startBill(find(S.bookings, 'id', id)); },
    add: function (id) {
      if (S.paying) return; if (S.receipt) newSale();
      var p = prod(id), n = S.cart[id] || 0; if (p.stock !== null && n >= p.stock) return;
      S.cart[id] = n + 1;
    },
    less: function (id) { if (!S.cart[id]) return; if (--S.cart[id] < 1) delete S.cart[id]; },
    redeem: function (c) { S.voucher = c; },
    pay: function (m) {
      if (S.paying || !Object.keys(S.cart).length) return;
      if (m === 'none') return finish(null);
      S.paying = m;
      var run = S; setTimeout(function () { if (S === run && S.paying) { finish(m); render(); } }, 1400);
    },
    newsale: function () { newSale(); },
    tab: function (v) { S.tab = v; },
    step: function (tag) {
      var w = find(S.works, 'tag', tag); if (!w || w.step > 3) return; w.step++;
      if (w.step === 3) {
        if (w.mine) { msg('Glasiert und abholbereit: Ihr Werk «' + prod(w.id).de + '» wartet auf Sie.', 'Glazed and ready: your “' + prod(w.id).en + '” is waiting for you.'); S.tab = 'm'; }
        toast(t('Der Gast hat eine Nachricht bekommen.', 'The guest has been notified.'));
      }
      if (w.step === 4) { if (w.mine) { msg('Danke für Ihren Besuch! Wie hat es Ihnen gefallen?', 'Thanks for your visit! How did you like it?'); S.tab = 'w'; } toast(t('Übergeben und ausgebucht.', 'Handed over and checked out.')); }
    },
    order: function () {
      var l = low(); if (!l.length) return;
      S.orders.unshift({ no: S.nextOrder++, lines: l.map(function (p) { return { id: p.id, n: suggest(p) }; }) });
      toast(t('Bestellt. In der Demo ist die Ware sofort da.', 'Ordered. In the demo the goods arrive at once.'));
    },
    receive: function (no) {
      var o = find(S.orders, 'no', no); if (!o || o.done) return; o.done = true;
      o.lines.forEach(function (l) { prod(l.id).stock += l.n; });
      toast(t('Eingebucht. Der Bestand an der Kasse stimmt wieder.', 'Booked in. Stock at the till is up to date.'));
    },
    filter: function (v) { S.filter = v; },
    adopt: function (id) { var p = prod(id); p.till = true; toast(label(p) + t(' ist jetzt in der Kasse und im Bestellvorschlag.', ' is now in the till and in the suggested order.')); },
    close: function () { S.closing = sums(); S.closing.time = clock(); S.closed = true; toast(t('Tag abgeschlossen.', 'Day closed.')); },
    csv: function () {
      var cell = function (x) { x = String(x); if (/^[=+\-@]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
      var rows = [[t('Zeit', 'Time'), t('Vorgang', 'Item'), t('Zahlungsart', 'Method'), t('Betrag EUR', 'Amount EUR')]].concat(S.payments.map(function (p) { return [p.time, tx(p.what), t(METHODS[p.m][0], METHODS[p.m][1]), lang === 'de' ? p.sum.toFixed(2).replace('.', ',') : p.sum.toFixed(2)]; }));
      var url = URL.createObjectURL(new Blob(['﻿' + rows.map(function (r) { return r.map(cell).join(';'); }).join('\r\n')], { type: 'text/csv' }));
      var a = document.createElement('a'); a.href = url; a.download = 'demo-export.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }
  };
  function pay(what, m, sum) { S.payments.push({ time: clock(), what: what, m: m, sum: sum }); S.closing = null; }
  function newSale() { S.cart = {}; S.booking = S.voucher = S.receipt = S.paying = null; }
  function startBill(b) { if (S.receipt) newSale(); S.booking = b.id; }
  function finish(m) {
    var c = cartSum(), lines = [], tags = [];
    Object.keys(S.cart).forEach(function (id) {
      var p = prod(id), n = S.cart[id];
      lines.push([n, p.id, r2(p.price * n)]);
      if (p.stock !== null) p.stock -= n;
      if (p.cat === 'k') for (var i = 0; i < n; i++) { S.works.unshift({ tag: S.nextTag, id: p.id, owner: c.b ? c.b.name : t('Gast', 'Guest'), step: 0, mine: !c.b || !!c.b.mine }); tags.push(S.nextTag++); }
    });
    if (c.dep) { lines.push([0, 'd', -c.dep]); }
    if (c.vou) { lines.push([0, 'v', -c.vou]); c.v.left = r2(c.v.left - c.vou); S.redeemed = r2(S.redeemed + c.vou); }
    if (c.b) { c.b.state = 'paid'; c.b.deposit = r2(c.b.deposit - c.dep); }
    if (m) pay(c.b ? t('Verkauf ', 'Sale ') + c.b.name : t('Verkauf an der Kasse', 'Till sale'), m, c.total);
    if (tags.length) S.tab = 'w';
    newSale(); S.receipt = { lines: lines, total: c.total, m: m, tags: tags.slice(0, 4) };
  }

  /* ---------- render ---------- */
  var route = 'start';
  function readRoute() { var h = location.hash.slice(1); route = VIEWS.indexOf(h) > -1 ? h : 'start'; }
  var NAMES = { start: ['Überblick', 'Overview'], website: ['Website', 'Website'], kasse: ['Kasse', 'Till'], app: ['App', 'App'], zahlungen: ['Zahlungen', 'Payments'], kataloge: ['Kataloge', 'Catalogues'] };
  function render() {
    var ae = document.activeElement, key = ae && ae.dataset && (ae.dataset.a ? '[data-a="' + ae.dataset.a + '"][data-v="' + (ae.dataset.v || '') + '"]' : ae.dataset.i ? '[data-i="' + ae.dataset.i + '"]' : ''), pos = ae && ae.dataset && ae.dataset.i ? ae.selectionStart : null;
    document.documentElement.lang = lang;
    document.documentElement.style.setProperty('--studio', S.color);
    document.title = (route === 'start' ? '' : t(NAMES[route][0], NAMES[route][1]) + ' – ') + 'Demo – Bisque & Bytes';
    var keep = ['nav', '.tiles', '.phones > div:first-child .pbody', '.phones > div:last-child .pbody'].map(function (q) { var e = $(q); return [q, e ? e.scrollLeft : 0, e ? e.scrollTop : 0]; });
    $('#top').innerHTML = '<div class="wrap topbar"><a class="brand" href="#start">' + mark + '<span class="bn">Bisque &amp; Bytes</span><span class="badge">Demo</span></a><nav>' + VIEWS.map(function (v) { return '<a href="#' + v + '"' + (v === route ? ' aria-current="page"' : '') + '>' + t(NAMES[v][0], NAMES[v][1]) + '</a>'; }).join('') + '</nav><div class="lang"><button type="button" data-a="lang" data-v="de" aria-pressed="' + (lang === 'de') + '">DE</button><button type="button" data-a="lang" data-v="en" aria-pressed="' + (lang === 'en') + '">EN</button></div></div>';
    $('#view').className = 'v-' + route; $('#view').innerHTML = V[route]();
    $('#foot').innerHTML = '<div class="wrap"><p>' + t('Simulation mit erfundenen Gästen, Beständen und Preisen. Nichts wird gespeichert, verschickt oder bezahlt.', 'Simulation with made-up guests, stock and prices. Nothing is stored, sent or paid.') + '</p><p><button type="button" data-a="reset" data-v="">' + t('Demo neu starten', 'Restart demo') + '</button><a href="https://bisquebytes.pro/?lang=' + lang + '">bisquebytes.pro</a><a href="https://bisquebytes.pro/impressum.html">' + t('Impressum', 'Legal notice') + '</a><a href="https://bisquebytes.pro/datenschutz.html">' + t('Datenschutz', 'Privacy') + '</a></p></div>';
    var n = tourAt(), g = $('#guide'); g.setAttribute('aria-label', t('Rundgang', 'Guided tour')); g.className = S.guide ? 'open' : '';
    if (route === 'start') g.className = 'gone';
    g.innerHTML = !S.guide ? '<button type="button" data-a="hide" data-v="">' + t('Rundgang zeigen', 'Show tour') + '</button>' :
      '<div class="prog" aria-hidden="true">' + TOUR.map(function (_, i) { return '<i class="' + (TOUR[i][3]() ? 'done' : i === n ? 'now' : '') + '"></i>'; }).join('') + '</div><p>' + (n < TOUR.length ? '<b>' + t('Schritt ', 'Step ') + (n + 1) + t(' von ', ' of ') + TOUR.length + '</b> ' + t(TOUR[n][1], TOUR[n][2]) : '<b>' + t('Geschafft.', 'Done.') + '</b> ' + t('Von der Buchung bis zum Tagesabschluss, ohne Zettel.', 'From booking to daily closing, without paper.')) + '</p>' +
      (n < TOUR.length ? (TOUR[n][0] !== route ? '<a class="go" href="#' + TOUR[n][0] + '">' + t('Dorthin', 'Take me there') + '</a>' : '') : '<a class="go" href="mailto:hallo@bisquebytes.pro?subject=Demo%20Bisque%20%26%20Bytes">' + t('Gespräch vereinbaren', 'Arrange a call') + '</a>') + '<button type="button" class="x" data-a="hide" data-v="" aria-label="' + t('Rundgang ausblenden', 'Hide tour') + '">×</button>';
    keep.forEach(function (k) { var e = $(k[0]); if (e) { e.scrollLeft = k[1]; e.scrollTop = k[2]; } });
    if (key) { var el = document.querySelector(key); if (el && el !== document.activeElement) { el.focus({ preventScroll: true }); if (pos !== null && el.setSelectionRange) try { el.setSelectionRange(pos, pos); } catch (e) { /* type=search in some browsers */ } } }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (!b.hasAttribute('data-v')) b.setAttribute('data-v', '');
    A[b.dataset.a](b.dataset.v); render();
  });
  document.addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.i; if (!k) return;
    if (k === 'guest') { S.form.name = e.target.value; return; }
    if (e.isComposing) return;
    if (k === 'name') S.name = e.target.value.replace(/^\s+/, '');
    if (k === 'search') S.search = e.target.value;
    render();
  });
  document.addEventListener('compositionend', function (e) { if (e.target.dataset && e.target.dataset.i) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  window.addEventListener('hashchange', function () { readRoute(); render(); window.scrollTo(0, 0); $('#view').focus({ preventScroll: true }); });

  S = fresh(); readRoute(); render();
})();

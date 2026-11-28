(function () {
"use strict";
var $ = function (i) { return document.getElementById(i) };
var E = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] }) };
var en = function () { return window.LG == "en" };
var t = function (a, e) { return en() ? e : a };
var pk = function (p) { return p[en() ? 1 : 0] };
function api(p, o) {
  o = o || {}; var h = { "x-requested-with": "fetch" };
  if (o.body) { h["content-type"] = "application/json"; o.body = JSON.stringify(o.body) }
  return fetch("/api" + p, Object.assign({ credentials: "same-origin", headers: h }, o)).then(function (r) {
    return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) throw new Error(j.error || t("حصل خطأ", "Something went wrong")); return j });
  });
}
var me = null, reg = false, pg = 1, RM = null, RL = null, RK = null, sel = null;
var KB = window.KB, SAFE = window.KB_SAFE;
var SC = { open: "#C0392B", progress: "#D9822B", resolved: "#2F6B3A" };
var ST = function (k) { return { open: t("مفتوح", "Open"), progress: t("قيد المعالجة", "In progress"), resolved: t("تم الحل", "Resolved") }[k] };
var TY = function (k) { return { blocked: t("ترعة مسدودة", "Blocked canal"), low: t("نقص مياه", "Low water"), theft: t("تعدٍّ على المياه", "Water theft"), pollution: t("تلوث", "Pollution") }[k] };
var SL = function (k) { return k == "morning" ? t("صباحًا", "Morning") : t("مساءً", "Evening") };

/* ---------- تحذيرات من بيانات ناسا ---------- */
function risks(k, f) {
  var r = []; if (!f || f.st != "ok") return r; var tp = f.temp, w = f.rain || 0;
  if ((k == "potato" || k == "tomato") && tp >= 10 && tp <= 24 && w >= 10) r.push(t("طقس بارد ورطب في آخر 30 يوم: خطر اللفحة المتأخرة مرتفع. افحص الأوراق وقلّل الري بالرش.", "Cool, wet weather over the last 30 days: high late-blight risk. Inspect leaves and cut back sprinkler irrigation."));
  if (k == "wheat" && tp >= 8 && tp <= 22 && w >= 5) r.push(t("الأجواء مناسبة للصدأ الأصفر: تابع الأوراق أسبوعيًا.", "Conditions favor yellow rust: scout leaves weekly."));
  if (f.hot >= 3 && (k == "tomato" || k == "potato" || k == "bean")) r.push(t("حرارة مرتفعة: يزيد نشاط الذبابة البيضاء والعنكبوت الأحمر، افحص ظهر الورقة.", "High heat boosts whiteflies and red spider mites: check the underside of leaves."));
  if (k == "corn" && tp >= 25) r.push(t("الجو الدافئ يسرّع دورة دودة الحشد الخريفية: افحص قمع النبات أسبوعيًا.", "Warm weather speeds up fall armyworm cycles: check plant whorls weekly."));
  if (f.soil != null && f.soil < .3) r.push(t("رطوبة منطقة الجذور منخفضة (", "Root-zone moisture is low (") + Math.round(f.soil * 100) + t("%): زوّد الري تدريجيًا.", "%): increase irrigation gradually."));
  return r;
}

/* ---------- الستايل ---------- */
var css = document.createElement("style");
css.textContent =
".tag.s{color:#fff}#cb{position:fixed;z-index:30;inset-inline-end:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:58px;height:58px;border-radius:50%;border:0;background:var(--g);color:#fff;font-size:26px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}" +
"#cp{position:fixed;z-index:31;inset-inline-end:16px;bottom:calc(86px + env(safe-area-inset-bottom,0px));width:min(380px,calc(100vw - 32px));height:min(540px,72vh);display:none;flex-direction:column;background:var(--sf);color:var(--ink);border:1px solid var(--ln);border-radius:18px;box-shadow:0 10px 36px rgba(0,0,0,.3);overflow:hidden}" +
"#cp .ch{padding:12px 16px;font-weight:700;background:var(--g);color:#fff;display:flex;justify-content:space-between}#cp .ch button{background:none;border:0;color:#fff;font-size:18px;cursor:pointer}" +
"#cm{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}.bb{max-width:88%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.7;white-space:pre-wrap}.bb.u{align-self:flex-start;background:var(--g);color:#fff}.bb.b{align-self:flex-end;background:var(--hero)}" +
"#cc{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px}#cc button{font:inherit;font-size:12px;border:1px solid var(--ln);background:var(--sf);color:var(--ink);border-radius:999px;padding:4px 10px;cursor:pointer}" +
"#cf{display:flex;gap:8px;padding:10px;border-top:1px solid var(--ln)}#cf input{flex:1;font:inherit;padding:10px 12px;border-radius:10px;border:1.5px solid var(--ln);background:var(--sf);color:var(--ink)}" +
"#rmap{height:340px;border-radius:18px;border:1px solid var(--ln);direction:ltr;margin:12px 0;z-index:0}.fm input,.fm textarea,.fm select{width:100%;font:inherit;padding:11px 14px;border-radius:12px;border:1.5px solid var(--ln);background:var(--sf);color:var(--ink);margin-top:6px}.fm label{display:block;margin-top:12px;font-weight:600}.msg{margin-top:10px;font-size:14px;color:var(--bl)}.msg.e{color:#C0392B}.two{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}.pgn{display:flex;gap:10px;align-items:center;justify-content:center;margin-top:14px}";
document.head.appendChild(css);

/* ---------- الهياكل (بتتبني مرة واحدة والنصوص بتتحدّث في paint) ---------- */
$("home").querySelector(".hero").insertAdjacentHTML("afterend", '<div class="grid" id="hc" style="margin-top:16px"></div>');
document.querySelector("header nav").insertAdjacentHTML("beforeend", '<a href="#reports" id="nv1"></a><a href="#guide" id="nv2"></a>');
document.querySelector("header .bar > div:last-child").insertAdjacentHTML("afterbegin", '<button class="btn sm gh" id="acc" type="button"></button>');
document.querySelector("main").insertAdjacentHTML("beforeend",
  '<section class="view" id="auth"></section>' +
  '<section class="view" id="reports"><div id="rtop"></div><div id="rmap"></div><div class="coord" id="rpos"></div><div class="two" id="rform"></div><div id="rlw"></div></section>' +
  '<section class="view" id="guide"></section>');
document.body.insertAdjacentHTML("beforeend",
  '<button id="cb" type="button">💬</button><div id="cp" role="dialog"><div class="ch"><span id="ct"></span><button type="button" id="cx">✕</button></div><div id="cm" aria-live="polite"></div><div id="cc"></div><form id="cf"><input id="ci" maxlength="500" autocomplete="off"><button class="btn sm" type="submit" id="cs"></button></form></div>');

function paint() {
  var a = en() ? "" : "";
  $("nv1").textContent = t("بلاغات المياه", "Water reports"); $("nv2").textContent = t("السماد والأمراض", "Fertilizers & diseases");
  $("hc").innerHTML = '<a class="card" href="#reports" style="text-decoration:none;color:inherit"><h3>' + t("بلاغات المياه", "Water reports") + "</h3><p>" + t("بلّغ عن ترعة مسدودة أو نقص مياه واحجز دورك في الري.", "Report a blocked canal or low water and book your irrigation turn.") + '</p></a><a class="card" href="#guide" style="text-decoration:none;color:inherit"><h3>' + t("السماد والأمراض", "Fertilizers & diseases") + "</h3><p>" + t("أفضل برنامج تسميد وأهم أمراض محصولك وتحذيرات من بيانات ناسا.", "The best fertilizer plan and key diseases for your crop, with warnings from NASA data.") + "</p></a>";
  updAcc();
  $("auth").innerHTML = '<h2 class="l">' + t("تسجيل الدخول", "Sign in") + '</h2><p class="hint" style="text-align:start">' + t("ادخل لتبلّغ عن مشاكل المياه وتحجز دورك في الري.", "Sign in to report water problems and book your irrigation turn.") + '</p><form class="card fm" id="af" style="max-width:460px" novalidate>' +
    '<div style="display:' + (reg ? "block" : "none") + '"><label for="an">' + t("الاسم", "Name") + '</label><input id="an" maxlength="60" autocomplete="name"></div>' +
    '<label for="ae">' + t("البريد الإلكتروني", "Email") + '</label><input id="ae" type="email" maxlength="120" autocomplete="email"><label for="ap">' + t("كلمة السر (8 أحرف على الأقل)", "Password (at least 8 characters)") + '</label><input id="ap" type="password" maxlength="100" autocomplete="' + (reg ? "new-password" : "current-password") + '">' +
    '<div style="display:' + (reg ? "block" : "none") + '"><label for="ac">' + t("كود المهندس (اختياري)", "Engineer code (optional)") + '</label><input id="ac" maxlength="64" autocomplete="off"></div>' +
    '<div class="acts"><button class="btn" type="submit">' + (reg ? t("إنشاء الحساب", "Create account") : t("دخول", "Sign in")) + '</button><button class="btn gh" id="asw" type="button">' + (reg ? t("عندي حساب بالفعل", "I already have an account") : t("إنشاء حساب جديد", "Create a new account")) + '</button></div><div class="msg" id="amsg" role="alert"></div></form>';
  $("rtop").innerHTML = '<h2 class="l">' + t("بلاغات المياه ودور الري", "Water reports & irrigation turns") + '</h2><p class="hint" style="text-align:start">' + t("اضغط على الخريطة لتحديد مكان المشكلة. المهندس يتابع الحالة من نفس الصفحة.", "Tap the map to mark the problem. The engineer follows up from the same page.") + '</p><div class="alert b" id="rstat" style="display:none"></div>';
  var types = ["blocked", "low", "theft", "pollution"].map(function (k) { return '<option value="' + k + '">' + TY(k) + "</option>" }).join("");
  $("rform").innerHTML = '<form class="card fm" id="rf" novalidate><h3>' + t("بلاغ جديد", "New report") + '</h3><label for="rtype">' + t("نوع المشكلة", "Problem type") + '</label><select id="rtype">' + types + '</select><label for="rdesc">' + t("وصف مختصر", "Short description") + '</label><textarea id="rdesc" rows="3" maxlength="500"></textarea><div class="acts"><button class="btn" type="submit">' + t("إرسال البلاغ", "Send report") + '</button></div><div class="msg" id="rmsg" role="alert"></div></form>' +
    '<form class="card fm" id="sf" novalidate><h3>' + t("احجز دورك في الري", "Book your irrigation turn") + '</h3><label for="sc">' + t("اسم الترعة / المصرف", "Canal / drain name") + '</label><input id="sc" maxlength="60"><label for="sd">' + t("التاريخ", "Date") + '</label><input id="sd" type="date"><label for="ss">' + t("الفترة", "Time slot") + '</label><select id="ss"><option value="morning">' + SL("morning") + '</option><option value="evening">' + SL("evening") + '</option></select><div class="acts"><button class="btn gr" type="submit">' + t("احجز", "Book") + '</button></div><div class="msg" id="smsg" role="alert"></div><div id="slist"></div></form>';
  $("ct").textContent = t("حقل · المساعد الزراعي", "Haql · Farm assistant"); $("ci").placeholder = t("اسأل عن السماد أو الأمراض أو الري", "Ask about fertilizer, diseases or irrigation"); $("cs").textContent = t("إرسال", "Send");
  $("cb").setAttribute("aria-label", t("المساعد الزراعي", "Farm assistant"));
  $("cc").innerHTML = [t("أنسب سماد لمحصولي؟", "Best fertilizer for my crop?"), t("أهم أمراض محصولي؟", "Main diseases of my crop?"), t("الطقس عندي مناسب للري؟", "Is my weather right for irrigating?"), t("جرعة المبيدات؟", "Pesticide dose?")].map(function (c) { return "<button type='button'>" + E(c) + "</button>" }).join("");
  Ginit(); if (RM) refresh();
}
function updAcc() { $("acc").textContent = me ? me.name + t(" · خروج", " · Sign out") : t("تسجيل الدخول", "Sign in") }
function msg(id, m, err) { var e = $(id); if (e) { e.textContent = m; e.className = "msg" + (err ? " e" : "") } }
$("acc").onclick = function () { if (me) api("/auth/logout", { method: "POST" }).then(function () { me = null; updAcc(); refresh() }); else go("auth") };

/* ---------- Auth + Forms (event delegation) ---------- */
document.addEventListener("click", function (e) {
  if (e.target.closest("#asw")) { reg = !reg; paint(); return }
  var b = e.target.closest("[data-p]"); if (b) { pg = +b.dataset.p; loadR() }
  var d = e.target.closest("[data-del]"); if (d) api("/schedule/" + encodeURIComponent(d.dataset.del), { method: "DELETE" }).then(loadS).catch(function (x) { msg("smsg", x.message, 1) });
});
document.addEventListener("submit", function (e) {
  var id = e.target.id; if (["af", "rf", "sf"].indexOf(id) < 0) return; e.preventDefault();
  if (id == "af") {
    var b = { email: $("ae").value, password: $("ap").value }; if (reg) { b.name = $("an").value; if ($("ac").value) b.code = $("ac").value }
    api(reg ? "/auth/register" : "/auth/login", { method: "POST", body: b }).then(function (r) { me = r.user; reg = false; paint(); go("reports") }).catch(function (x) { msg("amsg", x.message, 1) });
  } else if (id == "rf") {
    if (!me) { go("auth"); return }
    if (!sel) return msg("rmsg", t("اضغط على الخريطة لتحديد مكان المشكلة", "Tap the map to mark the problem location"), 1);
    var f = window.fieldData, near = f && f.st == "ok" && Math.abs(f.lat - sel.lat) < .05 && Math.abs(f.lng - sel.lng) < .05;
    api("/reports", { method: "POST", body: { type: $("rtype").value, lat: sel.lat, lng: sel.lng, desc: $("rdesc").value, soil: near ? f.soil : null, temp: near ? f.temp : null } })
      .then(function () { msg("rmsg", t("تم إرسال البلاغ، شكرًا.", "Report sent, thank you.")); $("rdesc").value = ""; pg = 1; refresh() }).catch(function (x) { msg("rmsg", x.message, 1) });
  } else {
    if (!me) { go("auth"); return }
    api("/schedule", { method: "POST", body: { canal: $("sc").value, date: $("sd").value, slot: $("ss").value } })
      .then(function () { msg("smsg", t("تم حجز الدور.", "Turn booked.")); loadS() }).catch(function (x) { msg("smsg", x.message, 1) });
  }
});
function who() { return api("/auth/me").then(function (r) { me = r.user }).catch(function () { me = null }).then(updAcc) }

/* ---------- الخريطة والبلاغات ---------- */
function Rinit() {
  if (!RM) {
    RM = L.map("rmap", { minZoom: 5, maxBounds: [[21.5, 24.5], [32, 37]] }).setView([30.58, 31.5], 9);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Esri" }).addTo(RM);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }).addTo(RM);
    RL = L.layerGroup().addTo(RM);
    RM.on("click", function (e) {
      sel = e.latlng; if (RK) RM.removeLayer(RK);
      RK = L.circleMarker(e.latlng, { radius: 9, color: "#fff", weight: 2, fillColor: "#2457B5", fillOpacity: 1 }).addTo(RM);
      $("rpos").textContent = e.latlng.lat.toFixed(4) + ", " + e.latlng.lng.toFixed(4);
    });
  }
  setTimeout(function () { RM.invalidateSize() }, 60); refresh();
}
function refresh() { if (!RM) return; loadR(); loadS(); stats() }
function loadR() {
  api("/reports?limit=12&page=" + pg).then(function (r) {
    RL.clearLayers(); var eng = me && me.role == "engineer", pages = Math.max(1, Math.ceil(r.total / 12));
    var cards = r.items.map(function (x) {
      L.circleMarker([x.lat, x.lng], { radius: 9, color: "#fff", weight: 1.5, fillColor: SC[x.status], fillOpacity: .95 }).bindPopup("<b>" + E(TY(x.type)) + "</b><br>" + E(x.desc) + "<br><small>" + E(ST(x.status)) + "</small>").addTo(RL);
      var env = x.soil != null ? "<small>" + t("رطوبة الجذور وقت البلاغ: ", "Root-zone moisture at report time: ") + Math.round(x.soil * 100) + "% · " + (x.temp == null ? "—" : x.temp.toFixed(1) + "°C") + "</small><br>" : "";
      var sw = eng ? '<select class="rs" data-id="' + x.id + '" aria-label="status">' + ["open", "progress", "resolved"].map(function (k) { return '<option value="' + k + '"' + (k == x.status ? " selected" : "") + ">" + ST(k) + "</option>" }).join("") + "</select>" : "";
      return '<div class="card"><span class="tag s" style="background:' + SC[x.status] + '">' + E(ST(x.status)) + '</span><h3 style="margin-top:8px">' + E(TY(x.type)) + "</h3><p>" + E(x.desc || "—") + "</p><small>" + E(x.name) + " · " + E(String(x.created).slice(0, 10)) + "</small><br>" + env + sw + "</div>";
    }).join("");
    $("rlw").innerHTML = '<h2 class="l">' + t("آخر البلاغات", "Latest reports") + '</h2><div class="grid">' + (cards || '<p class="note">' + t("مفيش بلاغات لسه. كن أول من يبلّغ.", "No reports yet. Be the first to report.") + "</p>") + '</div><div class="pgn"><button class="btn sm gh" data-p="' + Math.max(1, pg - 1) + '"' + (pg <= 1 ? " disabled" : "") + ">" + t("السابق", "Previous") + "</button><span>" + pg + " / " + pages + '</span><button class="btn sm gh" data-p="' + (pg + 1) + '"' + (pg >= pages ? " disabled" : "") + ">" + t("التالي", "Next") + "</button></div>";
  }).catch(function () { $("rlw").innerHTML = '<p class="note">' + t("تعذّر تحميل البلاغات. تأكد إن السيرفر شغّال.", "Couldn't load reports. Make sure the server is running.") + "</p>" });
}
document.addEventListener("change", function (e) {
  if (!e.target.classList || !e.target.classList.contains("rs")) return;
  api("/reports/" + encodeURIComponent(e.target.dataset.id), { method: "PATCH", body: { status: e.target.value } }).then(refresh).catch(function (x) { alert(x.message) });
});
function stats() {
  var b = $("rstat"); if (!b) return; if (!me || me.role != "engineer") { b.style.display = "none"; return }
  api("/stats").then(function (s) {
    var m = {}; s.byStatus.forEach(function (x) { m[x.k] = x.n });
    b.style.display = "block"; b.innerHTML = "<h3>" + t("لوحة المهندس", "Engineer dashboard") + "</h3><p>" + ST("open") + ": " + (m.open || 0) + " · " + ST("progress") + ": " + (m.progress || 0) + " · " + ST("resolved") + ": " + (m.resolved || 0) + " · " + t("عدد المزارعين: ", "Farmers: ") + s.farmers + "</p>";
  }).catch(function () {});
}
function loadS() {
  var b = $("slist"); if (!b) return;
  if (!me) { b.innerHTML = '<p class="note">' + t("سجّل الدخول لتشوف حجوزاتك.", "Sign in to see your bookings.") + "</p>"; return }
  api("/schedule").then(function (r) {
    b.innerHTML = r.items.map(function (x) { return '<div class="m"><span>' + E(x.canal) + (me.role == "engineer" ? " · " + E(x.name) : "") + "</span><b>" + E(x.date) + " " + SL(x.slot) + ' <button class="btn sm gh" type="button" data-del="' + x.id + '" aria-label="delete">✕</button></b></div>' }).join("") || '<p class="note">' + t("مفيش حجوزات.", "No bookings.") + "</p>";
  }).catch(function () {});
}

/* ---------- دليل السماد والأمراض ---------- */
function Ginit() {
  var old = $("gcrop") ? $("gcrop").value : ($("crop") && KB[$("crop").value] ? $("crop").value : "potato");
  $("guide").innerHTML = '<h2 class="l">' + t("السماد والأمراض", "Fertilizers & diseases") + '</h2><p class="hint" style="text-align:start">' + t("برنامج تسميد وأهم الأمراض لكل محصول، مع تحذيرات من بيانات ناسا لموقعك.", "A fertilizer plan and key diseases for each crop, with NASA-based warnings for your location.") + '</p><label class="f" for="gcrop">' + t("المحصول", "Crop") + '</label><select id="gcrop">' +
    Object.keys(KB).map(function (k) { return '<option value="' + k + '">' + pk(KB[k].n) + "</option>" }).join("") + '</select><div id="gout" style="margin-top:14px"></div>';
  $("gcrop").value = old; $("gcrop").onchange = Gr; Gr();
}
function Gr() {
  var k = $("gcrop").value, c = KB[k], rs = risks(k, window.fieldData), i = en() ? 1 : 0;
  $("gout").innerHTML =
    (rs.length ? rs.map(function (x) { return '<div class="alert y"><small>NASA POWER</small><p>' + E(x) + "</p></div>" }).join("") : '<p class="note">' + t("حدّد مزرعتك من صفحة التحليل لتظهر تحذيرات مبنية على بيانات ناسا.", "Pick your farm in the analysis step to see warnings based on NASA data.") + "</p>") +
    '<h3 style="margin:18px 0 8px">' + t("برنامج التسميد المقترح (للفدان)", "Suggested fertilizer plan (per feddan)") + '</h3><div class="card"><ul style="margin:0;padding-inline-start:20px">' + c.f.map(function (x) { return "<li>" + E(pk(x)) + "</li>" }).join("") + '</ul><p class="note">' + E(pk(window.KB_NOTE)) + "</p></div>" +
    '<h3 style="margin:18px 0 8px">' + t("أهم الأمراض والآفات", "Key diseases & pests") + '</h3><div class="grid">' + c.d.map(function (d) { return '<div class="card"><h3>' + E(d[i]) + "</h3><p><b>" + t("الأعراض: ", "Signs: ") + "</b>" + E(d[2 + i]) + "</p><p style='margin-top:6px'><b>" + t("الوقاية والعلاج: ", "Prevention & control: ") + "</b>" + E(d[4 + i]) + "</p></div>" }).join("") + "</div>" +
    '<div class="alert y" style="margin-top:18px"><h3>' + t("إرشادات أمان المبيدات", "Pesticide safety") + '</h3><ul style="margin:6px 0 0;padding-inline-start:20px">' + SAFE.map(function (x) { return "<li>" + E(pk(x)) + "</li>" }).join("") + "</ul></div>";
}

/* ---------- الشات بوت ---------- */
var norm = function (s) { return String(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه") };
var CK = { potato: ["بطاطس", "بطاطا", "potato"], wheat: ["قمح", "wheat"], tomato: ["طماطم", "طماطه", "tomato"], corn: ["ذره", "corn", "maize"], bean: ["فول", "bean", "faba"], clover: ["برسيم", "clover", "berseem"] };
var TOK = ["بقع", "اصفرار", "ذبول", "تجعد", "دود", "صدا", "لفحه", "حامول", "هالوك", "حفار", "spot", "yellow", "wilt", "curl", "worm", "rust", "blight", "dodder", "aphid", "borer", "mildew"];
function local(q) {
  var n = norm(q) + " ", ck = Object.keys(CK).filter(function (k) { return CK[k].some(function (w) { return n.indexOf(w) > -1 }) })[0];
  var k = ck || ($("crop") && KB[$("crop").value] ? $("crop").value : "potato"), c = KB[k], f = window.fieldData, ok = f && f.st == "ok", i = en() ? 1 : 0;
  var h = ck ? "" : t("(بافترض إنك تقصد ", "(Assuming you mean ") + pk(c.n) + t(" حسب تحليلك)\n", " from your analysis)\n"), note = pk(window.KB_NOTE);
  if (/جرع|تركيز|لتر|dose|dosage|concentrat|per liter|how much.*(spray|pesticide)/.test(n)) return t("مش هقول رقم جرعة لأنه بيختلف حسب تركيز المادة الفعالة والمنتج:\n• ", "I won't give a dose number because it depends on the product's concentration and formulation:\n• ") + SAFE.map(pk).join("\n• ");
  if (/سماد|تسميد|نيتروجين|فوسفات|بوتاسيوم|يوريا|npk|fertili|nitrogen|phosph|potass|urea|manure/.test(n)) return h + t("تسميد ", "Fertilizing ") + pk(c.n) + t(" للفدان:\n• ", " per feddan:\n• ") + c.f.map(pk).join("\n• ") + "\n\n" + note;
  if (/مرض|افه|افات|حشر|دوده|بقع|ذبول|اصفرار|لفحه|صدا|فطر|نيماتودا|مبيد|تجعد|حامول|هالوك|disease|pest|spot|yellow|wilt|curl|worm|rust|blight|fung|insect|spray|pesticide|dodder|aphid|borer|mildew/.test(n)) {
    var m = TOK.filter(function (x) { return n.indexOf(x) > -1 }), l = c.d.filter(function (d) { return m.some(function (x) { return norm(d.join(" ")).indexOf(x) > -1 }) }); if (!l.length) l = c.d;
    return h + t("أمراض وآفات ", "Likely diseases and pests of ") + pk(c.n) + t(" المحتملة:\n", ":\n") + l.map(function (d) { return "• " + d[i] + ": " + d[2 + i] + "\n  " + t("الحل: ", "Control: ") + d[4 + i] }).join("\n") + "\n\n" + t("للتفاصيل الأدق ابعت وصف الأعراض. الجرعة حسب العبوة المسجّلة.", "Send more detail on the symptoms for a sharper answer. Dose follows the registered label.");
  }
  if (/حرار|طقس|مطر|ناسا|رطوبه|جو|الري|ري |مياه|عطش|weather|rain|heat|temperature|nasa|irrigat|water|moisture/.test(n)) {
    if (!ok) return t("حدّد موقع مزرعتك من صفحة التحليل الأول، وبعدين أقدر أقولك على الطقس والري بناءً على بيانات ناسا.", "Pick your farm location in the analysis step first, then I can advise on weather and irrigation from NASA data.");
    var r = risks(k, f); return h + t("آخر 30 يوم في موقعك: متوسط الحرارة ", "Last 30 days at your location: average temperature ") + f.temp.toFixed(1) + t("°م، المطر ", "°C, rainfall ") + (f.rain == null ? "—" : f.rain.toFixed(1)) + t(" مم، رطوبة الجذور ", " mm, root-zone moisture ") + Math.round(f.soil * 100) + "%.\n" + (r.length ? "• " + r.join("\n• ") : t("الأمور مستقرة حاليًا، كمّل متابعة الري.", "Conditions look stable; keep monitoring irrigation."));
  }
  if (/ترعه|مصرف|بلاغ|مسدود|دور|canal|drain|report|blocked|turn/.test(n)) return t("تقدر تبلّغ عن مشكلة المياه وتحجز دورك من صفحة «بلاغات المياه».", "You can report a water problem and book your turn on the “Water reports” page.");
  if (/سلام|مرحبا|اهلا|ازيك|هاي|hello|hi |hey/.test(n)) return t("أهلًا بيك! أنا «حقل». اسألني عن التسميد أو الأمراض أو الري والطقس لأي محصول.", "Hello! I'm Haql. Ask me about fertilizer, diseases, irrigation or weather for any crop.");
  return t("مش متأكد إني فهمت. جرّب مثلًا:\n• أنسب سماد للطماطم؟\n• أوراق البطاطس فيها بقع، إيه المشكلة؟\n• الطقس عندي مناسب للري؟", "I'm not sure I understood. Try for example:\n• Best fertilizer for tomato?\n• Potato leaves have spots, what is it?\n• Is my weather right for irrigating?");
}
function bubble(x, c) { var d = document.createElement("div"); d.className = "bb " + c; d.textContent = x; $("cm").appendChild(d); $("cm").scrollTop = $("cm").scrollHeight; return d }
function ask(q) {
  q = q.trim(); if (!q) return; bubble(q, "u"); $("ci").value = ""; var w = bubble("...", "b"), f = window.fieldData, ctx = { crop: $("crop") ? $("crop").value : "potato" };
  if (f && f.st == "ok") { ctx.temp = f.temp; ctx.rain = f.rain; ctx.soil = f.soil }
  api("/chat", { method: "POST", body: { message: q.slice(0, 500), lang: en() ? "en" : "ar", ctx: ctx } }).then(function (r) { w.textContent = r.reply || local(q) }).catch(function () { w.textContent = local(q) });
}
$("cc").onclick = function (e) { if (e.target.tagName == "BUTTON") ask(e.target.textContent) };
$("cb").onclick = function () { var p = $("cp"), o = p.style.display == "flex"; p.style.display = o ? "none" : "flex"; if (!o && !$("cm").children.length) bubble(t("أهلًا بيك! أنا «حقل». اسألني عن التسميد أو الأمراض أو الري وهجاوبك بناءً على محصولك وبيانات ناسا لموقعك.", "Hello! I'm Haql. Ask about fertilizer, diseases or irrigation and I'll answer based on your crop and NASA data for your location."), "b") };
$("cx").onclick = function () { $("cp").style.display = "none" };
$("cf").onsubmit = function (e) { e.preventDefault(); ask($("ci").value) };

/* ---------- ربط الراوتر واللغة ---------- */
var _s = window.show;
window.show = function (h) { _s(h); if (h == "reports") Rinit(); if (h == "guide") Ginit() };
$("lang").addEventListener("click", function () { setTimeout(paint, 0) });
paint();
who().then(function () { var h = (location.hash || "").slice(1); if (/^(reports|guide|auth)$/.test(h)) window.show(h) });
})();

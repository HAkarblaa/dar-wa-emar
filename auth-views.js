/* Account screens. New registration/recovery are explicitly preview-only. */
const authPreviewNotice =
  "معاينة فقط • إنشاء الحساب وإرسال الرسائل وموافقة الأدمن نربطها لاحقاً. ما ينحفظ حساب أو تتغيّر كلمة مرور بهذه المعاينة.";
let authLocation = null;
let authRecovery = null;
let authRegistrationName = "";
const authGovernorates = {
  كربلاء: [32.616, 44.024],
  بغداد: [33.315, 44.366],
  النجف: [32.0, 44.336],
  البصرة: [30.508, 47.78],
  بابل: [32.473, 44.42],
  الأنبار: [33.425, 43.3],
  نينوى: [36.34, 43.13],
  "صلاح الدين": [34.6, 43.68],
  ديالى: [33.75, 44.64],
  واسط: [32.5, 45.82],
  ميسان: [31.84, 47.14],
  "ذي قار": [31.05, 46.26],
  المثنى: [31.32, 45.28],
  القادسية: [31.99, 44.93],
  كركوك: [35.47, 44.39],
  أربيل: [36.19, 44.01],
  السليمانية: [35.56, 45.43],
  دهوك: [36.87, 42.99],
  حلبجة: [35.18, 45.99],
};
function authShell(title, subtitle, content, preview = false) {
  return `<section class="auth-shell"><aside class="auth-aside"><div><span class="auth-kicker">دار وعمار</span><h2>بيتك… وبداية عمارك</h2><p>بيع، شراء، إيجار وخدمات بناء بمكان واحد.</p></div></aside><div class="auth-card"><a class="auth-brand" href="#home">${brandMark()}<span>دار وعمار<small>للعقارات والإنشاءات</small></span></a><h1>${title}</h1><p class="auth-subtitle">${subtitle}</p>${preview ? `<p class="auth-notice">${authPreviewNotice}</p>` : ""}${content}<a class="auth-back" href="#home">الرجوع لتصفح الموقع ←</a></div></section>`;
}
function authField(name, label, type = "text", extra = "") {
  return `<label class="auth-field" for="auth-${name}"><span>${label}</span><input id="auth-${name}" name="${name}" type="${type}" ${extra}></label>`;
}
function authPassword(name, label, fresh = false) {
  return `<label class="auth-field" for="auth-${name}"><span>${label}</span><span class="auth-password"><input id="auth-${name}" name="${name}" type="password" required minlength="8" maxlength="128" autocomplete="${fresh ? "new-password" : "current-password"}"><button type="button" data-auth-eye="auth-${name}" aria-label="إظهار ${label}" aria-pressed="false">إظهار</button></span></label>`;
}
function authStatus() {
  return '<p class="auth-status" role="status" aria-live="polite"></p>';
}
function authLoginView() {
  return authShell(
    "هلا بيك من جديد",
    "سجّل دخولك وتابع إعلاناتك وطلباتك.",
    `<form id="auth-login-form" class="auth-form">${authField("identifier", "اسم المستخدم أو رقم الهاتف أو البريد", "text", 'required autocomplete="username" dir="auto"')}${authPassword("password", "كلمة المرور")}<a class="auth-forgot" href="#forgot-password">هل نسيت كلمة المرور؟</a>${authStatus()}<button type="submit">تسجيل الدخول</button><p class="auth-help">دخول البريد والرقم للحسابات المفعّلة. دخول المعرّف يحتاج ربطه بالخادم.</p></form><p class="auth-switch">ما عندك حساب؟ <a href="#signup">إنشاء حساب جديد</a></p><div class="auth-divider"><span>أو</span></div><a class="button secondary auth-guest" href="#home">دخول كضيف</a><p class="auth-help">الضيف يگدر يتصفح العقارات والخريطة وأعمالنا. نشر الإعلان يحتاج تسجيل الدخول.</p>`,
  );
}
function authSignupView() {
  authLocation = null;
  return authShell(
    "إنشاء حساب جديد",
    "سجّل بياناتك، وبعد التحقق يراجع الأدمن طلبك.",
    `<ol class="auth-steps"><li class="active">1 البيانات</li><li>2 التحقق</li><li>3 موافقة الأدمن</li></ol><form id="auth-signup-form" class="auth-form"><div class="auth-grid">${authField("fullName", "الاسم الكامل", "text", 'required minlength="3" maxlength="100" autocomplete="name"')}${authField("username", "المعرّف", "text", 'required pattern="[A-Za-z0-9_.]{3,30}" title="من 3 إلى 30 حرف إنكليزي أو رقم أو _ أو نقطة" autocomplete="username" dir="ltr"')}${authField("phone", "رقم الهاتف / واتساب", "tel", 'required autocomplete="tel" placeholder="07700000000" dir="ltr"')}${authField("email", "البريد الإلكتروني (اختياري)", "email", 'autocomplete="email" dir="ltr"')}</div><label class="auth-field" for="auth-governorate"><span>المحافظة</span><select id="auth-governorate" name="governorate" required><option value="">اختار المحافظة</option>${Object.keys(
      authGovernorates,
    )
      .map((c) => `<option>${c}</option>`)
      .join(
        "",
      )}</select></label>${authField("address", "المنطقة والعنوان بالتفصيل", "text", 'required minlength="5" maxlength="300" autocomplete="street-address" placeholder="الحي، الشارع، أقرب نقطة دالة"')}<div class="auth-map-heading"><strong>حدد موقعك على الخريطة</strong><button type="button" class="secondary" id="auth-locate">موقعي الحالي</button></div><p class="auth-help">اختار المحافظة، وبعدها اضغط على موقعك. تكدر تسحب العلامة للتعديل.</p>${mapBox("signup-map")}<p id="auth-coordinates" class="auth-help" aria-live="polite">لم يتم تحديد موقع بعد</p><div class="auth-grid">${authPassword("password", "كلمة المرور", true)}${authPassword("confirm", "تأكيد كلمة المرور", true)}</div><meter id="auth-strength" min="0" max="4" value="0" aria-label="قوة كلمة المرور"></meter><p id="auth-strength-label" class="auth-help">استخدم 8 أحرف على الأقل، والأفضل تخلط أحرف وأرقام ورموز.</p>${authStatus()}<button type="submit">معاينة طلب إنشاء الحساب</button></form><p class="auth-switch">عندك حساب؟ <a href="#listing-login">تسجيل الدخول</a></p>`,
    true,
  );
}
function authForgotView() {
  authRecovery = null;
  return authShell(
    "نسيت كلمة المرور؟",
    "اختار طريقة استلام رمز التحقق.",
    `<form id="auth-forgot-form" class="auth-form">${authField("contact", "البريد الإلكتروني أو رقم الهاتف", "text", 'required autocomplete="username" dir="auto"')}<fieldset class="auth-methods"><legend>طريقة الاستلام</legend><label><input type="radio" name="channel" value="whatsapp" checked> واتساب</label><label><input type="radio" name="channel" value="email"> البريد الإلكتروني</label></fieldset>${authStatus()}<button type="submit">معاينة شاشة رمز التحقق</button></form><p class="auth-switch"><a href="#listing-login">الرجوع لتسجيل الدخول</a></p>`,
    true,
  );
}
function authVerifyView() {
  if (!authRecovery) return authForgotView();
  return authShell(
    "تأكيد رمز التحقق",
    "هنا راح تدخل الرمز بعد تفعيل إرسال الرسائل.",
    `<p class="auth-destination">${esc(authRecovery.contact)} • ${authRecovery.channel === "email" ? "البريد" : "واتساب"}</p><form id="auth-code-form" class="auth-form">${authField("code", "رمز التحقق من 6 أرقام", "text", 'required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000" dir="ltr"')}<p class="auth-help">ما تم إرسال رمز. أدخل أي 6 أرقام لمعاينة الشاشة التالية فقط.</p>${authStatus()}<button type="submit">معاينة خطوة كلمة المرور الجديدة</button><button type="button" class="secondary" data-auth-resend>إعادة إرسال الرمز (غير مفعّل)</button></form>`,
    true,
  );
}
function authResetView() {
  if (!authRecovery) return authForgotView();
  return authShell(
    "كلمة مرور جديدة",
    "اكتب كلمة المرور الجديدة وكررها للتأكيد.",
    `<form id="auth-reset-form" class="auth-form">${authPassword("password", "كلمة المرور الجديدة", true)}${authPassword("confirm", "تأكيد كلمة المرور الجديدة", true)}${authStatus()}<button type="submit">معاينة حفظ كلمة المرور</button></form>`,
    true,
  );
}
function authPendingView() {
  return authShell(
    "بانتظار موافقة الأدمن",
    "هكذا تظهر حالة الطلب بعد ربط التسجيل الفعلي.",
    `<div class="auth-pending"><span>◷</span><h2>طلبك قيد المراجعة</h2><p>${authRegistrationName ? esc(authRegistrationName) + "، " : ""}هذه معاينة لحالة الانتظار، لم يُرسل طلب حقيقي.</p></div><ol class="auth-progress"><li>إنشاء الطلب — غير مربوط بعد</li><li>تأكيد الرقم أو البريد — غير مفعّل</li><li>مراجعة الأدمن وتفعيل الحساب</li></ol><a class="button" href="#listing-login">الرجوع لتسجيل الدخول</a><a class="button secondary" href="#home">تصفح كضيف</a>`,
    true,
  );
}
function authNormalizePhone(value) {
  let phone = value.replace(/[\s()-]/g, "");
  if (/^07\d{9}$/.test(phone)) phone = "+964" + phone.slice(1);
  if (/^9647\d{9}$/.test(phone)) phone = "+" + phone;
  return /^\+9647\d{9}$/.test(phone) ? phone : null;
}
function mountSignupMap() {
  const map = createMap("signup-map", []);
  if (!map) return;
  let marker;
  const selectPosition = (latlng) => {
    authLocation = { lat: latlng.lat, lon: latlng.lng };
    if (!marker) {
      marker = L.marker(latlng, {
        draggable: true,
        icon: L.divIcon({
          className: "auth-location-marker",
          html: "<span>●</span>",
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
      }).addTo(map);
      marker.on("dragend", () => selectPosition(marker.getLatLng()));
    } else marker.setLatLng(latlng);
    document.getElementById("auth-coordinates").textContent =
      `تم تحديد الموقع • ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;
  };
  map.on("click", (e) => selectPosition(e.latlng));
  document
    .getElementById("auth-governorate")
    .addEventListener("change", (e) => {
      if (authGovernorates[e.target.value])
        map.setView(authGovernorates[e.target.value], 12);
      authLocation = null;
      if (marker) {
        map.removeLayer(marker);
        marker = null;
      }
      document.getElementById("auth-coordinates").textContent =
        "اضغط على موقعك لتحديده";
    });
  document.getElementById("auth-locate").addEventListener("click", () => {
    const status = document.getElementById("auth-coordinates");
    if (!navigator.geolocation) {
      status.textContent = "تحديد الموقع غير مدعوم؛ اختاره بالضغط على الخريطة.";
      return;
    }
    status.textContent = "جارٍ تحديد موقعك…";
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (!document.getElementById("signup-map")) return;
        const latlng = L.latLng(p.coords.latitude, p.coords.longitude);
        map.setView(latlng, 16);
        selectPosition(latlng);
      },
      () => {
        if (status.isConnected)
          status.textContent = "تعذر تحديد موقعك؛ اختاره يدوياً على الخريطة.";
      },
      { timeout: 12000, maximumAge: 60000 },
    );
  });
}
document.addEventListener("click", (event) => {
  const eye = event.target.closest("[data-auth-eye]");
  if (eye) {
    const input = document.getElementById(eye.dataset.authEye);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    eye.textContent = show ? "إخفاء" : "إظهار";
    eye.setAttribute("aria-pressed", String(show));
    eye.setAttribute("aria-label", (show ? "إخفاء" : "إظهار") + " كلمة المرور");
  }
  if (event.target.closest("[data-auth-resend]"))
    toast("الإرسال بعده غير مفعّل. نربطه بمزوّد الرسائل لاحقاً.");
});
document.addEventListener("input", (event) => {
  if (
    event.target.id !== "auth-password" ||
    !document.getElementById("auth-strength")
  )
    return;
  const p = event.target.value;
  const score =
    Number(p.length >= 8) +
    Number(/[a-zA-Z\u0600-\u06ff]/.test(p)) +
    Number(/[0-9]/.test(p)) +
    Number(/[^a-zA-Z0-9\u0600-\u06ff]/.test(p));
  document.getElementById("auth-strength").value = p.length ? score : 0;
  document.getElementById("auth-strength-label").textContent = p.length
    ? ["ضعيفة", "ضعيفة", "متوسطة", "جيدة", "قوية"][score]
    : "استخدم 8 أحرف على الأقل.";
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!form.classList.contains("auth-form")) return;
  event.preventDefault();
  const status = form.querySelector(".auth-status");
  const fields = new FormData(form);
  const value = (name) => String(fields.get(name) || "").trim();
  status.textContent = "";
  if (form.id === "auth-login-form") {
    const identifier = value("identifier");
    const phone = authNormalizePhone(identifier);
    if (!identifier.includes("@") && !phone) {
      status.textContent =
        "الدخول بالمعرّف يحتاج ربط بالخادم. استخدم بريدك أو رقم حسابك المفعّل حالياً.";
      return;
    }
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    status.textContent = "جارٍ تسجيل الدخول…";
    try {
      if (!listingCloud) throw new Error("unavailable");
      const credentials = {
        password: fields.get("password"),
        ...(phone ? { phone } : { email: identifier }),
      };
      const { session } = await cloudResult(
        listingCloud.auth.signInWithPassword(credentials),
      );
      await loadListingDashboard(session);
      form.reset();
      location.hash = returnAfterListingLogin;
      returnAfterListingLogin = "#manage";
    } catch (error) {
      status.textContent =
        "تعذر تسجيل الدخول. تأكد من بياناتك وتفعيل الحساب والاتصال بالإنترنت.";
    } finally {
      button.disabled = false;
    }
  } else if (form.id === "auth-signup-form") {
    if (!authNormalizePhone(value("phone"))) {
      status.textContent =
        "اكتب رقم عراقي صحيح مثل 07700000000 أو +9647700000000.";
      return;
    }
    if (fields.get("password") !== fields.get("confirm")) {
      status.textContent = "كلمتَي المرور غير متطابقتين.";
      return;
    }
    if (!authLocation) {
      status.textContent = "حدد موقعك بالضغط على الخريطة.";
      document.getElementById("signup-map").scrollIntoView({ block: "center" });
      return;
    }
    authRegistrationName = value("fullName");
    form.reset();
    location.hash = "#account-pending";
  } else if (form.id === "auth-forgot-form") {
    const contact = value("contact"),
      channel = value("channel");
    if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      status.textContent = "اختار البريد واكتب عنوان بريد صحيح.";
      return;
    }
    if (channel === "whatsapp" && !authNormalizePhone(contact)) {
      status.textContent =
        "للواتساب اكتب رقم عراقي صحيح، أو اختار البريد للاسترجاع بالبريد.";
      return;
    }
    authRecovery = { contact, channel };
    location.hash = "#verify-code";
  } else if (form.id === "auth-code-form") {
    location.hash = "#reset-password";
  } else if (form.id === "auth-reset-form") {
    if (fields.get("password") !== fields.get("confirm")) {
      status.textContent = "كلمتَي المرور غير متطابقتين.";
      return;
    }
    form.reset();
    status.textContent =
      "اكتملت المعاينة. لم تتغيّر كلمة مرورك الفعلية؛ تفعيل الاسترجاع يحتاج ربط الإرسال والتحقق بالخادم.";
  }
});

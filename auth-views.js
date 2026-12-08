/* Live Supabase authentication; sending requires configured providers. */
const authPreviewNotice =
  "رسائل البريد والهاتف والاسترجاع مؤجلة حالياً؛ تفعيل الحساب بموافقة الأدمن.";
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
  return `<section class="auth-shell"><aside class="auth-aside"><div><span class="auth-kicker">عقارات</span><h2>بيتك… وبداية عمارك</h2><p>بيع، شراء، إيجار وخدمات بناء بمكان واحد.</p></div></aside><div class="auth-card"><a class="auth-brand" href="#home">${brandMark()}<span>عقارات<small>أعمال بناء وترميم</small></span></a><h1>${title}</h1><p class="auth-subtitle">${subtitle}</p>${preview ? `<p class="auth-notice">${authPreviewNotice}</p>` : ""}${content}<a class="auth-back" href="#home">الرجوع لتصفح الموقع ←</a><p class="auth-help"><a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a> · <a href="delete-account.html" target="_blank" rel="noopener">طلب حذف الحساب</a></p></div></section>`;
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
    `<form id="auth-login-form" class="auth-form">${authField("identifier", "اسم المستخدم أو رقم الهاتف أو البريد", "text", 'required autocomplete="username" dir="auto"')}${authPassword("password", "كلمة المرور")}<a class="auth-forgot" href="#forgot-password">هل نسيت كلمة المرور؟</a>${authStatus()}<button type="submit">تسجيل الدخول</button><p class="auth-help">الحساب الجديد يدخل بالمعرّف أو الرقم؛ البريد للحسابات السابقة. النشر والطلبات بعد موافقة الأدمن. رسائل التأكيد مؤجلة.</p></form><p class="auth-switch">ما عندك حساب؟ <a href="#signup">إنشاء حساب جديد</a></p><div class="auth-divider"><span>أو</span></div><a class="button secondary auth-guest" href="#home">دخول كضيف</a><p class="auth-help">الضيف يگدر يتصفح العقارات والخريطة وأعمالنا. نشر الإعلان يحتاج تسجيل الدخول.</p>`,
  );
}
function authSignupView() {
  authLocation = null;
  return authShell(
    "إنشاء حساب جديد",
    "سجّل بياناتك وكلمة المرور، وبعدها يراجع الأدمن طلبك. ما تحتاج رمز تأكيد حالياً.",
    `<ol class="auth-steps"><li class="active">1 البيانات</li><li>2 موافقة الأدمن</li></ol><form id="auth-signup-form" class="auth-form"><div class="auth-grid">${authField("fullName", "الاسم الكامل", "text", 'required minlength="3" maxlength="100" autocomplete="name"')}${authField("username", "المعرّف", "text", 'required pattern="[A-Za-z0-9_.]{3,30}" title="من 3 إلى 30 حرف إنكليزي أو رقم أو _ أو نقطة" autocomplete="username" dir="ltr"')}${authField("phone", "رقم الهاتف (للتواصل، بدون تحقق حالياً)", "tel", 'required autocomplete="tel" placeholder="07700000000" dir="ltr"')}${authField("email", "البريد الإلكتروني (اختياري، للتواصل فقط)", "email", 'autocomplete="email" dir="ltr"')}</div><label class="auth-field" for="auth-governorate"><span>المحافظة</span><select id="auth-governorate" name="governorate" required><option value="">اختار المحافظة</option>${Object.keys(
      authGovernorates,
    )
      .map((c) => `<option>${c}</option>`)
      .join(
        "",
      )}</select></label>${authField("address", "المنطقة والعنوان بالتفصيل", "text", 'required minlength="5" maxlength="300" autocomplete="street-address" placeholder="الحي، الشارع، أقرب نقطة دالة"')}<div class="auth-map-heading"><strong>حدد موقعك على الخريطة</strong><button type="button" class="secondary" id="auth-locate">موقعي الحالي</button></div><p class="auth-help">اختار المحافظة، وبعدها اضغط على موقعك. تكدر تسحب العلامة للتعديل.</p>${mapBox("signup-map")}<p id="auth-coordinates" class="auth-help" aria-live="polite">لم يتم تحديد موقع بعد</p><div class="auth-grid">${authPassword("password", "كلمة المرور", true)}${authPassword("confirm", "تأكيد كلمة المرور", true)}</div><meter id="auth-strength" min="0" max="4" value="0" aria-label="قوة كلمة المرور"></meter><p id="auth-strength-label" class="auth-help">استخدم 8 أحرف على الأقل، والأفضل تخلط أحرف وأرقام ورموز.</p>${authStatus()}<button type="submit">إنشاء الحساب وطلب موافقة الأدمن</button></form><p class="auth-switch">عندك حساب؟ <a href="#listing-login">تسجيل الدخول</a></p>`,
    false,
  );
}
function authForgotView() {
  return authShell("نسيت كلمة المرور؟", "استرجاع كلمة المرور بالرسائل مؤجّل حالياً.",
    '<p class="note">تواصل مع إدارة عقارات لمراجعة حالتك. لا توجد حالياً خدمة إرسال رمز بالبريد أو واتساب، ولا يمكن تغيير كلمة المرور بدون تحقق آمن.</p><a class="button secondary" href="#listing-login">الرجوع لتسجيل الدخول</a>');
}
function authVerifyView() {
  if (!authRecovery) return authForgotView();
  return authShell(
    "تأكيد رمز التحقق",
    "اكتب الرمز اللي وصلك. ما يصير الانتقال بدون تحقق فعلي.",
    `<p class="auth-destination">${esc(authRecovery.contact)}</p><form id="auth-code-form" class="auth-form">${authField("code", "رمز التحقق", "text", 'required inputmode="numeric" pattern="[0-9]{6,10}" minlength="6" maxlength="10" autocomplete="one-time-code" dir="ltr"')}${authStatus()}<button type="submit">تأكيد الرمز</button><button type="button" class="secondary" data-auth-resend>إعادة الإرسال</button></form>`,
  );
}
function authResetView() {
  if (!authRecovery?.verified) return authForgotView();
  return authShell(
    "كلمة مرور جديدة",
    "اكتب كلمة المرور الجديدة وكررها للتأكيد.",
    `<form id="auth-reset-form" class="auth-form">${authPassword("password", "كلمة المرور الجديدة", true)}${authPassword("confirm", "تأكيد كلمة المرور الجديدة", true)}${authStatus()}<button type="submit">حفظ كلمة المرور</button></form>`,
  );
}
function authPendingView() {
  const profile = platformState.profile;
  return authShell(
    "متابعة تفعيل الحساب",
    "يراجع الأدمن بياناتك ويقرر تفعيل الحساب. رسائل التأكيد مؤجلة حالياً.",
    `<div class="auth-pending"><span>◷</span><h2>${profile ? accountStatusLabel(profile.status) : "جارٍ تحميل حالة الحساب"}</h2><p>${esc(profile?.review_note || "تقدر تتصفح كضيف لحد اكتمال تفعيل حسابك.")}</p></div><p class="note">${profile?.verified ? "وسيلة الاتصال مؤكدة سابقاً." : "البريد والرقم بيانات تواصل غير متحققة حالياً؛ لا تحتاج رمزاً للتفعيل بموافقة الأدمن."}</p>${platformState.error ? `<p class="note" role="status">${esc(platformState.error)}</p>` : ""}<button id="platform-refresh" class="secondary">تحديث حالة حسابي</button><a class="button" href="#account">حسابي</a><a class="button secondary" href="#home">تصفح العقارات</a>`,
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
  if (event.target.closest("[data-auth-resend]")) void resendAuthCode();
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
let authLastSent = 0;
async function resendAuthCode() {
  if (DAR_PLATFORM_CONFIG.deferContactVerification) { toast("إرسال رموز التأكيد مؤجّل حالياً."); return; }
  if (!authRecovery) return;
  if (Date.now() - authLastSent < 60000) {
    toast("انتظر دقيقة قبل إعادة الإرسال.");
    return;
  }
  try {
    if (authRecovery.kind === "link-phone")
      await cloudResult(
        listingCloud.auth.resend({
          type: "phone_change",
          phone: authRecovery.contact,
        }),
      );
    else if (authRecovery.kind === "signup" && authRecovery.channel === "email")
      await cloudResult(
        listingCloud.auth.resend({
          type: "signup",
          email: authRecovery.contact,
        }),
      );
    else if (authRecovery.channel === "email")
      await cloudResult(
        listingCloud.auth.resetPasswordForEmail(authRecovery.contact, {
          redirectTo: location.origin + location.pathname,
        }),
      );
    else
      await cloudResult(
        listingCloud.auth.signInWithOtp({
          phone: authRecovery.contact,
          options: {
            channel: DAR_PLATFORM_CONFIG.phoneChannel,
            shouldCreateUser: false,
          },
        }),
      );
    authLastSent = Date.now();
    toast("تم طلب إرسال رمز جديد.");
  } catch {
    toast("تعذر الإرسال. تحقق من المزوّد أو جرّب لاحقاً.");
  }
}
async function authWait(task, message, timeoutMs = 20000) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(task),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
function authAfterSession(session, returnRoute = null) {
  // Establish account identity immediately; optional dashboard loads do not block navigation.
  listingUser = session?.user ?? null;
  listingAdmin = false;
  ownListingIds = [];
  listingRequests = [];
  listingRefresh++;
  resetNotificationIdentity(listingUser?.id);
  resetPlatformIdentity(listingUser?.id);
  void (async () => {
    try {
      await authWait(Promise.all([loadListingDashboard(session), loadPlatform()]),
        "تأخر تحميل حالة الحساب. اضغط تحديث الحالة.", 20000);
    } catch {
      if (listingUser?.id !== session?.user?.id) return;
      platformState.error = "تم تسجيل الدخول، لكن تحميل البيانات تأخر. حدّث حالة حسابك.";
    }
    if (listingUser?.id !== session?.user?.id) return;
    if (returnRoute && platformReady() && location.hash === "#account-pending") location.hash = returnRoute;
    else { refreshPlatformView(); refreshListingView(); }
  })();
}
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!form.classList.contains("auth-form")) return;
  event.preventDefault();
  const button = form.querySelector("[type=submit]");
  if (button.disabled) return;
  const status = form.querySelector(".auth-status"),
    fields = new FormData(form),
    value = (n) => String(fields.get(n) || "").trim();
  status.textContent = "";
  if (
    fields.has("confirm") &&
    fields.get("password") !== fields.get("confirm")
  ) {
    status.textContent = "كلمتَي المرور غير متطابقتين.";
    return;
  }
  const idleLabel = button.textContent;
  button.disabled = true;
  button.textContent = "جارٍ إكمال الطلب…";
  status.textContent = form.id === "auth-signup-form" ? "جارٍ إنشاء الحساب؛ قد يستغرق عدة ثوانٍ." : "جارٍ التحقق من بيانات الدخول…";
  try {
    if (form.id === "auth-login-form") {
      const identifier = value("identifier");
      let session;
      if (identifier.includes("@"))
        ({ session } = await authWait(cloudResult(
          listingCloud.auth.signInWithPassword({
            email: identifier,
            password: fields.get("password"),
          }),
        ), "تأخر رد الدخول بالبريد. تحقق من الاتصال ثم أعد المحاولة."));
      else {
        const data = await invokeAccountAuth({
          identifier: authNormalizePhone(identifier) || identifier.toLowerCase(),
          password: fields.get("password"),
        });
        status.textContent = "تم قبول بيانات الدخول؛ جارٍ فتح الجلسة…";
        ({ session } = await authWait(cloudResult(listingCloud.auth.setSession(data)),
          "تم قبول الدخول لكن فتح الجلسة تأخر. حدّث الصفحة وسجل الدخول مرة ثانية."));
      }
      if (!session?.user) throw new Error("لم تفتح جلسة الدخول. أعد المحاولة.");
      authAfterSession(session, returnAfterListingLogin);
      form.reset();
      location.hash = "#account-pending";
      returnAfterListingLogin = "#manage";
    } else if (form.id === "auth-signup-form") {
      const phone = authNormalizePhone(value("phone"));
      if (!phone) throw new Error("اكتب رقم عراقي صحيح.");
      if (!authLocation) throw new Error("حدد الموقع على الخريطة.");
      const data = {
        full_name: value("fullName"),
        username: value("username").toLowerCase(),
        phone,
        contact_email: value("email"),
        governorate: value("governorate"),
        address: value("address"),
        ...authLocation,
      };
      const result = await invokeAccountAuth({
        action: "register", profile: data, password: fields.get("password"),
      });
      if (result?.error) throw new Error(result.error);
      authRecovery = null;
      status.textContent = "تم إنشاء الحساب بنجاح؛ جارٍ فتح الجلسة…";
      if (result.access_token && result.refresh_token) {
        let session;
        try {
          ({ session } = await authWait(cloudResult(listingCloud.auth.setSession(result)),
            "تم إنشاء الحساب، لكن فتح الجلسة تأخر. سجل الدخول بالمعرّف أو الرقم؛ لا تنشئ حساباً آخر."));
          if (!session?.user) throw new Error("تعذر فتح الجلسة.");
        } catch {
          form.reset();
          toast("تم إنشاء الحساب. سجل الدخول بالمعرّف أو الرقم لمتابعة موافقة الأدمن.");
          location.hash = "#listing-login";
          return;
        }
        authAfterSession(session);
        form.reset();
        location.hash = "#account-pending";
      } else {
        form.reset();
        toast("تم إنشاء الحساب. سجل دخولك بالمعرّف أو الرقم لمتابعة موافقة الأدمن.");
        location.hash = "#listing-login";
      }
    } else if (form.id === "auth-forgot-form") {
      if (DAR_PLATFORM_CONFIG.deferContactVerification) throw new Error("استرجاع كلمة المرور بالرسائل مؤجّل حالياً.");
      const email = value("channel") === "email",
        contact = email
          ? value("contact")
          : authNormalizePhone(value("contact"));
      if (!contact || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)))
        throw new Error("اكتب وسيلة اتصال صحيحة.");
      if (email)
        await cloudResult(
          listingCloud.auth.resetPasswordForEmail(contact, {
            redirectTo: location.origin + location.pathname,
          }),
        );
      else
        await cloudResult(
          listingCloud.auth.signInWithOtp({
            phone: contact,
            options: {
              channel: DAR_PLATFORM_CONFIG.phoneChannel,
              shouldCreateUser: false,
            },
          }),
        );
      authRecovery = {
        kind: "recovery",
        channel: email ? "email" : "phone",
        contact,
        verified: false,
      };
      authLastSent = Date.now();
      location.hash = "#verify-code";
    } else if (form.id === "auth-code-form") {
      if (DAR_PLATFORM_CONFIG.deferContactVerification) throw new Error("التحقق بالرسائل مؤجّل حالياً.");
      if (!authRecovery) throw new Error("اطلب رمزاً جديداً.");
      const email = authRecovery.channel === "email";
      const { session } = await cloudResult(
        listingCloud.auth.verifyOtp({
          ...(email
            ? { email: authRecovery.contact }
            : { phone: authRecovery.contact }),
          token: value("code"),
          type: email
            ? authRecovery.kind === "signup"
              ? "signup"
              : "recovery"
            : authRecovery.kind === "link-phone"
              ? "phone_change"
              : "sms",
        }),
      );
      authRecovery.verified = true;
      await loadListingDashboard(session);
      await loadPlatform();
      location.hash =
        authRecovery.kind === "recovery"
          ? "#reset-password"
          : authRecovery.kind === "link-phone"
            ? "#account"
            : "#account-pending";
    } else if (form.id === "auth-reset-form") {
      if (!authRecovery?.verified) throw new Error("التحقق مطلوب أولاً.");
      await cloudResult(
        listingCloud.auth.updateUser({ password: fields.get("password") }),
      );
      form.reset();
      authRecovery = null;
      toast("تم تغيير كلمة المرور.");
      location.hash = "#account";
    }
  } catch (error) {
    status.textContent =
      "تعذر إكمال العملية. " +
      (error.message || "تأكد من إعدادات الخدمة وبياناتك.");
  } finally {
    button.disabled = false;
    button.textContent = idleLabel;
  }
});

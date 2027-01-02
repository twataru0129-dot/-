// ==========================================================
// プライバシーポリシー・お問い合わせ(販売・課金対応 第4段階B-2、B-3)。
//
// 正式公開の前に決まる値は、下のRELEASE_VALUESだけに書く。未確定の間は
// nullのままにし、仮の連絡先やURLは入れない。nullや形式の正しくない値は
// 「未確定」として扱い、画面には準備中と表示し、リンクは作らない。
// 未確定の項目の一覧は tools/check-release-readiness.js で確認できる。
//
// 公開するサポートページとプライバシーポリシー(support-site/)も、この値と
// index.htmlの本文から作る。変更したら tools/build-support-site.js を実行する。
//
// この2画面への入口は、アプリ版だけに表示する(Web版の表示は変えない)。
// ==========================================================
const AppInfoModule = (() => {
  // 正式公開までに確定する値。お問い合わせ先は、メールとフォームのどちらか
  // 一方でよい(使わない方はnullのままでよい)
  const RELEASE_VALUES = {
    operatorName: null,      // 運営者名
    contactEmail: null,      // お問い合わせ用のメールアドレス
    contactFormUrl: null,    // お問い合わせフォームのURL(https)
    inquiryRetention: null,  // お問い合わせの情報を保存する期間(例: 対応が終わってから○年間)
    privacyPolicyUrl: null,  // 公開するプライバシーポリシーのURL(https)
    privacyPolicyDate: null, // プライバシーポリシーの制定日(画面に出す文字列)
    appStoreUrl: null,       // App Storeの製品ページのURL(https://apps.apple.com/…)
  };

  function textValue(value) {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
  }

  function httpsUrl(value, requiredHost) {
    try {
      const url = new URL(textValue(value));
      if (url.protocol !== "https:" || url.username || url.password) return null;
      if (requiredHost && url.hostname !== requiredHost) return null;
      return url.href;
    } catch (e) {
      return null;
    }
  }

  function emailAddress(value) {
    const text = textValue(value);
    return text && /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(text) ? text : null;
  }

  // 形式を確かめた値。使えないものはすべてnullになる
  function getValues() {
    return {
      operatorName: textValue(RELEASE_VALUES.operatorName),
      contactEmail: emailAddress(RELEASE_VALUES.contactEmail),
      contactFormUrl: httpsUrl(RELEASE_VALUES.contactFormUrl),
      inquiryRetention: textValue(RELEASE_VALUES.inquiryRetention),
      privacyPolicyUrl: httpsUrl(RELEASE_VALUES.privacyPolicyUrl),
      privacyPolicyDate: textValue(RELEASE_VALUES.privacyPolicyDate),
      appStoreUrl: httpsUrl(RELEASE_VALUES.appStoreUrl, "apps.apple.com"),
    };
  }

  // アプリの画面と公開ページで共通の、値から決まる表示
  function getPolicyTexts(v) {
    const ready = !!(v.operatorName && v.privacyPolicyDate && v.inquiryRetention && (v.contactEmail || v.contactFormUrl));
    return {
      "privacy-draft-note": ready ? "" : "この内容は正式公開前の案です。未確定の項目は、正式公開までに掲載します。",
      "privacy-retention": `お問い合わせの情報を保存する期間：${v.inquiryRetention || "準備中"}`,
      "privacy-operator": `運営者：${v.operatorName || "準備中"}`,
      "privacy-date": `制定日：${v.privacyPolicyDate || "準備中"}`,
    };
  }

  // idの要素に文章を入れる。値が無ければ要素ごと隠す
  function setText(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("hidden", !text);
  }

  function setLink(id, href) {
    const el = document.getElementById(id);
    if (!el) return;
    if (href) el.href = href;
    else el.removeAttribute("href");
    el.classList.toggle("hidden", !href);
  }

  function render() {
    const v = getValues();
    const hasContact = !!(v.contactEmail || v.contactFormUrl);

    for (const [id, text] of Object.entries(getPolicyTexts(v))) setText(id, text);
    setLink("privacy-public-link", v.privacyPolicyUrl);

    setText("contact-pending", hasContact ? "" : "お問い合わせ先は準備中です。正式公開までに、この画面に掲載します。");
    document.getElementById("contact-ready").classList.toggle("hidden", !hasContact);
    setLink("contact-form-link", v.contactFormUrl);
    setLink("contact-email-link", v.contactEmail && `mailto:${v.contactEmail}`);
    setText("contact-email-text", v.contactEmail);
  }

  function initUI() {
    const isNative = typeof EntitlementModule !== "undefined" && EntitlementModule.isNativeApp();
    document.getElementById("home-app-info-links").classList.toggle("hidden", !isNative);
    if (!isNative) return;
    render();
    document.getElementById("btn-open-privacy").addEventListener("click", () => showScreen("screen-privacy"));
    // お問い合わせ画面の「戻る」は、開いた元の画面へ戻す
    const openContact = (from) => {
      document.querySelector("#screen-contact .btn-back").dataset.back = from;
      showScreen("screen-contact");
    };
    document.getElementById("btn-open-contact").addEventListener("click", () => openContact("screen-top"));
    document.getElementById("btn-privacy-contact").addEventListener("click", () => openContact("screen-privacy"));
  }

  return { initUI, getValues, getPolicyTexts };
})();

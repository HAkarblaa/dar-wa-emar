(() => {
  const androidWebView = /Android/i.test(navigator.userAgent) && /\bwv\b/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (androidWebView || standalone) return;

  let pending;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
  });
  window.addEventListener('appinstalled', () => {
    pending = undefined;
    const control = document.getElementById('site-install');
    if (control) control.hidden = true;
    const info = document.getElementById('site-install-help');
    if (info) info.hidden = true;
  });

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('site-install');
    const help = document.getElementById('site-install-help');
    const appleMobile = /iPad|iPhone|iPod/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    function showHelp() {
      help.textContent = appleMobile
        ? 'افتح الموقع في Safari، واضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.'
        : 'من قائمة المتصفح اختَر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.';
      help.hidden = false;
    }
    button.hidden = false;
    button.addEventListener('click', async () => {
      if (!pending) return showHelp();
      const prompt = pending;
      pending = undefined;
      button.disabled = true;
      try { await prompt.prompt(); }
      catch { showHelp(); }
      finally { button.disabled = false; }
    });
  });
})();

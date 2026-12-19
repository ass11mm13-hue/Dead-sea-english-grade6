const installButton = document.getElementById('install-app');

if (installButton && location.protocol !== 'file:' && !document.documentElement.dataset.standalone) {
  let installRequest;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  installButton.hidden = Boolean(installed);

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installRequest = event;
  });

  window.addEventListener('appinstalled', () => {
    installRequest = null;
    installButton.hidden = true;
  });

  installButton.onclick = async () => {
    if (installRequest) {
      const prompt = installRequest;
      installRequest = null;
      await prompt.prompt();
      return;
    }
    showDialog('ثبّت التطبيق', `
      <p>على أندرويد، افتح قائمة Chrome واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>
      <p>على iPhone وiPad، افتح الموقع في Safari، واضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</p>
      <p>على اللابتوب، افتح الموقع في Chrome أو Edge واختر «تثبيت التطبيق» من شريط العنوان أو قائمة المتصفح.</p>
    `);
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(error => {
      console.warn('Dead Sea app registration:', error.message);
    });
  }
}

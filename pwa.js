const appPage = document.documentElement;

if (location.protocol !== 'file:' && !appPage.dataset.standalone) {
  let installRequest;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!installed) appPage.dataset.appInstall = '';

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installRequest = event;
  });

  window.addEventListener('appinstalled', () => {
    installRequest = null;
    delete appPage.dataset.appInstall;
  });

  document.addEventListener('click', async event => {
    if (!event.target.closest('[data-install-app]')) return;
    if (installRequest) {
      const prompt = installRequest;
      installRequest = null;
      try {
        await prompt.prompt();
        return;
      } catch (error) {
        console.warn('Dead Sea app install prompt:', error.message);
      }
    }
    showDialog('ثبّت التطبيق', `
      <p>على أندرويد، افتح قائمة Chrome واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>
      <p>على iPhone وiPad، افتح الموقع في Safari، واضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</p>
      <p>على اللابتوب، افتح الموقع في Chrome أو Edge واختر «تثبيت التطبيق» من شريط العنوان أو قائمة المتصفح.</p>
    `);
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(error => {
      console.warn('Dead Sea app registration:', error.message);
    });
  }
}

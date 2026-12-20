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
    const enableOfflineDownload = () => {
      const offlineButton = document.getElementById('offline-app');
      offlineButton.hidden = false;
      offlineButton.onclick = showOfflineDownload;
    };
    if (navigator.serviceWorker.controller) enableOfflineDownload();
    else navigator.serviceWorker.addEventListener('controllerchange', enableOfflineDownload, { once: true });
  }
}

function requestOfflineMedia(type) {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return Promise.reject(new Error('No active service worker for this page'));
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timeout = setTimeout(() => {
      port1.close();
      reject(new Error('Offline media request timed out'));
    }, type === 'offline-download' ? 300_000 : 5000);
    port1.onmessage = ({ data }) => {
      clearTimeout(timeout);
      port1.close();
      if (data.error) reject(new Error('Could not save offline media'));
      else resolve(data.ready);
    };
    worker.postMessage({ type }, [port2]);
  });
}

function showOfflineDownload() {
  showDialog('الدرس بدون إنترنت', `
    <p>نزّل الفيديوهات والترجمة على هذا الجهاز (حوالي 10 ميغابايت).</p>
    <div class="row"><button type="button" class="primary" id="offline-save" disabled>نزّل الدرس والفيديوهات</button></div>
    <p id="offline-result" role="status">جارٍ فحص النسخة المحفوظة…</p>
  `);
  const button = document.getElementById('offline-save');
  const result = document.getElementById('offline-result');
  const readyMessage = 'الدرس والفيديوهات جاهزة للعمل بدون إنترنت على هذا الجهاز.';

  requestOfflineMedia('offline-status').then(ready => {
    result.textContent = ready ? readyMessage : 'اتصل بالإنترنت واضغط زر التنزيل مرة واحدة.';
    button.disabled = ready;
  }).catch(() => {
    result.textContent = 'حدّث الصفحة وأنت متصل بالإنترنت ثم أعد المحاولة.';
  });

  button.onclick = async () => {
    button.disabled = true;
    result.textContent = 'جارٍ تنزيل الفيديوهات والترجمة… أبقِ التطبيق مفتوحًا.';
    navigator.storage?.persist?.().catch(() => {});
    try {
      const ready = await requestOfflineMedia('offline-download');
      if (!ready) throw new Error('Incomplete offline download');
      result.textContent = readyMessage;
    } catch {
      button.disabled = false;
      result.textContent = 'تعذّر التنزيل. تحقّق من الاتصال والمساحة المتاحة، ثم حاول مرة أخرى.';
    }
  };
}

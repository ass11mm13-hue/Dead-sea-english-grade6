(() => {
  if (location.protocol === 'file:' || document.documentElement.dataset.standalone) return;

  const slideTitles = [
    'زيارة إلى البحر الميت',
    'المشكلة التعليمية وفكرة المشروع',
    'الأهداف والفئة المستهدفة والارتباط بالمنهاج',
    'الأساس التربوي وتوظيف التقنية',
    'تصميم المشروع وتجربة الاستخدام',
  ];
  // The links are aligned with their locations on the fifth slide of the unified deck.
  const stations = [
    { title: 'انطق وقارن', lesson: 'pronunciation', x: 40.875, y: 73.2 },
    { title: 'اكتشف المكان', lesson: 'explore', x: 24.375, y: 73.2 },
    { title: 'حوار تسنيم ونسمة', lesson: 'dialogue', x: 7.875, y: 73.2 },
    { title: 'مختبر اللغة', lesson: 'present-perfect', x: 40.875, y: 77.2 },
    { title: 'التحدّي والشهادة', lesson: 'challenge', x: 24.375, y: 77.2 },
    { title: 'شرح الدرس', lesson: 'full-lesson', x: 7.875, y: 77.2 },
  ];
  const label = (ar, en) => document.documentElement.lang === 'ar' ? ar : en;
  let downloadHref;
  let resumeButton;

  function openStation(lesson) {
    closeDialog();
    if (!resumeButton) {
      resumeButton = document.createElement('button');
      resumeButton.type = 'button';
      resumeButton.className = 'icon-btn';
      resumeButton.id = 'workshop-resume';
      resumeButton.textContent = label('الرجوع إلى العرض', 'Back to slides');
      resumeButton.onclick = () => openViewer(slideTitles.length - 1);
      document.querySelector('.top-tools').append(resumeButton);
    }
    if (lesson === 'full-lesson') {
      go(0, false);
      $('lesson-explanation').scrollIntoView({ behavior: 'instant' });
      return;
    }
    go(lessonPages.get(lesson) ?? 0);
  }

  function openViewer(initialSlide) {
    let current = initialSlide;
    let toggleFullscreen;
    const fullscreen = document.fullscreenEnabled && document.documentElement.requestFullscreen;
    document.querySelectorAll('video').forEach(video => video.pause());
    stopSpeech();
    showDialog(label('عرض الباوربوينت', 'PowerPoint presentation'), `
      <div class="workshop-stage">
        <img id="workshop-slide" width="1600" height="900" lang="ar" dir="rtl">
        <div id="workshop-slide-links" hidden></div>
      </div>
      <div class="workshop-controls" aria-label="${label('أدوات العرض', 'Presentation controls')}">
        <button type="button" class="secondary" id="workshop-previous">${label('السابق', 'Previous')}</button>
        <span id="workshop-count" dir="ltr" role="status"></span>
        <button type="button" class="primary" id="workshop-next">${label('التالي', 'Next')}</button>
        ${fullscreen ? '<button type="button" class="secondary" id="workshop-fullscreen"></button>' : ''}
        <a id="workshop-download" download>${label('تنزيل الباوربوينت', 'Download PowerPoint')}</a>
      </div>`);
    $('modal').classList.add('workshop-overlay');
    $('workshop-download').href = downloadHref;
    const img = $('workshop-slide');
    const lastSlide = slideTitles.length - 1;
    const links = $('workshop-slide-links');
    const prev = $('workshop-previous');
    const next = $('workshop-next');
    const linksFragment = document.createDocumentFragment();
    for (const {title, lesson, x, y} of stations) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'workshop-station';
      button.textContent = title;
      button.lang = 'ar';
      button.dataset.keepLanguage = '';
      button.style.left = `${x}%`;
      button.style.top = `${y}%`;
      button.onclick = () => openStation(lesson);
      linksFragment.append(button);
    }
    const homeLink = document.createElement('button');
    homeLink.type = 'button';
    homeLink.className = 'workshop-station workshop-station-home';
    homeLink.textContent = 'افتحي التطبيق للعرض العملي';
    homeLink.dataset.keepLanguage = '';
    homeLink.onclick = () => openStation('home');
    linksFragment.append(homeLink);
    links.append(linksFragment);

    const show = index => {
      current = Math.max(0, Math.min(index, lastSlide));
      img.alt = slideTitles[current];
      const imageVersion = current === 3 ? '?v=2' : '';
      img.src = `media/workshop-slides/slide-${current + 1}.webp${imageVersion}`;
      $('workshop-count').textContent = `${current + 1} / ${slideTitles.length}`;
      links.hidden = current !== lastSlide;
      prev.disabled = current === 0;
      next.disabled = current === lastSlide;
    };
    // Move focus away from a navigation button before it becomes disabled.
    prev.onclick = () => { if (current === 1) next.focus(); show(current - 1); };
    next.onclick = () => { if (current === lastSlide - 1) prev.focus(); show(current + 1); };
    const navigate = event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      if (event.key === 'ArrowRight') next.click();
      else prev.click();
    };
    document.addEventListener('keydown', navigate);
    if (fullscreen) {
      const button = $('workshop-fullscreen');
      toggleFullscreen = () => {
        button.textContent = document.fullscreenElement
          ? label('خروج من ملء الشاشة', 'Exit full screen')
          : label('ملء الشاشة', 'Full screen');
      };
      document.addEventListener('fullscreenchange', toggleFullscreen);
      button.onclick = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {
          button.hidden = true;
        }
      };
      toggleFullscreen();
    }
    const removeDialogKeys = modalCleanup;
    modalCleanup = () => {
      removeDialogKeys();
      document.removeEventListener('keydown', navigate);
      if (toggleFullscreen) document.removeEventListener('fullscreenchange', toggleFullscreen);
    };
    show(current);
  }

  const openFromLink = link => {
    downloadHref = link.href;
    openViewer(0);
  };

  document.addEventListener('click', event => {
    const link = event.target.closest('#workshop-presentation');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openFromLink(link);
  });

  if (new URLSearchParams(location.search).get('view') === 'slides') {
    const link = $('workshop-presentation');
    if (link) openFromLink(link);
  }
})();

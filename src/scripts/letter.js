const letter = document.querySelector('#letter');
const env = document.querySelector('.env');
const flap = document.querySelector('.flap');
const seal = document.querySelector('.seal-hit');
const foldTop = document.querySelector('.fold-top');
const view = document.querySelector('#letter-view');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const flapSpace = document.querySelector('.flap-space');
const halfMs = 320;
const riseMs = 800;
const zoomMs = 1100;

let pagesReady = false;
let savedScroll = 0;
let animating = false;
let open = false;
let flapOpen = false;
let epoch = 0;
let seeded = false;
let locked = false;

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function frame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function clearPlace() {
  view.style.left = '';
  view.style.top = '';
  view.style.width = '';
  view.style.height = '';
  view.style.right = '';
  view.style.bottom = '';
  view.style.transform = '';
  view.style.filter = '';
  view.style.zIndex = '';
  view.style.position = '';
}

function mouthBox() {
  const rect = letter.getBoundingClientRect();
  const hUp = Math.round(Math.min(window.innerHeight * 0.7, rect.width * 1.25));
  const tuck = Math.round(rect.height * 0.3);
  return {
    x: rect.left,
    w: rect.width,
    yIn: rect.top,
    hIn: rect.height,
    yUp: rect.top - (hUp - tuck),
    hUp,
  };
}

function placeBox(box, y, h) {
  view.style.right = 'auto';
  view.style.bottom = 'auto';
  view.style.transform = 'none';
  view.style.left = `${box.x}px`;
  view.style.width = `${box.w}px`;
  view.style.top = `${y}px`;
  view.style.height = `${h}px`;
}

function boxFrame(box, y, h, blur) {
  return {
    top: `${y}px`,
    left: `${box.x}px`,
    width: `${box.w}px`,
    height: `${h}px`,
    filter: `blur(${blur}px)`,
  };
}

function lockScroll() {
  if (locked) return;
  savedScroll = window.scrollY;
  document.body.style.position = 'fixed';
  document.body.style.top = `-${savedScroll}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  locked = true;
}

function unlockScroll() {
  if (!locked) return;
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.left = '';
  document.body.style.right = '';
  document.body.style.width = '';
  locked = false;
  window.scrollTo(0, savedScroll);
}

function transitionDone(el, ms) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener('transitionend', onEnd);
      resolve();
    };
    const onEnd = (event) => {
      if (event.target === el && event.propertyName === 'transform') finish();
    };
    el.addEventListener('transitionend', onEnd);
    window.setTimeout(finish, ms + 80);
  });
}

async function flipFlap(opening, mine) {
  if (!foldTop || flapOpen === opening) return true;
  if (reduceMotion) {
    if (mine !== epoch) return false;
    foldTop.classList.toggle('is-flipped', opening);
    foldTop.setAttribute('aria-expanded', String(opening));
    flapOpen = opening;
    return true;
  }

  foldTop.style.transition = `transform ${halfMs}ms ease-in`;
  foldTop.style.transform = 'scaleY(0.02)';
  await transitionDone(foldTop, halfMs);
  if (mine !== epoch) return false;

  foldTop.style.transition = 'none';
  foldTop.classList.toggle('is-flipped', opening);
  foldTop.style.transform = 'scaleY(0.02)';
  await frame();
  await frame();
  if (mine !== epoch) return false;

  foldTop.style.transition = `transform ${halfMs}ms ease-out`;
  foldTop.style.transform = 'scaleY(1)';
  await transitionDone(foldTop, halfMs);
  if (mine !== epoch) return false;
  foldTop.style.transition = '';
  foldTop.style.transform = '';
  foldTop.setAttribute('aria-expanded', String(opening));
  flapOpen = opening;
  return true;
}

function tuckFlap() {
  if (foldTop) foldTop.style.zIndex = '1';
}

function restoreFlap() {
  if (foldTop) foldTop.style.zIndex = '';
}

function finishOpen(target) {
  view.classList.add('is-settled');
  clearPlace();
  animating = false;
  open = true;
  foldTop?.setAttribute('aria-expanded', 'true');
  view.focus({ preventScroll: true });
  if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

function fullFrame() {
  return {
    top: '0px',
    left: '0px',
    width: `${window.innerWidth}px`,
    height: `${window.innerHeight}px`,
    filter: 'blur(0px)',
  };
}

function pushLetter() {
  if (seeded) return;
  history.pushState({ letter: 1 }, '');
  seeded = true;
}

function shutFast() {
  view.getAnimations().forEach((animation) => animation.cancel());
  clearPlace();
  restoreFlap();
  if (foldTop) {
    foldTop.classList.remove('is-flipped');
    foldTop.style.transition = '';
    foldTop.style.transform = '';
    foldTop.setAttribute('aria-expanded', 'false');
  }
  flapOpen = false;
  letter?.classList.remove('is-opening');
  unlockScroll();
  animating = false;
  open = false;
}

function loadLetterPages() {
  if (pagesReady || !view) return;
  pagesReady = true;
  view.querySelectorAll('img[data-src]').forEach((img) => {
    const next = img.dataset.src;
    if (next && img.getAttribute('src') !== next) img.src = next;
  });
  document.querySelector('.page-six')?.classList.add('is-ready');
}

async function openLetter(target) {
  if (!letter || !view) return;
  loadLetterPages();
  if (open) {
    target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  if (animating) return;
  const mine = ++epoch;
  animating = true;
  pushLetter();
  letter.classList.add('is-opening');

  const flipped = await flipFlap(true, mine);
  if (!flipped || mine !== epoch) return;

  tuckFlap();
  if (reduceMotion) {
    lockScroll();
    finishOpen(target);
    return;
  }

  await wait(140);
  if (mine !== epoch) return;
  lockScroll();
  await frame();
  if (mine !== epoch) return;
  const box = mouthBox();
  view.classList.remove('is-settled');
  view.style.position = 'fixed';
  view.style.zIndex = '2';
  placeBox(box, box.yIn, box.hIn);
  await frame();
  if (mine !== epoch) return;

  const rise = view.animate(
    [boxFrame(box, box.yIn, box.hIn, 0), boxFrame(box, box.yUp, box.hUp, 0)],
    { duration: riseMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
  );
  await rise.finished.catch(() => {});
  if (mine !== epoch) return;
  placeBox(box, box.yUp, box.hUp);
  rise.cancel();

  view.style.zIndex = '80';
  const zoom = view.animate(
    [{ ...boxFrame(box, box.yUp, box.hUp, 1.4) }, fullFrame()],
    { duration: zoomMs, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' },
  );
  await zoom.finished.catch(() => {});
  if (mine !== epoch) return;
  zoom.cancel();
  finishOpen(target);
}

async function closeLetter(fromHistory = false) {
  if (!fromHistory && seeded) {
    history.back();
    return;
  }
  if (!open && !animating) {
    seeded = false;
    return;
  }
  const mine = ++epoch;
  seeded = false;
  if (!open) {
    shutFast();
    return;
  }
  if (animating) return;
  animating = true;
  view.scrollTo(0, 0);
  view.style.position = 'fixed';
  view.style.zIndex = '80';
  view.style.right = 'auto';
  view.style.bottom = 'auto';
  view.style.left = '0px';
  view.style.top = '0px';
  view.style.width = `${window.innerWidth}px`;
  view.style.height = `${window.innerHeight}px`;
  view.classList.remove('is-settled');

  if (reduceMotion) {
    clearPlace();
    restoreFlap();
    await flipFlap(false, mine);
    letter.classList.remove('is-opening');
    unlockScroll();
    animating = false;
    open = false;
    foldTop?.focus();
    return;
  }

  const box = mouthBox();
  const zoomOut = view.animate(
    [fullFrame(), { ...boxFrame(box, box.yUp, box.hUp, 1.4) }],
    { duration: zoomMs, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
  await zoomOut.finished;
  if (mine !== epoch) return;
  placeBox(box, box.yUp, box.hUp);
  zoomOut.cancel();

  view.style.zIndex = '2';
  const sink = view.animate(
    [boxFrame(box, box.yUp, box.hUp, 0), boxFrame(box, box.yIn, box.hIn, 0)],
    { duration: riseMs, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );
  await sink.finished;
  if (mine !== epoch) return;
  sink.cancel();

  clearPlace();
  restoreFlap();
  await flipFlap(false, mine);
  letter.classList.remove('is-opening');
  unlockScroll();
  animating = false;
  open = false;
  foldTop?.focus();
}

function savePdf(link) {
  if (link.dataset.downloading === 'true') return;
  link.dataset.downloading = 'true';
  link.classList.add('is-downloading');
  link.setAttribute('aria-busy', 'true');

  const wait = document.createElement('span');
  wait.className = 'dl-wait';
  wait.setAttribute('role', 'status');
  wait.innerHTML = '<span class="dl-spin" aria-hidden="true"></span><span class="dl-label">Downloading…</span>';
  link.appendChild(wait);
  const label = wait.querySelector('.dl-label');

  const finish = () => {
    wait.remove();
    link.classList.remove('is-downloading');
    link.removeAttribute('aria-busy');
    delete link.dataset.downloading;
  };

  fetch(link.href)
    .then((response) => {
      if (!response.ok || !response.body) throw new Error('download failed');
      const total = Number(response.headers.get('content-length')) || 0;
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;

      const pump = () => reader.read().then(({ done, value }) => {
        if (done) return;
        chunks.push(value);
        received += value.length;
        if (total) {
          const percent = Math.min(99, Math.round((received / total) * 100));
          label.textContent = `Downloading… ${percent}%`;
        }
        return pump();
      });

      return pump().then(() => new Blob(chunks, { type: 'application/pdf' }));
    })
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      const saver = document.createElement('a');
      saver.href = url;
      saver.download = link.getAttribute('download') || 'download.pdf';
      document.body.appendChild(saver);
      saver.click();
      saver.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      finish();
    })
    .catch(() => {
      finish();
      window.location.assign(link.href);
    });
}

seal?.addEventListener('click', () => openLetter());

foldTop?.addEventListener('click', () => openLetter());

window.addEventListener('popstate', () => {
  if (seeded) closeLetter(true);
});

document.addEventListener('click', (event) => {
  const fileLink = event.target.closest('a[download]');
  if (fileLink) {
    const href = fileLink.getAttribute('href') || '';
    if (/\.pdf(?:$|[?#])/i.test(href)) {
      event.preventDefault();
      savePdf(fileLink);
      return;
    }
  }

  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const id = link.getAttribute('href').slice(1);
  const target = document.getElementById(id);
  if (!target || !view.contains(target)) return;
  event.preventDefault();
  openLetter(target);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && open) closeLetter();
});

const hashId = window.location.hash.slice(1);
if (hashId) {
  const hashed = document.getElementById(hashId);
  if (hashed && view.contains(hashed)) openLetter(hashed);
}

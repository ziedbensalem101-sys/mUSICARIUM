/* ==========================================================================
   MUSICARIUM PRODUCTION // STUDIO INTERACTION & AUDIO ENGINE
   ========================================================================== */

(() => {
  'use strict';

  // Header scroll state & mobile navigation
  const header = document.getElementById('site-header');
  const menuToggle = document.getElementById('menu-toggle');
  const navList = document.getElementById('nav-list');

  window.addEventListener('scroll', () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 28);
  }, { passive: true });

  menuToggle?.addEventListener('click', () => {
    const isOpen = navList.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  navList?.querySelectorAll('a').forEach((anchor) => {
    anchor.addEventListener('click', () => {
      navList.classList.remove('is-open');
      menuToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  // Web Audio Studio Reel Synthesizer
  const tracks = [
    {
      label: 'SHOWREEL 01 — MIDNIGHT HORIZON (INSTRUMENTAL)',
      barTitle: '01 — MIDNIGHT HORIZON · 92 BPM · D MINOR',
      bpm: 92,
      rootHz: 73.42,
      scale: [1, 1.189, 1.335, 1.498, 1.782],
      cutoff: 520,
      style: 'pulse'
    },
    {
      label: 'SHOWREEL 02 — THE RED LINE (FEATURE SCORE)',
      barTitle: '02 — THE RED LINE · 76 BPM · C# MINOR',
      bpm: 76,
      rootHz: 69.3,
      scale: [1, 1.122, 1.335, 1.498, 1.682],
      cutoff: 440,
      style: 'score'
    },
    {
      label: 'SHOWREEL 03 — AFTERHOURS SESSIONS (LP MIX)',
      barTitle: '03 — AFTERHOURS SESSIONS · 116 BPM · F MINOR',
      bpm: 116,
      rootHz: 87.31,
      scale: [1, 1.189, 1.335, 1.498, 1.888],
      cutoff: 760,
      style: 'groove'
    },
    {
      label: 'SHOWREEL 04 — SUNDOWN CAMPAIGN (COMMERCIAL)',
      barTitle: '04 — SUNDOWN CAMPAIGN · 124 BPM · E PHRYGIAN',
      bpm: 124,
      rootHz: 82.41,
      scale: [1, 1.059, 1.335, 1.498, 1.782],
      cutoff: 880,
      style: 'drive'
    }
  ];

  const audioBar = document.getElementById('audio-bar');
  const mainPlayBtn = document.getElementById('main-play-btn');
  const prevBtn = document.getElementById('prev-track');
  const nextBtn = document.getElementById('next-track');
  const volumeSlider = document.getElementById('volume-slider');
  const playerState = document.getElementById('player-state');
  const playerTitle = document.getElementById('player-title');
  const playerClock = document.getElementById('player-clock');
  const meterBarsEl = document.getElementById('meter-bars');

  const heroReelBtn = document.getElementById('hero-reel-btn');
  const heroPlayIcon = document.getElementById('hero-play-icon');
  const heroPlayText = document.getElementById('hero-play-text');
  const heroTrackName = document.getElementById('hero-track-name');
  const heroTrackTime = document.getElementById('hero-track-time');
  const playItemBtns = document.querySelectorAll('.play-item-btn');

  const meterBars = [];
  if (meterBarsEl) {
    for (let i = 0; i < 20; i++) {
      const bar = document.createElement('span');
      bar.className = 'meter-bar';
      meterBarsEl.appendChild(bar);
      meterBars.push(bar);
    }
  }

  let audioCtx = null;
  let masterGain = null;
  let analyser = null;
  let freqData = null;
  let isPlaying = false;
  let activeTrack = 0;
  let stepTimer = null;
  let clockTimer = null;
  let elapsed = 0;
  let stepCount = 0;
  let padOscA = null;
  let padOscB = null;

  function computeGain() {
    const val = Number(volumeSlider?.value ?? 60);
    return (val / 100) * 0.42;
  }

  function initAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = computeGain();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  volumeSlider?.addEventListener('input', () => {
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(computeGain(), audioCtx.currentTime, 0.04);
    }
  });

  function triggerStep(track) {
    if (!audioCtx || !isPlaying) return;
    const now = audioCtx.currentTime;

    if (stepCount % 4 === 0 || (track.style === 'drive' && stepCount % 4 === 2)) {
      const kick = audioCtx.createOscillator();
      const kGain = audioCtx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(110, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      kGain.gain.setValueAtTime(0.62, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      kick.connect(kGain).connect(masterGain);
      kick.start(now);
      kick.stop(now + 0.3);
    }

    const ratio = track.scale[stepCount % track.scale.length];
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const env = audioCtx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(track.rootHz * ratio * (stepCount % 8 === 6 ? 2 : 1), now);

    filter.type = 'lowpass';
    filter.Q.value = 4;
    filter.frequency.setValueAtTime(track.cutoff * 1.7, now);
    filter.frequency.exponentialRampToValueAtTime(track.cutoff * 0.45, now + 0.22);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.2, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter).connect(env).connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
    stepCount += 1;
  }

  function startTrack(index) {
    initAudio();
    stopTrack(false);

    activeTrack = (index + tracks.length) % tracks.length;
    const track = tracks[activeTrack];
    isPlaying = true;
    elapsed = 0;
    stepCount = 0;

    const now = audioCtx.currentTime;
    const padFilter = audioCtx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(340, now);

    const padGain = audioCtx.createGain();
    padGain.gain.setValueAtTime(0.001, now);
    padGain.gain.linearRampToValueAtTime(0.13, now + 0.55);

    padOscA = audioCtx.createOscillator();
    padOscB = audioCtx.createOscillator();
    padOscA.type = 'sawtooth';
    padOscB.type = 'triangle';
    padOscA.frequency.setValueAtTime(track.rootHz * 2, now);
    padOscB.frequency.setValueAtTime(track.rootHz * 3.01, now);

    padOscA.connect(padFilter);
    padOscB.connect(padFilter);
    padFilter.connect(padGain).connect(masterGain);
    padOscA.start(now);
    padOscB.start(now);

    const intervalMs = (60 / track.bpm / 2) * 1000;
    triggerStep(track);
    stepTimer = setInterval(() => triggerStep(track), intervalMs);

    clockTimer = setInterval(() => {
      elapsed = (elapsed + 1) % 91;
      const m = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const s = String(elapsed % 60).padStart(2, '0');
      const stamp = `${m}:${s} / 01:30`;
      if (playerClock) playerClock.textContent = stamp;
      if (heroTrackTime) heroTrackTime.textContent = stamp;
    }, 1000);

    updatePlayerUI();
  }

  function stopTrack(refreshUi = true) {
    isPlaying = false;
    clearInterval(stepTimer);
    clearInterval(clockTimer);
    stepTimer = null;
    clockTimer = null;

    if (padOscA) { try { padOscA.stop(); } catch (_) {} padOscA = null; }
    if (padOscB) { try { padOscB.stop(); } catch (_) {} padOscB = null; }

    if (refreshUi) updatePlayerUI();
  }

  function updatePlayerUI() {
    const track = tracks[activeTrack];
    if (playerTitle) playerTitle.textContent = track.barTitle;
    if (heroTrackName) heroTrackName.textContent = track.label;
    if (mainPlayBtn) mainPlayBtn.textContent = isPlaying ? '❚❚' : '▶';
    if (playerState) playerState.textContent = isPlaying ? 'PLAYING STUDIO MASTER' : 'STUDIO PLAYER READY';
    audioBar?.classList.toggle('is-playing', isPlaying);

    heroReelBtn?.classList.toggle('is-playing', isPlaying);
    if (heroPlayIcon) heroPlayIcon.textContent = isPlaying ? '❚❚' : '▶';
    if (heroPlayText) heroPlayText.textContent = isPlaying ? 'PAUSE AUDIO REEL' : 'PLAY AUDIO REEL';

    playItemBtns.forEach((btn) => {
      const idx = Number(btn.dataset.track);
      const active = isPlaying && idx === activeTrack;
      btn.classList.toggle('is-active', active);
      btn.textContent = active ? '❚❚ PAUSE MASTER' : '▶ LISTEN MASTER';
    });
  }

  function toggleTrack(idx = activeTrack) {
    if (isPlaying && idx === activeTrack) stopTrack(true);
    else startTrack(idx);
  }

  mainPlayBtn?.addEventListener('click', () => toggleTrack(activeTrack));
  heroReelBtn?.addEventListener('click', () => toggleTrack(activeTrack));
  prevBtn?.addEventListener('click', () => startTrack(activeTrack - 1));
  nextBtn?.addEventListener('click', () => startTrack(activeTrack + 1));

  playItemBtns.forEach((btn) => {
    btn.addEventListener('click', () => toggleTrack(Number(btn.dataset.track)));
  });

  // Hero Reel Canvas Wave + Meter Bars
  const waveCanvas = document.getElementById('reel-wave');
  const wCtx = waveCanvas?.getContext('2d');
  let phase = 0;

  function sizeWave() {
    if (!waveCanvas) return;
    waveCanvas.width = waveCanvas.offsetWidth;
    waveCanvas.height = waveCanvas.offsetHeight;
  }
  sizeWave();
  window.addEventListener('resize', sizeWave, { passive: true });

  function animateAudioVisuals() {
    phase += isPlaying ? 0.07 : 0.015;
    let energy = 0.25;
    if (analyser && freqData && isPlaying) {
      analyser.getByteFrequencyData(freqData);
      const avg = freqData.reduce((a, b) => a + b, 0) / freqData.length;
      energy = 0.35 + (avg / 255) * 1.4;
    }

    meterBars.forEach((bar, i) => {
      if (isPlaying && freqData) {
        const v = freqData[i % freqData.length] / 255;
        bar.style.height = `${Math.max(5, Math.round(v * 28))}px`;
      } else {
        bar.style.height = `${5 + Math.round(Math.abs(Math.sin(phase + i * 0.45)) * 4)}px`;
      }
    });

    if (wCtx && waveCanvas) {
      const w = waveCanvas.width;
      const h = waveCanvas.height;
      wCtx.clearRect(0, 0, w, h);

      const grad = wCtx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(252, 124, 25, 0.8)');
      grad.addColorStop(0.5, 'rgba(245, 83, 38, 0.72)');
      grad.addColorStop(1, 'rgba(232, 46, 49, 0.8)');

      wCtx.beginPath();
      const amp = 14 * energy;
      for (let x = 0; x <= w; x += 4) {
        const y = h * 0.56 + Math.sin(x * 0.015 + phase) * amp + Math.cos(x * 0.008 - phase) * (amp * 0.45);
        if (x === 0) wCtx.moveTo(x, y);
        else wCtx.lineTo(x, y);
      }
      wCtx.strokeStyle = grad;
      wCtx.lineWidth = 1.75;
      wCtx.stroke();
    }

    requestAnimationFrame(animateAudioVisuals);
  }
  requestAnimationFrame(animateAudioVisuals);

  // Portfolio Filters
  const filterBtns = document.querySelectorAll('.filter-btn');
  const workItems = document.querySelectorAll('.work-item');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      workItems.forEach((item) => {
        const show = cat === 'all' || item.dataset.category === cat;
        item.classList.toggle('is-hidden', !show);
      });
    });
  });

  // Production Credits Modal
  const dossiers = [
    {
      img: './assets/av-cinema.jpg',
      tag: 'MUSIC VIDEO · 2026',
      title: 'MIDNIGHT HORIZON',
      summary: 'Single-take performance film directed and scored by Musicarium Production inside an industrial concrete hall, uniting live lighting choreography with original dark-electronic production.',
      role: 'Musicarium Production',
      chain: 'Cinema Camera + Analog Stem Mix',
      format: '4K Master + Social Cutdowns'
    },
    {
      img: './assets/modular-synth.jpg',
      tag: 'ORIGINAL SCORE · 2026',
      title: 'THE RED LINE — FEATURE SCORE',
      summary: 'Original narrative feature score combining acoustic chamber strings, prepared piano, and modular synthesis tracked through quarter-inch analog tape.',
      role: 'Musicarium Production',
      chain: 'Modular Synth + Reel Tape + DAW',
      format: '24-Bit 96kHz + Film Stems'
    },
    {
      img: './assets/studio-console.jpg',
      tag: 'ALBUM PRODUCTION · 2025',
      title: 'AFTERHOURS SESSIONS LP',
      summary: 'Full artist LP overseen from early songwriting demos and live tracking through analog console mixing and stereo/vinyl mastering.',
      role: 'Musicarium Production',
      chain: 'Analog Console + Tube Mastering',
      format: 'WAV Masters + Vinyl Lacquer'
    },
    {
      img: './assets/hero-stage.jpg',
      tag: 'COMMERCIAL FILM · 2025',
      title: 'SUNDOWN CAMPAIGN FILM',
      summary: 'Complete audiovisual commercial package pairing custom Foley percussion, voice direction, camera movement, and broadcast-compliant sound finishing.',
      role: 'Musicarium Production',
      chain: 'Stage Cinema Rig + Spatial Mix',
      format: 'Broadcast + Digital Masters'
    }
  ];

  const modal = document.getElementById('dossier-modal');
  const modalClose = document.getElementById('dossier-close');

  function closeModal() {
    modal?.classList.remove('is-open');
  }

  document.querySelectorAll('.open-dossier-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const data = dossiers[Number(btn.dataset.dossier)];
      if (!data || !modal) return;
      document.getElementById('dossier-img').src = data.img;
      document.getElementById('dossier-tag').textContent = data.tag;
      document.getElementById('dossier-title').textContent = data.title;
      document.getElementById('dossier-summary').textContent = data.summary;
      document.getElementById('dossier-role').textContent = data.role;
      document.getElementById('dossier-chain').textContent = data.chain;
      document.getElementById('dossier-format').textContent = data.format;
      modal.classList.add('is-open');
    });
  });

  modalClose?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // Inquiry Chips & Brief Validation
  const chips = document.querySelectorAll('.chip');
  const briefForm = document.getElementById('brief-form');
  const formFeedback = document.getElementById('form-feedback');

  chips.forEach((chip) => {
    chip.addEventListener('click', () => chip.classList.toggle('active'));
  });

  briefForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('client-name')?.value.trim();
    const email = document.getElementById('client-email')?.value.trim();
    const timeline = document.getElementById('project-timeline')?.value.trim();
    const notes = document.getElementById('project-notes')?.value.trim();
    const budget = document.getElementById('project-budget')?.value;
    const selected = Array.from(document.querySelectorAll('.chip.active')).map((c) => c.dataset.value);

    if (!name || !email || !timeline || !notes) {
      formFeedback.textContent = 'Please complete your name, email, target timeline, and project brief before sending.';
      formFeedback.classList.add('is-visible');
      return;
    }

    const scopeText = selected.length ? selected.join(', ') : 'General Production';
    const mailSubject = encodeURIComponent(`[Musicarium Inquiry] ${name} — ${scopeText}`);
    const mailBody = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nScope: ${scopeText}\nBudget: ${budget}\nTimeline: ${timeline}\n\nBrief:\n${notes}`
    );

    formFeedback.innerHTML =
      `<strong>Inquiry ready for ${name}.</strong> Scope: ${scopeText} (${budget}, ${timeline}). ` +
      `<a href="mailto:contact@musicariumproduction.com?subject=${mailSubject}&body=${mailBody}" ` +
      `style="color: var(--solar-amber); text-decoration: underline;">Open directly in your mail client</a> ` +
      `or send directly to contact@musicariumproduction.com.`;
    formFeedback.classList.add('is-visible');
  });
})();

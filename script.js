(() => {
  'use strict';

  /* ========================================================================
     Текст приглашения — меняется здесь, вёрстка подстроится сама.
     question — строки на открытке (style: 'lead' — строка поменьше, 'big' — крупная),
     note — подпись под разделителем (по умолчанию пусто; можно добавить строки),
     acceptedNote — подпись, которая появляется после согласия,
     acceptLabel — текст двух кнопок «согласна!»,
     acceptDoneLabel — текст одной кнопки «до встречи!» после согласия.
     ======================================================================== */
  const INVITE = {
    title: 'Новый год вместе ✨',
    question: [
      { text: 'Давай встретим', style: 'lead' },
      { text: 'Новый год', style: 'big' },
      { text: 'вместе?', style: 'big' },
    ],
    note: [],
    acceptedNote: ['Ура! Новый год', 'встречаем вместе!'],
    acceptLabel: 'согласна!',
    acceptDoneLabel: 'до встречи!',
    status: {
      closed: 'Приглашение закрыто. Нажми, чтобы открыть.',
      opening: 'Приглашение открывается…',
      open: 'Давай встретим Новый год вместе?',
      closing: 'Закрываю приглашение…',
      accepted: 'Ура! Новый год встречаем вместе!',
    },
  };

  // Фоновая музыка: ролик YouTube, который запускается при открытии конверта.
  // Без интернета или при недоступности YouTube сайт просто работает без музыки.
  const MUSIC = {
    youtubeId: 'IkxP567p8oc',
    volume: 35,
  };

  // Ссылка для кнопки «до встречи!». Хранится в закодированном виде (XOR + base64),
  // чтобы адрес не был виден в HTML и не всплывал в подсказке браузера заранее.
  // Внутри — watch-ссылка с autoplay=1, чтобы YouTube запускал ролик сразу.
  const MEET_LINK = {
    blob: 'BRERBF4JHgFGRRpLHBtYR0RMVBwOCghbWlJFTVkNG1g0MERSAksAAA4fBlJMRkVBQV4MHFhF',
    key: 'meet-31.12',
  };

  function decodeMeetLink() {
    const raw = window.atob(MEET_LINK.blob);
    let url = '';
    for (let i = 0; i < raw.length; i += 1) {
      url += String.fromCharCode(raw.charCodeAt(i) ^ MEET_LINK.key.charCodeAt(i % MEET_LINK.key.length));
    }
    return url;
  }

  // В статичном HTML title пустой, чтобы мессенджеры не показывали превью ссылки.
  document.title = INVITE.title;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (min, max) => min + Math.random() * (max - min);
  const plainText = (lines) => lines.map((line) => (typeof line === 'string' ? line : line.text)).join(' ');

  const STAR_PATH = 'M12 1.4 L14.6 8.4 L22.1 8.7 L16.3 13.4 L18.2 20.6 L12 16.5 L5.8 20.6 L7.7 13.4 L1.9 8.7 L9.4 8.4 Z';
  const SNOW_PATH = 'M12 2.2V21.8M3.51 7.1L20.49 16.9M20.49 7.1L3.51 16.9M12 6.51L10.01 5.36M12 6.51L13.99 5.36M12 4.16L10.53 3.31M12 4.16L13.47 3.31M16.75 9.26V6.96M16.75 9.26L18.74 10.41M18.79 8.08V6.38M18.79 8.08L20.26 8.93M16.75 14.74L18.74 13.59M16.75 14.74V17.04M18.79 15.92L20.26 15.07M18.79 15.92V17.62M12 17.49L13.99 18.64M12 17.49L10.01 18.64M12 19.84L13.47 20.69M12 19.84L10.53 20.69M7.25 14.74V17.04M7.25 14.74L5.26 13.59M5.21 15.92V17.62M5.21 15.92L3.74 15.07M7.25 9.26L5.26 10.41M7.25 9.26V6.96M5.21 8.08L3.74 8.93M5.21 8.08V6.38';

  /* ========================================================================
     Снегопад на canvas: мелкие чёткие снежинки + мягкие «боке» на переднем плане
     ======================================================================== */
  const snow = (() => {
    const canvas = document.getElementById('snow');
    if (!canvas) return { refresh() {} };

    const ctx = canvas.getContext('2d');
    if (!ctx) return { refresh() {} };

    let width = 0;
    let height = 0;
    let flakes = [];
    let raf = 0;
    let last = 0;
    let running = false;
    let resizeTimer = 0;
    let sprites = null;

    function createSprites() {
      const crisp = document.createElement('canvas');
      crisp.width = crisp.height = 64;
      let g = crisp.getContext('2d');
      let grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.26, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.42, 'rgba(236, 246, 255, 0.72)');
      grad.addColorStop(0.68, 'rgba(224, 240, 255, 0.18)');
      grad.addColorStop(1, 'rgba(224, 240, 255, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);

      const soft = document.createElement('canvas');
      soft.width = soft.height = 64;
      g = soft.getContext('2d');
      grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(232, 244, 255, 0.72)');
      grad.addColorStop(0.35, 'rgba(224, 240, 255, 0.36)');
      grad.addColorStop(0.68, 'rgba(216, 236, 255, 0.09)');
      grad.addColorStop(1, 'rgba(216, 236, 255, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);

      return { crisp, soft };
    }

    function makeFlake(spreadOnScreen) {
      const phase = rand(0, Math.PI * 2);

      // Мягкие крупные снежинки-боке — их немного, они создают глубину.
      if (Math.random() < 0.12) {
        const depth = rand(0.8, 1.25);
        const r = rand(5.5, 10.5) * (0.72 + depth * 0.32);
        return {
          x: rand(-20, width + 20),
          y: spreadOnScreen ? rand(-10, height) : rand(-50, -15),
          r,
          depth,
          speed: rand(30, 56) * (0.7 + depth * 0.3),
          phase,
          alpha: rand(0.11, 0.24),
          twinkle: rand(0.45, 1),
          sprite: 'soft',
        };
      }

      const depth = rand(0.38, 1.22);
      const r = rand(0.95, 2.55) * (0.6 + depth * 0.57);
      return {
        x: rand(-20, width + 20),
        y: spreadOnScreen ? rand(-10, height) : rand(-40, -8),
        r,
        depth,
        speed: rand(28, 62) * (0.55 + depth * 0.55),
        phase,
        alpha: rand(0.48, 0.95),
        twinkle: rand(0.6, 1.6),
        sprite: 'crisp',
      };
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      let count = Math.round((width * height) / 6300);
      count = Math.max(58, Math.min(190, count));
      if (width < 600) count = Math.min(count, 104);

      flakes = [];
      for (let i = 0; i < count; i += 1) {
        flakes.push(makeFlake(true));
      }

      draw(0);
    }

    function update(dt) {
      for (const flake of flakes) {
        // Снег падает строго вертикально: меняется только y.
        flake.y += flake.speed * dt;

        if (flake.y - flake.r > height + 12) {
          flake.y = -flake.r * 2 - rand(0, 50);
          flake.x = rand(-20, width + 20);
        }
      }
    }

    function draw(time) {
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        const twinkle = 0.82 + 0.18 * Math.sin(time * flake.twinkle + flake.phase);
        const alpha = Math.max(0, Math.min(1, flake.alpha * twinkle));
        const size = flake.r * 2;
        const sprite = flake.sprite === 'soft' ? sprites.soft : sprites.crisp;

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, flake.x - flake.r, flake.y - flake.r, size, size);
      }

      ctx.globalAlpha = 1;
    }

    function frame(now) {
      if (!running) return;

      if (!last) last = now;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const time = now / 1000;
      update(dt);
      draw(time);
      raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    function start() {
      stop();

      if (motionQuery.matches) {
        // При включённом «уменьшить движение» рисуем неподвижный снег.
        draw(0);
        return;
      }
      if (document.hidden) return;

      running = true;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function refresh() {
      stop();
      resize();
      start();
    }

    function scheduleResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(refresh, 140);
    }

    sprites = createSprites();
    resize();
    start();

    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('orientationchange', scheduleResize, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', start);
    }

    return { refresh };
  })();

  /* ========================================================================
     Фейерверк на фоне: ракеты взлетают и рассыпаются цветными искрами.
     Рисуется на отдельном canvas под сценой, поэтому не мешает открытке.
     ======================================================================== */
  const fireworks = (() => {
    const canvas = document.getElementById('fireworks');
    if (!canvas) return { launch() {}, clear() {} };

    const ctx = canvas.getContext('2d');
    if (!ctx) return { launch() {}, clear() {} };

    const COLORS = ['#ffd36e', '#ffb057', '#ff6f7f', '#8fe6c4', '#8fc6ff', '#fff3d6', '#ffe7a8', '#ff9aa6'];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rockets = [];
    let particles = [];
    let raf = 0;
    let last = 0;
    let running = false;
    let resizeTimer = 0;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    function makeRocket(delay, options) {
      const opts = options || {};
      let x0;
      if (opts.center) x0 = width * rand(0.38, 0.62);
      else if (Math.random() < 0.5) x0 = width * rand(0.07, 0.33);
      else x0 = width * rand(0.67, 0.93);

      const targetX = clamp(x0 + rand(-width * 0.09, width * 0.09), width * 0.07, width * 0.93);
      const targetY = height * (opts.high ? rand(0.08, 0.26) : rand(0.14, 0.42));

      return {
        x0,
        y0: height + 8,
        targetX,
        targetY,
        t: -delay,
        duration: rand(0.85, 1.25),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        trail: [],
        x: null,
        y: null,
      };
    }

    function explode(x, y, color) {
      const compact = Math.min(width, height) < 520;
      const count = Math.round(rand(52, 76) * (compact ? 0.72 : 1));
      const twoTone = Math.random() < 0.45;
      const alt = COLORS[Math.floor(Math.random() * COLORS.length)];
      const speed = rand(105, 225) * (compact ? 0.82 : 1);

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.12, 0.12);
        const speedK = 0.35 + Math.pow(Math.random(), 0.6) * 0.75;
        const life = rand(1.0, 1.9);

        particles.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed * speedK,
          vy: Math.sin(angle) * speed * speedK,
          life,
          maxLife: life,
          color: twoTone && i % 2 ? alt : color,
          size: rand(1.3, 2.4),
          glitter: Math.random() < 0.25,
          seed: rand(0, 6),
          flash: false,
        });
      }

      // яркая вспышка в центре разрыва
      particles.push({
        x, y, px: x, py: y, vx: 0, vy: 0,
        life: 0.2, maxLife: 0.2,
        color: '#fff1d0', size: 8,
        glitter: false, seed: 0, flash: true,
      });
    }

    function render() {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (const r of rockets) {
        if (r.t < 0 || r.x === null) continue;

        const points = r.trail.length / 2;
        for (let i = 1; i < points; i += 1) {
          const a = i / points;
          ctx.globalAlpha = a * 0.65;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 0.7 + a * 1.7;
          ctx.beginPath();
          ctx.moveTo(r.trail[(i - 1) * 2], r.trail[(i - 1) * 2 + 1]);
          ctx.lineTo(r.trail[i * 2], r.trail[i * 2 + 1]);
          ctx.stroke();
        }

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#fff6dc';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const p of particles) {
        const k = Math.max(0, p.life / p.maxLife);

        if (p.flash) {
          ctx.globalAlpha = Math.min(0.9, k * 1.4);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        // небольшой шлейф по направлению движения — искра выглядит как штрих
        const twinkle = p.glitter ? 0.55 + 0.45 * Math.sin(p.life * 46 + p.seed) : 1;
        ctx.globalAlpha = Math.min(1, k * 1.25) * twinkle;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * (0.5 + k * 0.6);
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.038, p.y - p.vy * 0.038);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function stop() {
      running = false;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      last = 0;
    }

    function frame(now) {
      if (!running) return;

      if (!last) last = now;
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
      last = now;

      // Ракеты
      const aliveRockets = [];
      for (const r of rockets) {
        r.t += dt;
        if (r.t < 0) {
          aliveRockets.push(r);
          continue;
        }

        const p = Math.min(1, r.t / r.duration);
        const ease = 1 - (1 - p) * (1 - p);
        r.x = r.x0 + (r.targetX - r.x0) * ease;
        r.y = r.y0 + (r.targetY - r.y0) * ease;
        r.trail.push(r.x, r.y);
        if (r.trail.length > 18) r.trail.splice(0, 2);

        if (p >= 1) explode(r.targetX, r.targetY, r.color);
        else aliveRockets.push(r);
      }
      rockets = aliveRockets;

      // Искры
      const aliveParticles = [];
      for (const p of particles) {
        p.life -= dt;
        if (p.life <= 0) continue;

        if (!p.flash) {
          const drag = Math.pow(0.985, dt * 60);
          p.vx *= drag;
          p.vy = p.vy * drag + 66 * dt;
          p.px = p.x;
          p.py = p.y;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }

        aliveParticles.push(p);
      }
      particles = aliveParticles;

      render();

      if (!rockets.length && !particles.length) {
        clear();
        return;
      }

      raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (motionQuery.matches || document.hidden || running) return;
      running = true;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }

    function launch(count) {
      if (motionQuery.matches) return;

      const total = count || 3;
      for (let i = 0; i < total; i += 1) {
        const delay = i * rand(0.16, 0.3) + rand(0, 0.08);
        rockets.push(makeRocket(delay, { high: i === 0, center: total > 4 && i < 2 }));
      }

      if (rockets.length > 30) rockets.splice(0, rockets.length - 30);
      if (particles.length > 1000) particles.splice(0, particles.length - 1000);

      start();
    }

    function clear() {
      stop();
      rockets = [];
      particles = [];
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
    }

    resize();

    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    }, { passive: true });

    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', () => {
        if (motionQuery.matches) clear();
      });
    }

    return { launch, clear };
  })();

  /* ========================================================================
     Звуки открытки: шелест конверта, печать и искры (Web Audio, без файлов)
     ======================================================================== */
  const sfx = (() => {
    let ctx = null;
    let noise = null;

    function getContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (error) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }
      return ctx;
    }

    function getNoise(context) {
      if (noise) return noise;
      const frames = Math.floor(context.sampleRate * 1.6);
      const buffer = context.createBuffer(1, frames, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
      noise = buffer;
      return noise;
    }

    function noiseBurst(context, output, when, options) {
      const source = context.createBufferSource();
      source.buffer = getNoise(context);
      source.loop = true;

      const filter = context.createBiquadFilter();
      filter.type = options.type || 'bandpass';
      filter.Q.value = options.q || 0.8;
      filter.frequency.setValueAtTime(options.from, when);
      if (options.to) filter.frequency.exponentialRampToValueAtTime(options.to, when + options.dur);

      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(options.gain, when + (options.attack || 0.01));
      gain.gain.exponentialRampToValueAtTime(0.0001, when + options.dur);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(output);
      source.start(when);
      source.stop(when + options.dur + 0.05);
    }

    function tone(context, output, when, options) {
      const osc = context.createOscillator();
      osc.type = options.type || 'sine';
      osc.frequency.setValueAtTime(options.from, when);
      if (options.to) osc.frequency.exponentialRampToValueAtTime(options.to, when + options.dur);

      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(options.gain, when + (options.attack || 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, when + options.dur);

      osc.connect(gain);
      gain.connect(output);
      osc.start(when);
      osc.stop(when + options.dur + 0.05);
    }

    function playOpen() {
      const context = getContext();
      if (!context) return;

      const now = context.currentTime + 0.01;
      const master = context.createGain();
      master.gain.value = 0.8;
      master.connect(context.destination);

      // Печать: сухой щелчок и мягкий низкий «тук».
      noiseBurst(context, master, now, { from: 2400, to: 900, dur: 0.085, gain: 0.26, q: 0.7, attack: 0.004 });
      tone(context, master, now, { from: 170, to: 78, dur: 0.16, gain: 0.2, attack: 0.006 });

      // Клапан: шелест бумаги в два слоя.
      noiseBurst(context, master, now + 0.04, { from: 650, to: 2800, dur: 0.5, gain: 0.19, q: 1.1, attack: 0.07 });
      noiseBurst(context, master, now + 0.08, { from: 3200, to: 1300, dur: 0.58, gain: 0.07, q: 0.9, attack: 0.09 });

      // Искры, когда появляется ёлка.
      const notes = [1318.51, 1567.98, 1975.53, 2637.02];
      notes.forEach((freq, index) => {
        const at = now + 0.62 + index * 0.085;
        tone(context, master, at, { type: 'triangle', from: freq, dur: 0.5, gain: 0.055 - index * 0.006, attack: 0.012 });
        tone(context, master, at, { type: 'sine', from: freq * 2, dur: 0.32, gain: 0.016, attack: 0.01 });
      });
    }

    function playAccept() {
      const context = getContext();
      if (!context) return;

      const now = context.currentTime + 0.01;
      const master = context.createGain();
      master.gain.value = 0.65;
      master.connect(context.destination);

      // Мягкий залп и россыпь искр.
      tone(context, master, now, { from: 135, to: 52, dur: 0.42, gain: 0.28, attack: 0.01 });
      noiseBurst(context, master, now, { from: 700, to: 180, dur: 0.5, gain: 0.18, q: 0.6, attack: 0.012 });
      noiseBurst(context, master, now + 0.22, { from: 3600, to: 1600, dur: 0.7, gain: 0.06, q: 0.8, attack: 0.05 });

      const notes = [1046.5, 1318.51, 1567.98, 2093];
      notes.forEach((freq, index) => {
        tone(context, master, now + 0.12 + index * 0.07, { type: 'triangle', from: freq, dur: 0.55, gain: 0.05, attack: 0.012 });
      });
    }

    return { open: playOpen, accept: playAccept };
  })();

  /* ========================================================================
     Фоновая музыка: скрытый плеер YouTube IFrame API.
     Стартует при открытии конверта (клик — жест пользователя), кнопка в углу
     ставит на паузу и возвращает звук. Без сети кнопка просто прячется.
     ======================================================================== */
  const music = (() => {
    const btn = document.getElementById('musicBtn');
    const mount = document.getElementById('ytPlayer');
    if (!btn || !mount || !MUSIC.youtubeId) {
      return { start() {}, stop() {}, preload() {} };
    }

    let player = null;
    let ready = false;
    let failed = false;
    let wanted = false;
    let apiLoading = false;
    let pendingUnmute = false;
    let playback = -1;
    let fadeTimer = 0;
    let failTimer = 0;

    function clearFade() {
      if (fadeTimer) {
        window.clearInterval(fadeTimer);
        fadeTimer = 0;
      }
    }

    function setUi() {
      let state = 'loading';
      if (failed) state = 'error';
      else if (!wanted) state = 'off';
      else if (ready && playback === 1) state = 'on';

      btn.dataset.state = state;
      btn.setAttribute('aria-pressed', String(wanted && !failed));
      btn.setAttribute('aria-label', failed ? 'музыка недоступна' : wanted ? 'выключить музыку' : 'включить музыку');
      if (failed) btn.hidden = true;
    }

    function fail() {
      if (failed) return;
      failed = true;
      wanted = false;
      pendingUnmute = false;
      clearFade();
      window.clearTimeout(failTimer);
      setUi();
    }

    function fadeTo(target, ms) {
      clearFade();
      if (!ready || !player) return;
      const from = Math.max(0, Math.min(100, Number(player.getVolume()) || 0));
      const steps = Math.max(1, Math.round(ms / 60));
      let step = 0;
      fadeTimer = window.setInterval(() => {
        step += 1;
        if (!ready || !player) {
          clearFade();
          return;
        }
        const value = Math.round(from + ((target - from) * step) / steps);
        player.setVolume(value);
        if (step >= steps) {
          player.setVolume(target);
          clearFade();
        }
      }, 60);
    }

    function begin(withGesture) {
      if (!ready || !player || !wanted || failed) return;
      clearFade();
      player.setVolume(0);

      if (playback === 1) {
        pendingUnmute = false;
        player.unMute();
        fadeTo(MUSIC.volume, 1000);
        return;
      }

      if (withGesture) {
        pendingUnmute = false;
        player.unMute();
      } else {
        // Если плеер догрузился уже после клика — стартуем без звука,
        // а звук плавно включаем, когда пойдёт воспроизведение.
        pendingUnmute = true;
        player.mute();
      }

      player.playVideo();
      setUi();
    }

    function onReady() {
      ready = true;
      window.clearTimeout(failTimer);
      if (wanted) begin(false);
      setUi();
    }

    function onStateChange(event) {
      playback = event.data;

      if (playback === 1) {
        if (wanted) {
          if (pendingUnmute) {
            pendingUnmute = false;
            player.unMute();
            player.setVolume(0);
          }
          if (!fadeTimer) fadeTo(MUSIC.volume, 1400);
        } else {
          player.pauseVideo();
        }
      } else if (playback === 0 && wanted) {
        // Страховка на случай, если параметр loop не сработал.
        player.seekTo(0);
        player.playVideo();
      }

      setUi();
    }

    function createPlayer() {
      if (failed) return;

      const playerVars = {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        loop: 1,
        modestbranding: 1,
        playsinline: 1,
        playlist: MUSIC.youtubeId,
        rel: 0,
      };
      const origin = window.location.origin;
      if (origin && origin !== 'null') playerVars.origin = origin;

      try {
        player = new window.YT.Player(mount, {
          width: 1,
          height: 1,
          videoId: MUSIC.youtubeId,
          playerVars,
          events: {
            onReady,
            onStateChange,
            onError: fail,
          },
        });
      } catch (error) {
        fail();
      }
    }

    function ensureApi() {
      if (apiLoading || failed || ready || player) return;

      if (window.YT && typeof window.YT.Player === 'function') {
        createPlayer();
        return;
      }

      apiLoading = true;
      window.onYouTubeIframeAPIReady = () => {
        apiLoading = false;
        createPlayer();
      };

      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = fail;
      document.head.appendChild(script);

      failTimer = window.setTimeout(() => {
        if (!ready) fail();
      }, 15000);
    }

    function start() {
      if (failed) return;
      btn.hidden = false;
      wanted = true;
      setUi();

      if (ready) {
        begin(true);
      } else {
        ensureApi();
      }
    }

    function preload() {
      if (failed || ready || player) return;
      ensureApi();
    }

    function stop() {
      wanted = false;
      pendingUnmute = false;
      clearFade();
      if (ready && player) player.pauseVideo();
      setUi();
    }

    function toggle() {
      if (failed) return;
      if (wanted) {
        stop();
      } else {
        wanted = true;
        setUi();
        if (ready) begin(true);
        else ensureApi();
      }
    }

    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      toggle();
    });

    return { start, stop, preload };
  })();

  /* ========================================================================
     Логика приглашения: closed → opening → open → closing → closed
     ======================================================================== */
  const stage = document.getElementById('stage');
  const envelope = document.getElementById('envelope');
  const acceptBtn = document.getElementById('acceptBtn');
  const acceptBtn2 = document.getElementById('acceptBtn2');
  const meetBtn = document.getElementById('meetBtn');
  const meetLabel = document.getElementById('meetLabel');
  const acceptLabels = [document.getElementById('acceptLabel'), document.getElementById('acceptLabel2')];
  const treeCard = document.getElementById('treeCard');
  const fxLayer = document.getElementById('fxLayer');
  const statusEl = document.getElementById('status');
  const mainVerse = document.getElementById('mainVerse');
  const noteVerse = document.getElementById('noteVerse');
  const cardText = document.getElementById('cardText');

  if (!stage || !envelope || !acceptBtn || !acceptBtn2 || !meetBtn || !meetLabel || !treeCard || !fxLayer || !mainVerse || !noteVerse || !cardText || acceptLabels.some((label) => !label)) {
    return;
  }

  const acceptBtns = [acceptBtn, acceptBtn2];

  const OPEN_DURATION = 2350;
  const CLOSE_DURATION = 470;

  let state = 'closed';
  let accepted = false;
  let openTimer = 0;
  let closeTimer = 0;
  let burstTimer = 0;
  let fireworkTimer = 0;

  /* ---------- Текст открытки ---------- */
  function renderVerse(container, lines, animate) {
    const fragment = document.createDocumentFragment();
    let index = 0;

    for (const line of lines) {
      const text = typeof line === 'string' ? line : line.text;
      const style = typeof line === 'string' ? '' : line.style;

      const lineEl = document.createElement('span');
      lineEl.className = 'line' + (style ? ` line--${style}` : '');

      const words = text.split(/\s+/).filter(Boolean);
      words.forEach((word, wordIndex) => {
        const wordEl = document.createElement('span');
        wordEl.className = 'word';
        wordEl.style.setProperty('--i', String(index));
        wordEl.textContent = word;
        lineEl.appendChild(wordEl);
        if (wordIndex < words.length - 1) lineEl.appendChild(document.createTextNode(' '));
        index += 1;
      });

      fragment.appendChild(lineEl);
    }

    container.replaceChildren(fragment);

    // Плавное появление слов, когда подпись меняется на уже открытой открытке.
    if (animate) {
      const words = container.querySelectorAll('.word');
      words.forEach((word) => {
        word.style.opacity = '0';
        word.style.filter = 'blur(.16em)';
        word.style.transform = 'translateY(.52em) rotate(1.6deg)';
      });
      void container.offsetWidth;
      window.requestAnimationFrame(() => {
        words.forEach((word) => {
          word.style.opacity = '';
          word.style.filter = '';
          word.style.transform = '';
        });
      });
    }
  }

  const cardLabel = (...parts) => parts.map(plainText).filter(Boolean).join(' ');

  function resetInvitation() {
    accepted = false;
    stage.dataset.accepted = 'false';
    noteVerse.style.removeProperty('--base');
    renderVerse(mainVerse, INVITE.question, false);
    renderVerse(noteVerse, INVITE.note, false);
    cardText.setAttribute('aria-label', cardLabel(INVITE.question, INVITE.note));
    acceptLabels.forEach((label) => {
      label.textContent = INVITE.acceptLabel;
    });
    meetLabel.textContent = INVITE.acceptDoneLabel;
    setAcceptEnabled(false);
    setMeetEnabled(false);
  }

  function setAcceptEnabled(enabled) {
    acceptBtns.forEach((btn) => {
      btn.disabled = !enabled;
      btn.tabIndex = enabled ? 0 : -1;
      if (enabled) btn.removeAttribute('aria-hidden');
      else btn.setAttribute('aria-hidden', 'true');
    });
  }

  function setMeetEnabled(enabled) {
    meetBtn.disabled = !enabled;
    meetBtn.tabIndex = enabled ? 0 : -1;
    if (enabled) meetBtn.removeAttribute('aria-hidden');
    else meetBtn.setAttribute('aria-hidden', 'true');
  }

  resetInvitation();

  function clearTimers() {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    window.clearTimeout(fireworkTimer);
  }

  /* ---------- Салют из звёзд, снежинок и золотых искр вокруг открытки ---------- */
  function launchBurst(big) {
    if (motionQuery.matches) return;

    window.clearTimeout(burstTimer);
    fxLayer.replaceChildren();

    const colors = ['#ffd36e', '#ffe7a8', '#fff3d6', '#ff8b98', '#8fe6c4', '#9bd3ff'];
    const count = big ? 46 : 32;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < count; i += 1) {
      const kind = i % 5 === 0 ? 'snow' : (i % 5 === 1 ? 'dot' : 'star');
      const isStar = kind === 'star';
      const isSnow = kind === 'snow';

      const spark = document.createElement('span');
      spark.className = `spark spark--${kind}`;

      if (isStar) {
        spark.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
      } else if (isSnow) {
        spark.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SNOW_PATH}"/></svg>`;
      }

      const angle = (Math.PI * 2 * i) / count + rand(-0.24, 0.24);
      const distance = rand(96, 212) + (isStar ? rand(0, 56) : 0);
      const tx = Math.cos(angle) * distance * 1.06;
      const ty = Math.sin(angle) * distance * 0.78 - 22;

      let size;
      if (isStar) size = rand(12, 23);
      else if (isSnow) size = rand(13, 23);
      else size = rand(3.5, 6.5);

      spark.style.setProperty('--tx', `${tx.toFixed(1)}px`);
      spark.style.setProperty('--ty', `${ty.toFixed(1)}px`);
      spark.style.setProperty('--rot', `${rand(-160, 160).toFixed(0)}deg`);
      spark.style.setProperty('--size', `${size.toFixed(1)}px`);
      spark.style.setProperty('--scale', rand(0.75, 1.25).toFixed(2));
      spark.style.setProperty('--delay', `${rand(0, 0.12).toFixed(2)}s`);
      spark.style.setProperty('--dur', `${rand(0.95, 1.45).toFixed(2)}s`);
      spark.style.setProperty('--color', colors[Math.floor(Math.random() * colors.length)]);

      fragment.appendChild(spark);
    }

    // расходящиеся кольца-фейерверк
    const ringColors = ['#ffd36e', '#ff8b98', '#8fe6c4'];
    const ringCount = big ? 3 : 2;
    for (let i = 0; i < ringCount; i += 1) {
      const ring = document.createElement('span');
      ring.className = 'spark-ring';
      ring.style.setProperty('--color', ringColors[i % ringColors.length]);
      ring.style.setProperty('--scale', `${(2.2 + i * 0.65).toFixed(2)}`);
      ring.style.setProperty('--delay', `${(0.04 + i * 0.1).toFixed(2)}s`);
      fragment.appendChild(ring);
    }

    fxLayer.appendChild(fragment);
    burstTimer = window.setTimeout(() => fxLayer.replaceChildren(), big ? 2100 : 1750);
  }

  /* ---------- Состояния и кнопки ---------- */
  function setClosedControls() {
    envelope.disabled = false;
    envelope.tabIndex = 0;
    envelope.removeAttribute('aria-hidden');

    setAcceptEnabled(false);
    acceptBtns.forEach((btn) => btn.blur());
    setMeetEnabled(false);
    meetBtn.blur();
    treeCard.blur();

    treeCard.setAttribute('aria-hidden', 'true');
  }

  function openCard() {
    if (state !== 'closed') return;

    clearTimers();
    resetInvitation();

    // Звук и музыка запускаются прямо в обработчике клика — этого требуют браузеры.
    sfx.open();
    music.start();
    state = 'opening';
    stage.dataset.state = 'opening';
    document.body.classList.add('is-open');

    envelope.disabled = true;
    envelope.tabIndex = -1;
    envelope.setAttribute('aria-hidden', 'true');

    setAcceptEnabled(false);
    setMeetEnabled(false);

    treeCard.setAttribute('aria-hidden', 'false');
    statusEl.textContent = INVITE.status.opening;

    launchBurst(false);
    fireworkTimer = window.setTimeout(() => fireworks.launch(3), 420);

    const duration = motionQuery.matches ? 60 : OPEN_DURATION;

    openTimer = window.setTimeout(() => {
      if (state !== 'opening') return;

      state = 'open';
      stage.dataset.state = 'open';

      setAcceptEnabled(true);

      statusEl.textContent = INVITE.status.open;
      acceptBtn.focus({ preventScroll: true });
    }, duration);
  }

  function closeCard() {
    if (state !== 'open' && state !== 'opening') return;

    clearTimers();
    window.clearTimeout(burstTimer);
    fxLayer.replaceChildren();
    fireworks.clear();

    state = 'closing';
    stage.dataset.state = 'closing';
    document.body.classList.remove('is-open');
    music.stop();

    setAcceptEnabled(false);
    setMeetEnabled(false);
    acceptBtns.forEach((btn) => btn.blur());
    meetBtn.blur();
    treeCard.blur();

    treeCard.setAttribute('aria-hidden', 'true');
    statusEl.textContent = INVITE.status.closing;
    resetInvitation();

    const duration = motionQuery.matches ? 30 : CLOSE_DURATION;

    closeTimer = window.setTimeout(() => {
      if (state !== 'closing') return;

      state = 'closed';
      stage.dataset.state = 'closed';
      setClosedControls();
      statusEl.textContent = INVITE.status.closed;
      envelope.focus({ preventScroll: true });
    }, duration);
  }

  function acceptInvite() {
    if (state !== 'open' || accepted) return;

    accepted = true;
    stage.dataset.accepted = 'true';
    setAcceptEnabled(false);
    acceptBtns.forEach((btn) => btn.blur());
    setMeetEnabled(true);
    sfx.accept();

    noteVerse.style.setProperty('--base', '.08s');
    renderVerse(noteVerse, INVITE.acceptedNote, true);
    cardText.setAttribute('aria-label', cardLabel(INVITE.question, INVITE.acceptedNote));
    statusEl.textContent = INVITE.status.accepted;

    launchBurst(true);
    fireworks.launch(8);
    meetBtn.focus({ preventScroll: true });
  }

  function openMeetLink() {
    if (state !== 'open' || !accepted) return;

    // Адрес собирается только в момент клика и открывается в новой вкладке:
    // в разметке и подсказке браузера ссылка заранее не светится.
    const link = document.createElement('a');
    link.href = decodeMeetLink();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // Первичное состояние (на случай, если страница восстановилась из кэша).
  stage.dataset.state = 'closed';
  document.body.classList.remove('is-open');
  setClosedControls();

  envelope.addEventListener('click', openCard);
  acceptBtns.forEach((btn) => btn.addEventListener('click', acceptInvite));
  meetBtn.addEventListener('click', openMeetLink);

  // Заранее готовим плеер YouTube, чтобы музыка стартовала сразу по клику.
  const warmMusic = () => window.setTimeout(() => music.preload(), 500);
  if (document.readyState === 'complete') warmMusic();
  else window.addEventListener('load', warmMusic, { once: true });

  // Клик по любому свободному месту сцены в закрытом состоянии тоже открывает конверт.
  stage.addEventListener('click', (event) => {
    if (state !== 'closed') return;
    if (event.target instanceof Element && event.target.closest('button')) return;
    openCard();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (state === 'open' || state === 'opening')) {
      closeCard();
    }
  });

  // При возврате со страницы из bfcache возвращаем исходное состояние.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    clearTimers();
    window.clearTimeout(burstTimer);
    fireworks.clear();
    music.stop();
    state = 'closed';
    stage.dataset.state = 'closed';
    document.body.classList.remove('is-open');
    fxLayer.replaceChildren();
    resetInvitation();
    setClosedControls();
    snow.refresh();
  });
})();

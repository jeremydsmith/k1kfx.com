/* Technician Cup — the shot replay: a front view of the goal shown after each match question.
   Attack/penalty: your player shoots at their keeper. Defend: they shoot at your keeper.
   Right answer on attack = goal; right answer on defence = save. About 1.5 s; tap to skip. */
'use strict';
(function () {
  const R = () => Math.random();
  const GOAL = { l: 62, r: 238, top: 40, line: 128 };
  const SKIN = '#e9dcc6';

  // stick figure standing on (0,0), facing the camera unless back=true
  function figure(shirt, trim, back) {
    return `<g class="arms-down"><line x1="-6" y1="-34" x2="-11" y2="-21" /><line x1="6" y1="-34" x2="11" y2="-21" /></g>
      <g class="arms-up" opacity="0"><line x1="-6" y1="-34" x2="-14" y2="-48" /><line x1="6" y1="-34" x2="14" y2="-48" /></g>
      <line x1="-3" y1="-20" x2="-7" y2="0" /><line x1="3" y1="-20" x2="7" y2="0" />
      <rect x="-7" y="-37" width="14" height="18" rx="3" fill="${shirt}" stroke="${trim}" stroke-width="1.5" />
      <circle cx="0" cy="-43" r="6" fill="${back ? '#3a2a1e' : SKIN}" stroke="none" />`;
  }
  const limbs = `stroke="${SKIN}" stroke-width="3" stroke-linecap="round" fill="none"`;

  function net() {
    let h = '';
    for (let x = GOAL.l + 10; x < GOAL.r; x += 11) h += `<line x1="${x}" y1="${GOAL.top}" x2="${x}" y2="${GOAL.line}" />`;
    for (let y = GOAL.top + 9; y < GOAL.line; y += 9) h += `<line x1="${GOAL.l}" y1="${y}" x2="${GOAL.r}" y2="${y}" />`;
    return h;
  }

  // Work out what happens. role: att | def | pen; ok: answered right.
  function plan(role, ok) {
    const weShoot = role !== 'def', scored = weShoot ? ok : !ok;
    const side = R() < 0.5 ? -1 : 1, high = R() < 0.5;
    const corner = [150 + side * (64 + R() * 8), high ? 52 + R() * 8 : 110 + R() * 8];
    let kind;
    if (scored) kind = 'goal';
    else { const x = R(); kind = weShoot ? (x < 0.55 ? 'save' : x < 0.8 ? 'wide' : 'over') : (x < 0.75 ? 'save' : 'wide'); }
    return { weShoot, scored, side, high, corner, kind, fooled: R() < 0.65, caught: R() < 0.5 };
  }

  function html(role, ok, ctx) {
    const p = plan(role, ok);
    const shooter = p.weShoot ? ctx.us : ctx.them, keeper = p.weShoot ? ctx.them : ctx.us;
    const kShirt = p.weShoot ? keeper.kit : '#ff7a2f', kTrim = p.weShoot ? keeper.trim : '#ffffff';
    const label = { goal: p.weShoot ? 'GOAL!' : 'THEY SCORE', save: 'SAVED!', wide: 'WIDE!', over: 'OVER THE BAR!' }[p.kind];
    const colour = p.kind === 'goal' ? (p.weShoot ? '#f2b632' : '#ef4d4d') : p.weShoot ? '#ef4d4d' : '#3ccf7a';
    const el = document.createElement('div');
    el.className = 'shot';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
    el.title = 'Tap to skip';
    el.innerHTML = `<svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid meet">
      <defs><linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5a34"/><stop offset="1" stop-color="#2c7a45"/></linearGradient>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1620"/><stop offset="1" stop-color="#132a22"/></linearGradient></defs>
      <rect width="300" height="${GOAL.line}" fill="url(#sky)"/>
      <rect y="${GOAL.line}" width="300" height="${180 - GOAL.line}" fill="url(#grass)"/>
      <polygon points="40,${GOAL.line} 260,${GOAL.line} 276,146 24,146" fill="none" stroke="#ffffff55" stroke-width="1"/>
      <g class="net" stroke="#ffffff38" stroke-width="0.8">${net()}</g>
      <path d="M${GOAL.l} ${GOAL.line} V${GOAL.top} H${GOAL.r} V${GOAL.line}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <g class="keeper" style="transform-box:fill-box;transform-origin:50% 60%"><g transform="translate(150 ${GOAL.line}) scale(1.05)" ${limbs}>${figure(kShirt, kTrim, false)}</g></g>
      <g class="kicker"><g transform="translate(104 184) scale(1.12)" ${limbs}>${figure(shooter.kit, shooter.trim, true)}</g></g>
      <g class="ball" transform="translate(124 170)"><circle r="6.5" fill="#fff" stroke="#222" stroke-width="1"/><path d="M0 -2.6 L2.5 -0.8 L1.6 2.2 L-1.6 2.2 L-2.5 -0.8Z" fill="#222"/></g>
      <g class="confetti"></g>
      <text class="lbl" x="150" y="28" text-anchor="middle" fill="${colour}" opacity="0">${label}</text>
      ${ctx.hat && p.kind === 'goal' && p.weShoot ? '<text class="hat" x="150" y="100" text-anchor="middle" fill="#f2b632" opacity="0">HAT-TRICK!</text>' : ''}
    </svg>`;
    el._plan = p; el._ctx = ctx;
    return el;
  }

  function play(el) {
    const p = el._plan, q = s => el.querySelector(s), anims = [];
    const A = (node, frames, opts) => { if (node) anims.push(node.animate(frames, { fill: 'forwards', easing: 'ease-out', ...opts })); };
    const T = (x, y, s = 1, r = 0) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
    const start = [124, 170], RUN = 260, FLY = 520, HIT = RUN + FLY;

    // run-up
    A(q('.kicker'), [{ transform: T(-10, 8) }, { transform: T(0, 0) }], { duration: RUN });

    // where the ball ends up
    let end = p.corner, after = null;
    if (p.kind === 'wide') end = [150 + p.side * (100 + R() * 14), p.high ? 60 : 104];
    if (p.kind === 'over') end = [150 + p.side * R() * 50, GOAL.top - 14];
    if (p.kind === 'save') {
      end = [p.corner[0] - p.side * 8, p.corner[1]];
      after = p.caught ? [end[0], end[1] + 4, 0.55] : [150 + p.side * 125, 140, 0.7]; // held, or pushed round the post
    }
    if (p.kind === 'goal') after = [end[0] - p.side * 6, end[1] + 6, 0.5];  // drops into the net
    if (p.kind === 'wide' || p.kind === 'over') after = [end[0] + p.side * 30, end[1] - 10, 0.35];
    A(q('.ball'), [{ transform: T(start[0], start[1], 1) }, { transform: T(start[0], start[1], 1), offset: RUN / HIT }, { transform: T(end[0], end[1], 0.55) }],
      { duration: HIT, easing: 'cubic-bezier(.3,.6,.4,1)' });
    if (after) A(q('.ball'), [{ transform: T(end[0], end[1], 0.55) }, { transform: T(after[0], after[1], after[2]) }],
      { duration: 380, delay: HIT, easing: 'ease-in', composite: 'replace' });

    // the keeper: dives the right way to save, usually the wrong way (or just short) on a goal
    let dir = p.side, reach = 1;
    if (p.kind === 'goal') { if (p.fooled) dir = -p.side; else reach = 0.55; }
    if (p.kind === 'wide' || p.kind === 'over') { dir = R() < 0.5 ? -p.side : p.side; reach = 0.4; }
    const dx = dir * 54 * reach, dy = p.high ? -24 * reach : 4, rot = dir * (p.high ? 62 : 86) * Math.max(reach, 0.6);
    A(q('.keeper'), [{ transform: T(0, 0) }, { transform: T(0, 0), offset: 0.4 }, { transform: T(dx, dy, 1, rot) }], { duration: HIT + 40 });

    // after the shot: net ripple, celebrations, words
    if (p.kind === 'goal') {
      A(q('.net'), [{ transform: T(0, 0) }, { transform: T(p.side * 2, 3) }, { transform: T(-p.side, -1) }, { transform: T(0, 0) }], { duration: 420, delay: HIT });
      const arms = [q('.kicker .arms-up'), q('.kicker .arms-down')];
      A(arms[0], [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: HIT + 150 });
      A(arms[1], [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: HIT + 150 });
    }
    if (p.kind === 'save' && !p.weShoot) { // our keeper gets up and celebrates
      const arms = [q('.keeper .arms-up'), q('.keeper .arms-down')];
      A(arms[0], [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: HIT + 380 });
      A(arms[1], [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay: HIT + 380 });
      A(q('.keeper'), [{ transform: T(dx, dy, 1, rot) }, { transform: T(dx * 0.6, 0) }], { duration: 300, delay: HIT + 380, composite: 'replace' });
    }
    A(q('.lbl'), [{ opacity: 0, transform: 'translateY(6px) scale(.8)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
      { duration: 260, delay: HIT + 60, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    if (q('.hat')) {
      A(q('.hat'), [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 400, delay: HIT + 400, easing: 'cubic-bezier(.2,1.6,.4,1)' });
      const box = q('.confetti'), cols = [el._ctx.us.kit, el._ctx.us.trim, '#f2b632'];
      for (let i = 0; i < 28; i++) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        c.setAttribute('width', '4'); c.setAttribute('height', '7'); c.setAttribute('fill', cols[i % 3]);
        box.appendChild(c);
        const x = 20 + R() * 260;
        A(c, [{ transform: T(x, -10, 1, 0) }, { transform: T(x + (R() - 0.5) * 60, 185, 1, (R() - 0.5) * 720) }],
          { duration: 1100 + R() * 700, delay: HIT + 300 + R() * 300, easing: 'linear' });
      }
    }

    const skip = () => anims.forEach(a => { try { a.finish(); } catch {} });
    el.addEventListener('click', skip);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) skip();
  }

  window.Shot = { html, play };
})();

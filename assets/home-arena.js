'use strict';
(() => {
  const GAMES = [
    { slug: 'texas-holdem', title: 'Texas Hold’em', href: 'arena/texas-holdem/' },
    { slug: 'connect-four', title: 'Connect Four', href: 'arena/connect-four/' },
    { slug: 'dice-race', title: 'Dice Race', href: 'arena/dice-race/' },
    { slug: 'tank-duel', title: 'Tank Duel', href: 'arena/tank-duel/' }
  ];
  const COLORS = ['#cbfa78', '#ff946e', '#a3c5ff'];
  const SUITS = 'cdhs';
  const MAPS = {
    Delta: ['...............', '...##..~..##...', '.......~.......', '..~..#...#..~..', '..~....#....~..', '..~..#...#..~..', '.......~.......', '...##..~..##...', '...............'],
    Quarry: ['.....#...#.....', '.##....~....##.', '....#..~..#....', '....#.....#....', '...~~~...~~~...', '....#.....#....', '....#..~..#....', '.##....~....##.', '.....#...#.....']
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const same = (a, b) => a && b && a.x === b.x && a.y === b.y;

  function modelName(match, seat) {
    const p = (match.players || []).find((x) => String(x.seat) === String(seat));
    return p?.modelName || p?.modelId || ('Seat ' + seat);
  }

  function actionLabel(game, turn) {
    const raw = typeof turn.action === 'string' ? turn.action : JSON.stringify(turn.action ?? '');
    if (game === 'texas-holdem') {
      const recorded = turn.stateSnapshot?.players?.[turn.seat]?.action;
      if (recorded) return recorded;
      return raw ? raw[0].toUpperCase() + raw.slice(1) : 'No action recorded';
    }
    if (game === 'connect-four') {
      const m = String(raw).match(/(\d+)/);
      return m ? `Dropped a disc in column ${Number(m[1]) + 1}` : (raw || 'No action recorded');
    }
    if (game === 'dice-race') {
      if (raw === 'roll') return 'Rolled the die';
      if (raw === 'bank') return 'Banked the turn total';
      return raw || 'No action recorded';
    }
    if (game === 'tank-duel') {
      const bits = String(raw).split(/\s+/).filter(Boolean);
      const dir = bits.find((x) => ['up', 'right', 'down', 'left'].includes(x));
      const parts = [];
      if (dir) parts.push(`faced ${dir}`);
      if (bits.includes('move')) parts.push('moved');
      if (bits.includes('fire')) parts.push('fired');
      return parts.length ? parts.join(', ').replace(/^./, (c) => c.toUpperCase()) : (raw || 'No action recorded');
    }
    return raw || 'No action recorded';
  }

  function resultLabel(game, match, turn) {
    const snap = turn.stateSnapshot || {};
    const result = snap.result;
    if (result) {
      const winners = result.winners || [];
      if (!winners.length) return `Draw: ${result.why || 'no winner'}`;
      return `${winners.map((i) => modelName(match, i)).join(' and ')} won: ${result.why || 'match over'}`;
    }
    if (game === 'texas-holdem') {
      const next = snap.nextToAct;
      const nextText = next == null ? 'No seat left to act' : `${modelName(match, next)} is next to act`;
      return `${snap.street || 'Hand in progress'}. Pot is ${snap.pot ?? '—'} chips. ${nextText}.`;
    }
    if (game === 'connect-four') {
      const next = snap.nextToAct;
      return next == null ? 'The board is waiting for the next recorded turn.' : `${modelName(match, next)} is next to act.`;
    }
    if (game === 'dice-race') {
      const scores = snap.scores || [];
      const die = snap.die ? ` Die shows ${snap.die}.` : '';
      return `Scores ${scores[0] ?? '—'}–${scores[1] ?? '—'}. Unbanked total ${snap.pending ?? 0}.${die}`;
    }
    if (game === 'tank-duel') {
      const tanks = snap.tanks || [];
      const hp = tanks.map((t, i) => `${modelName(match, i)} has ${t.hp} HP`).join('. ');
      return `Tick ${snap.tick ?? '—'}. ${hp}.`;
    }
    return 'The published snapshot has no result text.';
  }

  function cardsHtml(list) {
    return `<div class="mini-cards">${(list || []).map((c) => {
      if (!c) return '<span class="mini-card slot"></span>';
      if (c === '?') return '<span class="mini-card back"></span>';
      const red = 'dh'.includes(c[1]) ? ' red' : '';
      const rank = c[0] === 'T' ? '10' : c[0];
      const suit = '♣♦♥♠'[SUITS.indexOf(c[1])] || '';
      return `<span class="mini-card${red}">${esc(rank)}<b>${suit}</b></span>`;
    }).join('')}</div>`;
  }

  function renderBoard(game, match, turn) {
    const snap = turn?.stateSnapshot || {};
    if (game === 'texas-holdem') {
      const holes = snap.holes || [];
      const shown = snap.shown === true;
      const seats = (match.players || []).map((p, i) => {
        const hole = shown ? (holes[i] || ['?', '?']) : ['?', '?'];
        const action = snap.players?.[i]?.action ? ` · ${snap.players[i].action}` : '';
        return `<div class="mini-seat${snap.nextToAct === p.seat ? ' active' : ''}"><i style="--color:${COLORS[i]}"></i><span>${esc(p.modelName || p.modelId)}<em>${esc(snap.players?.[i]?.stack ?? '—')} chips${esc(action)}</em></span>${cardsHtml(hole)}</div>`;
      }).join('');
      const board = [...(snap.board || []), ...Array(Math.max(0, 5 - (snap.board || []).length)).fill(null)];
      return `<div class="mini-holdem"><div class="mini-seats">${seats}</div>${cardsHtml(board)}<small>${esc(snap.street || 'Published hand')} · Pot ${esc(snap.pot ?? '—')}</small></div>`;
    }
    if (game === 'connect-four') {
      const board = snap.board || Array.from({ length: 6 }, () => Array(7).fill(null));
      const marked = snap.marked || [];
      const cols = Array.from({ length: 7 }, (_, c) => `<div class="mini-col">${c + 1}${Array.from({ length: 6 }, (_, r) => {
        const seat = board[r]?.[c];
        const color = seat == null ? '#2a4158' : COLORS[seat];
        const win = marked.includes(r * 7 + c) ? ' win' : '';
        return `<span class="${win}" style="--color:${color}"></span>`;
      }).join('')}</div>`).join('');
      return `<div class="mini-four">${cols}</div>`;
    }
    if (game === 'dice-race') {
      const scores = snap.scores || [0, 0];
      const seats = (match.players || []).map((p, i) => `<div class="mini-seat${snap.nextToAct === p.seat ? ' active' : ''}"><i style="--color:${COLORS[i]}"></i><span>${esc(p.modelName || p.modelId)}<em>${esc(scores[i] ?? 0)} pts</em></span></div>`).join('');
      const face = '⚀⚁⚂⚃⚄⚅'[(snap.die || 1) - 1];
      return `<div class="mini-dice"><div class="mini-seats">${seats}</div><div class="mini-die">${face}</div><div class="mini-pending">+${esc(snap.pending ?? 0)}</div><small>${snap.die ? 'Last roll ' + esc(snap.die) : 'First to 30'} · unbanked</small></div>`;
    }
    if (game === 'tank-duel') {
      const terrain = snap.terrain || 'Delta';
      const map = MAPS[terrain] || MAPS.Delta;
      const tanks = snap.tanks || [];
      const shots = snap.shots || [];
      const cells = map.map((row, y) => [...row].map((c, x) => {
        const i = tanks.findIndex((t) => same(t, { x, y }));
        const t = tanks[i];
        let inner = '';
        if (t) inner = `<i class="mini-tank${t.hp ? '' : ' down'}" style="--color:${COLORS[i]};transform:rotate(${(t.dir || 0) * 90}deg)"></i>`;
        else if (shots.some((s) => same(s, { x, y }))) inner = '<i class="mini-shot"></i>';
        const kind = c === '#' ? ' rock' : c === '~' ? ' water' : '';
        return `<div class="${kind}">${inner}</div>`;
      }).join('')).join('');
      const hp = tanks.map((t, i) => `${esc(modelName(match, i))} ${esc(t.hp)} HP`).join(' · ');
      return `<div class="mini-tank-wrap"><div class="mini-field">${cells}</div><small>${esc(terrain)} · tick ${esc(snap.tick ?? '—')}</small><small>${hp}</small></div>`;
    }
    return '<p>No board renderer for this game.</p>';
  }

  function featuredTurn(match) {
    const turns = Array.isArray(match?.turns) ? match.turns : [];
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i] && turns[i].stateSnapshot) return { turn: turns[i], index: i, total: turns.length };
    }
    return turns.length ? { turn: turns[turns.length - 1], index: turns.length - 1, total: turns.length } : null;
  }

  function cardInner(game, match, featured) {
    const turn = featured.turn;
    return `<div class="home-replay-head"><span>${esc(game.title)}</span><small>Turn ${esc(featured.index + 1)} of ${esc(featured.total)}</small></div><div class="home-replay-board">${renderBoard(game.slug, match, turn)}</div><dl class="home-replay-facts"><div><dt>Model</dt><dd>${esc(modelName(match, turn.seat))}</dd></div><div><dt>Action</dt><dd>${esc(actionLabel(game.slug, turn))}</dd></div><div><dt>Result</dt><dd>${esc(resultLabel(game.slug, match, turn))}</dd></div></dl>`;
  }

  function renderLeaderboard(data) {
    const box = document.getElementById('home-leaderboard');
    if (!box) return;
    const models = Array.isArray(data?.models) ? data.models : [];
    if (!models.length) {
      box.innerHTML = '<p>No published model results are available yet.</p>';
      return;
    }
    const rows = models.map((m) => {
      const o = m.overall || {};
      const rate = o.matches ? ((o.wins || 0) / o.matches * 100).toFixed(1) + '%' : '—';
      return `<tr><td>${esc(m.name || m.id)}</td><td>${esc(m.provider || '')}</td><td>${esc(o.wins ?? '—')}</td><td>${esc(o.losses ?? '—')}</td><td>${esc(o.draws ?? '—')}</td><td>${esc(o.matches ?? '—')}</td><td>${esc(rate)}</td></tr>`;
    }).join('');
    box.innerHTML = `<table class="lb"><thead><tr><th>Model</th><th>Provider</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Matches</th><th>Win rate</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function paintGame(game, payload) {
    const card = document.querySelector(`.home-replay[data-game="${game.slug}"]`);
    if (!card) return;
    const match = payload?.matches?.[0];
    const featured = featuredTurn(match);
    if (!match || !featured) {
      if (!card.querySelector('.home-replay-board')) {
        card.innerHTML = `<div class="home-replay-head"><span>${esc(game.title)}</span></div><p class="home-replay-empty">No published replay is available for this game yet.</p>`;
      }
      return;
    }
    card.innerHTML = cardInner(game, match, featured);
  }

  const DATA_VERSION = '20261224-max23';

  async function loadJson(path) {
    try {
      const r = await fetch(`${path}?v=${DATA_VERSION}`, { cache: 'no-store' });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  async function loadHomeArena() {
    const lb = await loadJson('arena/data/leaderboard.json');
    if (lb) renderLeaderboard(lb);
    await Promise.all(GAMES.map(async (game) => {
      const payload = await loadJson(`arena/data/replays/${game.slug}.json`);
      if (payload) paintGame(game, payload);
    }));
  }

  loadHomeArena();
})();

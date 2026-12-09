// =========================================================
//  system.js: YOUR mode. XP, levels, ranks, stats, penalties, and the System look.
//  Uses the shared engine from core.js (habits, log, dates, rules).
// =========================================================

// ---------- 4. The System: XP, levels, ranks, stats ----------
const PLAYER_NAME = 'Niccolo';

const XP_BY_TIER = { small: 10, medium: 25, big: 50 };
const BONUS_ALL_DAILIES = 50;   // every day where ALL daily habits are done
const BONUS_WEEKLY_GOAL = 100;  // every week a weekly goal is reached

const STATS = {
  STR: 'Body',
  AGI: 'Mobility',
  VIT: 'Health & self-care',
  INT: 'Mind & languages',
  SEN: 'Discipline & home',
};

// XP is never stored: we recalculate it from the log every time.
// That way un-ticking something automatically takes its XP away again.
function computeProgress() {
  let totalXP = 0;
  const statXP = { STR: 0, AGI: 0, VIT: 0, INT: 0, SEN: 0 };
  const weeklyCounts = {}; // e.g. { "2026-12-07|workout": 2 }  (week start | habit id)
  const dailies = habits.filter(h => h.type === 'daily');

  for (const day in log) {
    for (const id of log[day]) {
      const habit = allHabits.find(h => h.id === id); // allHabits: archived ones still count
      if (!habit) continue; // a habit that was deleted from the list
      const xp = XP_BY_TIER[habit.tier];
      totalXP += xp;
      statXP[habit.stat] += xp;

      if (habit.type === 'weekly') {
        const key = startOfWeek(day) + '|' + id;
        weeklyCounts[key] = (weeklyCounts[key] || 0) + 1;
      }
    }
    // .every(...) is true only if the test passes for ALL dailies
    // (only if you HAVE dailies: .every() on an empty list is always true!)
    if (dailies.length > 0 && dailies.every(h => log[day].includes(h.id))) totalXP += BONUS_ALL_DAILIES;
  }

  for (const key in weeklyCounts) {
    const id = key.split('|')[1];
    const habit = allHabits.find(h => h.id === id);
    if (weeklyCounts[key] >= habit.timesPerWeek) totalXP += BONUS_WEEKLY_GOAL;
  }

  // Every failed penalty quest costs XP
  const failedPenalties = penaltyQuests().filter(p => p.failed).length;
  totalXP -= failedPenalties * PENALTY_XP;

  return { totalXP, statXP, failedPenalties };
}


// ----- Penalty quests -----
// If you complete less than 70% of your dailies, the System gives you
// a penalty quest the next day. Clear it that day, or lose 100 XP.
const PENALTY_THRESHOLD = 0.7;
const PENALTY_XP = 100;
const PENALTY_QUESTS = [
  '50 push-ups',
  '100 squats',
  '2-minute cold shower',
  '20 min tidy-up of your room',
  '1 hour without social media',
  '2 km run',
];

// What fraction of dailies was done on a day (0 = none, 1 = all)
function dailiesDoneOn(day) {
  const dailies = habits.filter(h => h.type === 'daily');
  if (dailies.length === 0) return 1; // no dailies = nothing to fail, no penalty
  return dailies.filter(h => isDoneOn(day, h.id)).length / dailies.length;
}

// Picks a "random" quest that is always the same for the same day,
// so it doesn't change every time you refresh. It turns the date text
// into a number and uses the remainder (%) to choose from the list.
function pickPenaltyQuest(day) {
  let number = 0;
  for (const char of day) number = (number * 31 + char.charCodeAt(0)) % 100000;
  return PENALTY_QUESTS[number % PENALTY_QUESTS.length];
}

// Every penalty quest so far: [{ day, quest, cleared, failed }]
// Clearing it is saved in the log under the special id 'penalty'.
function penaltyQuests() {
  const today = todayKey();
  const list = [];
  for (let day = addDays(startDay, 1); day <= today; day = addDays(day, 1)) {
    const dayBefore = addDays(day, -1);
    if (dailiesDoneOn(dayBefore) < PENALTY_THRESHOLD) {
      const cleared = isDoneOn(day, 'penalty');
      list.push({ day, quest: pickPenaltyQuest(day), cleared, failed: !cleared && day < today });
    }
  }
  return list;
}

function renderPenalty() {
  const today = todayKey();
  const penalty = penaltyQuests().find(p => p.day === today);
  if (!penalty) return ''; // no penalty today: draw nothing

  const percent = Math.round(dailiesDoneOn(addDays(today, -1)) * 100);
  return `
    <section class="window penalty ${penalty.cleared ? 'cleared' : ''}" style="--i: 1">
      <header class="window-title">PENALTY QUEST</header>
      <p>⚠ Yesterday only ${percent}% of daily quests were completed.</p>
      <label class="penalty-task">
        <input type="checkbox" data-id="penalty" ${penalty.cleared ? 'checked' : ''}>
        ${penalty.quest}
      </label>
      <small>${penalty.cleared ? 'Penalty cleared.' : `Clear it before 4 AM or lose ${PENALTY_XP} XP.`}</small>
    </section>`;
}

// Each level needs a bit more XP than the last: 100, 140, 180, 220 ...
// Doing most habits (~270 XP/day) gets you to level 70 (S-rank) in about a year.
function xpNeededForNextLevel(level) {
  return 100 + 40 * (level - 1);
}

// Turn total XP into { level, xpIntoLevel, xpNeeded }
function levelInfo(totalXP) {
  let level = 1;
  let xpLeft = Math.max(0, totalXP); // penalties can't push you below 0 XP
  while (xpLeft >= xpNeededForNextLevel(level)) {
    xpLeft -= xpNeededForNextLevel(level);
    level++;
  }
  return { level, xpIntoLevel: xpLeft, xpNeeded: xpNeededForNextLevel(level) };
}

// ----- The rank ladder -----
// The next rank is always hidden as "???", so you never know how far it goes.
// S-rank takes ~1 year. Beyond it are secret tiers, each much harder.
// The last one (level 250, ~1.26 million XP) is practically endless.
//   id     -> used for the CSS color class (rank-E, rank-ascendant, ...)
//   badge  -> what's shown inside the diamond
//   title  -> used in the rank-up message
const RANKS = [
  { level: 1,   id: 'E',         badge: 'E', title: 'E-rank' },
  { level: 10,  id: 'D',         badge: 'D', title: 'D-rank' },     // ~9 days
  { level: 20,  id: 'C',         badge: 'C', title: 'C-rank' },     // ~1 month
  { level: 35,  id: 'B',         badge: 'B', title: 'B-rank' },     // ~3 months
  { level: 50,  id: 'A',         badge: 'A', title: 'A-rank' },     // ~6 months
  { level: 70,  id: 'S',         badge: 'S', title: 'S-rank' },     // ~1 year
  // --- hidden tiers beyond S (our own names) ---
  { level: 90,  id: 'ascendant', badge: '◆', title: 'Ascendant' },  // ~1.7 years
  { level: 115, id: 'paragon',   badge: '✦', title: 'Paragon' },    // ~2.7 years
  { level: 145, id: 'mythic',    badge: '✶', title: 'Mythic' },     // ~4.3 years
  { level: 180, id: 'eclipse',   badge: '◐', title: 'Eclipse' },    // ~6.6 years
  { level: 250, id: 'infinite',  badge: '∞', title: 'Infinite' },   // ~13 years
];

// The highest rank whose level you've reached
function rankFor(level) {
  return RANKS.filter(rank => level >= rank.level).pop();
}

// The rank after yours (or null if you've reached the very last one)
function nextRankAfter(rank) {
  return RANKS[RANKS.indexOf(rank) + 1] || null;
}

// Total XP needed to reach a level, counting from zero
function totalXPForLevel(level) {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += xpNeededForNextLevel(l);
  return sum;
}

// "Rank up. You are now B-rank." / "Rank up. You are now Ascendant."
function rankUpMessage(rank) {
  return `Rank up. You are now ${rank.title}.`;
}

// fromPercent: where the XP bar was before, so it can animate from there
function renderStatus(fromPercent) {
  const { totalXP, statXP, failedPenalties } = computeProgress();
  const { level, xpIntoLevel, xpNeeded } = levelInfo(totalXP);
  const rank = rankFor(level);
  const next = nextRankAfter(rank);
  const percent = Math.round(xpIntoLevel / xpNeeded * 100);

  // Progress toward the hidden next rank, from 0% (just ranked up) to 100%
  let rankPercent = 100;
  if (next) {
    const from = totalXPForLevel(rank.level);
    const to = totalXPForLevel(next.level);
    rankPercent = Math.floor((Math.max(0, totalXP) - from) / (to - from) * 100);
  }

  // Every stat starts at 10, and every 10 XP from its habits adds +1
  const statRows = Object.keys(STATS).map(stat => `
    <div class="stat" title="${STATS[stat]}">
      <span>${stat}</span>
      <b>${10 + Math.floor(statXP[stat] / 10)}</b>
      <small>${STATS[stat]}</small>
    </div>`).join('');

  return `
    <section class="window status" style="--i: 0">
      <header class="window-title">STATUS</header>
      <div class="status-top">
        <div>
          <small>NAME</small>
          <div class="player">${PLAYER_NAME}</div>
          <div class="level">LEVEL <b>${level}</b></div>
        </div>
        <div class="rank-track">
          <div class="rank rank-${rank.id}" title="${rank.title}"><span>${rank.badge}</span></div>
          ${next ? `
            <span class="rank-arrow">›</span>
            <div class="rank rank-locked" title="Locked"><span>???</span></div>` : ''}
        </div>
      </div>
      ${next ? `
        <div class="rank-progress">
          <span>NEXT RANK <b>???</b></span>
          <span>${rankPercent}%</span>
        </div>
        <div class="rank-bar"><div style="width: ${rankPercent}%"></div></div>` : `
        <div class="rank-progress"><span>FINAL RANK REACHED</span></div>`}
      <div class="xp-bar"><div style="--from: ${fromPercent}%; width: ${percent}%"></div></div>
      <small>${xpIntoLevel} / ${xpNeeded} XP to level ${level + 1} · ${Math.max(0, totalXP)} XP total</small>
      ${failedPenalties ? `<small class="penalty-note">${failedPenalties} failed penalty quest(s): −${failedPenalties * PENALTY_XP} XP</small>` : ''}
      <div class="stats">${statRows}</div>
    </section>`;
}


// ---------- 5. Drawing the page ----------
function frequencyLabel(habit) {
  if (habit.type === 'daily')  return habit.time;
  if (habit.type === 'weekly') {
    const count = weeklyCount(habit.id);
    return `${count} / ${habit.timesPerWeek} this week${count >= habit.timesPerWeek ? ' ✓' : ''}`;
  }
  if (habit.type === 'recurring') return recurringStatus(habit).label;
  return 'one-time';
}

// One row: checkbox + name + small label on the right
function renderItem(habit, checked) {
  const overdue = habit.type === 'recurring' && recurringStatus(habit).overdue;
  const justDone = checked && habit.id === justChanged; // gets the "burst" animation
  return `
    <li class="${checked ? 'done' : ''} ${overdue ? 'overdue' : ''} ${justDone ? 'just-done' : ''}">
      <label>
        <input type="checkbox" data-id="${habit.id}" ${checked ? 'checked' : ''}>
        ${esc(habit.name)}
      </label>
      <span class="freq">
        ${frequencyLabel(habit)}
        <span class="xp">+${XP_BY_TIER[habit.tier]} XP · ${habit.stat}</span>
      </span>
    </li>`;
}

// A weekly goal row: one checkbox per session, e.g. 3 boxes for "3× per week".
// The first `count` boxes are ticked. When all are ticked, the goal is complete.
function renderWeeklyItem(habit) {
  const count = weeklyCount(habit.id);
  const target = habit.timesPerWeek;
  const complete = count >= target;

  let boxes = '';
  for (let i = 0; i < target; i++) {
    boxes += `<input type="checkbox" data-weekly="${habit.id}" ${i < count ? 'checked' : ''}
                     aria-label="${esc(habit.name)} session ${i + 1}">`;
  }

  const justDone = habit.id === justChanged;
  return `
    <li class="${complete ? 'done' : ''} ${justDone ? 'just-done' : ''}">
      <div>
        <span class="name">${esc(habit.name)}</span>
        <div class="sessions">${boxes}</div>
      </div>
      <span class="freq">
        ${complete ? 'complete ✓' : `${count} / ${target} this week`}
        <span class="xp">+${XP_BY_TIER[habit.tier]} XP each · ${habit.stat}</span>
      </span>
    </li>`;
}

function renderList(items, checkedFn) {
  return `<ul>${items.map(h => renderItem(h, checkedFn(h))).join('')}</ul>`;
}


// Full-screen LEVEL UP flash. We build the element, add it to the page,
// and remove it again after 3.5 seconds (or when you tap it).
function showLevelUp(level, newRank) {
  const overlay = document.createElement('div');
  overlay.className = 'levelup';
  overlay.innerHTML = `
    <div class="levelup-box">
      <small>[ SYSTEM ]</small>
      <h2>LEVEL UP</h2>
      <p>You have reached <b>level ${level}</b></p>
      ${newRank ? `
        <div class="rank rank-${newRank.id} levelup-badge"><span>${newRank.badge}</span></div>
        <p class="levelup-rank">${rankUpMessage(newRank)}</p>` : ''}
    </div>`;
  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);
  setTimeout(() => overlay.remove(), 3500);
}

// We remember your progress from the last time we drew the page,
// so we can tell what changed: more XP? a new level?
let last = null;        // { xp, level, percent }
let justChanged = null; // id of the quest you just ticked (for the burst animation)

// Returns where the XP bar was before, so it can animate from there.
function checkProgress() {
  const xp = Math.max(0, computeProgress().totalXP);
  const { level, xpIntoLevel, xpNeeded } = levelInfo(xp);
  const percent = Math.round(xpIntoLevel / xpNeeded * 100);

  let fromPercent = percent; // default: no animation
  if (last) {
    if (level > last.level) {
      // rankFor gives back the same object from RANKS, so !== tells us the rank changed
      const newRank = rankFor(level) !== rankFor(last.level) ? rankFor(level) : null;
      showLevelUp(level, newRank);
      fromPercent = 0;                     // new level: fill up from empty
    } else {
      fromPercent = last.percent;
      if (xp > last.xp) showToast(`QUEST COMPLETE · +${xp - last.xp} XP`);
    }
  }
  last = { xp, level, percent };
  return fromPercent;
}

function render() {
  const fromPercent = checkProgress();

  const ofType = type => habits.filter(h => h.type === type);

  const dailies    = ofType('daily');
  const dailiesDone = dailies.filter(h => isDoneToday(h.id)).length;

  const recurring  = ofType('recurring');
  const dueNow     = recurring.filter(h => recurringStatus(h).show);
  const comingUp   = recurring.filter(h => !recurringStatus(h).show);

  const openTodos  = ofType('todo').filter(h => !lastDone(h.id));
  const doneTodos  = ofType('todo').filter(h => lastDone(h.id));

  const dailyPercent = dailies.length ? Math.round(dailiesDone / dailies.length * 100) : 0;
  const dailyComplete = dailies.length > 0 && dailiesDone === dailies.length;

  app.innerHTML = `
    ${renderStatus(fromPercent)}
    ${renderPenalty()}

    <section class="window" style="--i: 2">
      <header class="window-title">DAILY QUEST</header>
      <div class="quest-progress">
        <span>${todayKey()}</span>
        <span class="${dailyComplete ? 'complete' : ''}">
          ${dailiesDone} / ${dailies.length} · ${dailyComplete ? 'COMPLETE' : 'IN PROGRESS'}
        </span>
      </div>
      <div class="mini-bar"><div style="width: ${dailyPercent}%"></div></div>
      ${renderList(dailies, h => isDoneToday(h.id))}
      <p class="system-note">Complete ${Math.round(PENALTY_THRESHOLD * 100)}% before 4 AM to avoid a penalty quest.</p>
    </section>

    <section class="window" style="--i: 3">
      <header class="window-title">WEEKLY OBJECTIVES</header>
      <ul>${ofType('weekly').map(renderWeeklyItem).join('')}</ul>
    </section>

    <section class="window" style="--i: 4">
      <header class="window-title">SCHEDULED QUESTS</header>
      ${dueNow.length ? renderList(dueNow, h => isDoneToday(h.id)) : '<p class="empty">No scheduled quests today.</p>'}
      ${comingUp.length ? `
        <details>
          <summary>Upcoming (${comingUp.length})</summary>
          ${renderList(comingUp, () => false)}
        </details>` : ''}
    </section>

    <section class="window" style="--i: 5">
      <header class="window-title">SIDE QUESTS</header>
      ${openTodos.length ? renderList(openTodos, () => false) : '<p class="empty">All side quests cleared.</p>'}
      ${doneTodos.length ? `
        <details>
          <summary>Cleared (${doneTodos.length})</summary>
          ${renderList(doneTodos, () => true)}
        </details>` : ''}
    </section>
  `;
  justChanged = null; // the burst animation only plays once
}



// ---------- 6. Reacting to clicks ----------
app.addEventListener('change', event => {
  const box = event.target;
  justChanged = box.checked ? (box.dataset.weekly || box.dataset.id) : null;
  handleTick(box); // the shared logic in core.js
});

// Draw the page for the first time. The "intro" class makes the windows
// materialize one by one; we remove it after 2 seconds so they don't
// replay that animation every time you tick something.
document.body.classList.add('intro');
render();
setTimeout(() => document.body.classList.remove('intro'), 2000);

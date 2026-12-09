// =========================================================
//  core.js: the shared engine, used by BOTH modes
//  (dates, saving, habits, the rules for each type, the habit editor)
//
//  Load order (see index.html): core.js → main.js → system.js OR pet.js
// =========================================================


// ---------- 0. Which mode is this phone in? ----------
// 'system', 'pet', or '' (= show the mode picker)
const MODE_KEY = 'habit-tracker-mode';
let MODE = localStorage.getItem(MODE_KEY);

// Each of you gets your own link: ".../?mode=pet" or ".../?mode=system".
// On a phone that has never chosen a mode (null, not '' = "went back to the picker"),
// the link picks the mode, so the app opens straight into the right one.
const LINK_MODE = new URLSearchParams(location.search).get('mode');
if (MODE === null && (LINK_MODE === 'pet' || LINK_MODE === 'system')) {
  MODE = LINK_MODE;
  localStorage.setItem(MODE_KEY, MODE);
}

// You already had System data before modes existed: start you in System mode.
if (MODE === null && localStorage.getItem('habit-tracker-log')) {
  MODE = 'system';
  localStorage.setItem(MODE_KEY, MODE);
}

// Each mode saves under its own names, so switching never mixes data.
// (System keeps the original names, so your progress carries over.)
const KEYS = MODE === 'pet'
  ? { log: 'pet-log',           start: 'pet-start',           habits: 'pet-habits' }
  : { log: 'habit-tracker-log', start: 'habit-tracker-start', habits: 'habit-tracker-habits' };


// ---------- Habits: now stored, not written in code ----------
// Each habit has:
//   id    -> a short, permanent nickname (ticks are saved under it)
//   type  -> 'daily' | 'weekly' | 'recurring' | 'todo'
//   tier  -> how much effort it is: 'small' | 'medium' | 'big'
//   stat  -> (System mode) which stat it raises: STR AGI VIT INT SEN
//   archived: true -> "deleted": hidden, but its past XP still counts
//
// This list is only the STARTING list. Once you edit habits in the app,
// your version is saved in localStorage and used instead.
const DEFAULT_HABITS = [
  // --- Daily habits: morning ---
  { id: 'no-snooze',     name: 'No snooze alarm',               type: 'daily', time: 'morning', tier: 'small',  stat: 'SEN' },
  { id: 'make-bed',      name: 'Make bed',                      type: 'daily', time: 'morning', tier: 'small',  stat: 'SEN' },
  { id: 'cn-exercise',   name: '5 min Chinese exercise',        type: 'daily', time: 'morning', tier: 'medium', stat: 'AGI' },

  // --- Daily habits: anytime ---
  { id: 'shower',        name: 'Shower',                        type: 'daily', time: 'anytime', tier: 'small',  stat: 'VIT' },
  { id: 'skincare',      name: 'Skincare routine',              type: 'daily', time: 'anytime', tier: 'small',  stat: 'VIT' },
  { id: 'steps',         name: '10,000 steps',                  type: 'daily', time: 'anytime', tier: 'medium', stat: 'STR' },
  { id: 'fruit-veg',     name: 'Eat 1 fruit / veggie',          type: 'daily', time: 'anytime', tier: 'small',  stat: 'VIT' },
  { id: 'meals',         name: 'Eat 2+ real, nutritious meals', type: 'daily', time: 'anytime', tier: 'small', stat: 'VIT' },
  { id: 'read',          name: 'Read 30 min',                   type: 'daily', time: 'anytime', tier: 'medium', stat: 'INT' },
  { id: 'chinese',       name: 'Chinese study 30 min',          type: 'daily', time: 'anytime', tier: 'medium', stat: 'INT' },
  { id: 'swedish',       name: 'Swedish talk 30 min',           type: 'daily', time: 'anytime', tier: 'medium', stat: 'INT' },

  // --- Daily habits: evening ---
  { id: 'stretch',       name: 'Stretch 15–30 min',             type: 'daily', time: 'evening', tier: 'medium', stat: 'AGI' },
  { id: 'no-phone',      name: 'No phone 1 hour before bed',    type: 'daily', time: 'evening', tier: 'big', stat: 'SEN' },
  { id: 'phone-outside', name: 'Sleep with phone outside',      type: 'daily', time: 'evening', tier: 'small',  stat: 'SEN' },

  // --- Weekly goals (X times per week) ---
  { id: 'workout',       name: 'Workout',                       type: 'weekly', timesPerWeek: 3, tier: 'big',    stat: 'STR' },
  { id: 'laundry',       name: 'Laundry',                       type: 'weekly', timesPerWeek: 2, tier: 'medium', stat: 'SEN' },

  // --- Recurring tasks (fixed schedule) ---
  { id: 'wet-shave',     name: 'Wet shave',                     type: 'recurring', everyDays: 3,  tier: 'small',  stat: 'VIT' },
  { id: 'beard-trim',    name: 'Beard trim',                    type: 'recurring', everyDays: 6,  tier: 'small',  stat: 'VIT' },
  { id: 'eyebrows',      name: 'Eyebrows',                      type: 'recurring', everyDays: 15, tier: 'small',  stat: 'VIT' }, // ~2x a month
  { id: 'sheets',        name: 'Change sheets & towels',        type: 'recurring', everyDays: 14, tier: 'big',    stat: 'SEN' },
  { id: 'fika',          name: 'Friday fika',                   type: 'recurring', weekday: 'Friday',   tier: 'small',  stat: 'SEN' },
  { id: 'groceries',     name: 'Grocery run (ICA Maxi / Willys)', type: 'recurring', weekday: 'Saturday', tier: 'medium', stat: 'SEN' },

  // --- One-time to-dos ---
  { id: 'alarm-clock',   name: 'Get an alarm clock for waking up', type: 'todo', tier: 'medium', stat: 'SEN' },
];

// allHabits = everything, including archived ones (needed to count old XP)
// habits    = only the active ones (what you see in the lists)
let allHabits = JSON.parse(localStorage.getItem(KEYS.habits)) || DEFAULT_HABITS;
let habits = allHabits.filter(h => !h.archived);

// Keep the list tidy: dailies first (morning → anytime → evening), then weekly, recurring, to-dos.
const TYPE_ORDER = ['daily', 'weekly', 'recurring', 'todo'];
const TIME_ORDER = ['morning', 'anytime', 'evening'];

function saveHabits() {
  allHabits.sort((a, b) =>
    TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) ||
    TIME_ORDER.indexOf(a.time) - TIME_ORDER.indexOf(b.time));
  localStorage.setItem(KEYS.habits, JSON.stringify(allHabits));
  habits = allHabits.filter(h => !h.archived);
}

// ---------- 1. Dates ----------
// Your day starts at 4 AM, so ticking "Stretch" at 01:30
// still counts for the evening before.
const DAY_STARTS_AT_HOUR = 4;

// Days are stored as text keys like "2026-12-07". These helpers do math with them.
function todayKey() {
  const now = new Date();
  now.setHours(now.getHours() - DAY_STARTS_AT_HOUR); // pretend it's 4 hours earlier
  return now.toLocaleDateString('en-CA');            // gives "2026-12-07"
}

// Turn "2026-12-07" into a real Date (at noon, so daylight-saving shifts can't break the math)
function toDate(key) { return new Date(key + 'T12:00:00'); }

// "2026-12-07" + 3 days -> "2026-12-10"
function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
}

// How many days from key a to key b
function daysBetween(a, b) {
  return Math.round((toDate(b) - toDate(a)) / (24 * 60 * 60 * 1000));
}

// JavaScript counts weekdays from Sunday = 0
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Weeks start on Monday (like in Sweden)
function startOfWeek(key) {
  const daysSinceMonday = (toDate(key).getDay() + 6) % 7;
  return addDays(key, -daysSinceMonday);
}

function plural(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }


// ---------- 2. Saving and loading ----------
// The LOG remembers which habits were done on which day:
//   { "2026-12-07": ["make-bed", "shower"], "2026-12-08": ["read"] }
const log = JSON.parse(localStorage.getItem(KEYS.log)) || {};

// The day you started using this mode. Weekday tasks (like Friday fika)
// from BEFORE this day never count as "overdue".
if (MODE && !localStorage.getItem(KEYS.start)) localStorage.setItem(KEYS.start, todayKey());
const startDay = localStorage.getItem(KEYS.start) || todayKey();

function save() {
  localStorage.setItem(KEYS.log, JSON.stringify(log));
}

function isDoneOn(day, id) { return (log[day] || []).includes(id); }
function isDoneToday(id)   { return isDoneOn(todayKey(), id); }

// The most recent day a habit was done (or undefined if never).
// Day keys sort correctly as text, so the last one after sorting is the newest.
function lastDone(id) {
  return Object.keys(log).filter(day => isDoneOn(day, id)).sort().pop();
}

function toggle(id) {
  const day = todayKey();
  const doneToday = log[day] || [];
  if (doneToday.includes(id)) {
    log[day] = doneToday.filter(x => x !== id); // un-tick: remove it
  } else {
    log[day] = [...doneToday, id];              // tick: add it
  }
  save();
  render();
}

// To-dos are different: un-ticking one removes it from whatever day it was done.
function toggleTodo(id) {
  if (lastDone(id)) {
    for (const day in log) log[day] = log[day].filter(x => x !== id);
    save();
    render();
  } else {
    toggle(id);
  }
}


// ---------- 3. The rules for each type ----------

// Weekly goals: every SESSION is saved as one entry in the log,
// so two workouts on the same day look like: { "2026-12-07": ["workout", "workout"] }

// Count all sessions since Monday
function weeklyCount(id) {
  const today = todayKey();
  let count = 0;
  for (let day = startOfWeek(today); day <= today; day = addDays(day, 1)) {
    count += (log[day] || []).filter(x => x === id).length;
  }
  return count;
}

// Tick a box: add one session for today
function addSession(id) {
  const day = todayKey();
  log[day] = [...(log[day] || []), id];
  save();
  render();
}

// Un-tick a box: remove the most recent session this week
function removeSession(id) {
  const today = todayKey();
  for (let day = today; day >= startOfWeek(today); day = addDays(day, -1)) {
    const index = (log[day] || []).indexOf(id);
    if (index !== -1) {
      log[day].splice(index, 1); // splice(index, 1) removes 1 item at that position
      break;                     // stop after removing just one
    }
  }
  save();
  render();
}

// Recurring tasks: is it due? Returns { show, label, overdue }.
//   show: false means "not due, hide it from today's list"
function recurringStatus(habit) {
  const today = todayKey();
  const last = lastDone(habit.id);

  if (isDoneToday(habit.id)) {
    const next = habit.weekday ? `next ${habit.weekday}` : `next in ${plural(habit.everyDays, 'day')}`;
    return { show: true, label: `done ✓ · ${next}` };
  }

  // Fixed weekday, e.g. "every Friday"
  if (habit.weekday) {
    const daysSinceDueDay = (toDate(today).getDay() - WEEKDAYS.indexOf(habit.weekday) + 7) % 7;
    const dueDay = addDays(today, -daysSinceDueDay);              // the most recent Friday
    const alreadyDone = last && last >= dueDay;
    if (alreadyDone || dueDay < startDay) return { show: false, label: `next ${habit.weekday}` };
    if (daysSinceDueDay === 0) return { show: true, label: 'due today' };
    return { show: true, label: `overdue since ${habit.weekday}`, overdue: true };
  }

  // Every N days, e.g. "every 3 days"
  if (!last) return { show: true, label: 'due · tick it to start the timer' };
  const daysLeft = habit.everyDays - daysBetween(last, today);
  if (daysLeft > 0)   return { show: false, label: `in ${plural(daysLeft, 'day')}` };
  if (daysLeft === 0) return { show: true, label: 'due today' };
  return { show: true, label: `overdue by ${plural(-daysLeft, 'day')}`, overdue: true };
}




// ---------- 4. Shared helpers for drawing ----------
const app = document.getElementById('app');

// Habit names are now typed by people, and we put them into HTML.
// A name like "<b>gym" would turn into real HTML and break the page,
// so esc() turns the special characters into safe versions first.
function esc(text) {
  return String(text).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Pop-up message at the top of the screen that disappears after 3 seconds
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3000);
}

// Our own "Are you sure?" box, drawn inside the page.
// (The browser's built-in confirm() pop-up is blocked in some places, e.g.
// the Claude browser pane and some phone home-screen apps, which silently
// answer "Cancel".) It returns a Promise: use askConfirm(...).then(ok => ...)
function askConfirm(message, okLabel = 'Yes') {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
      <div class="confirm-box" role="dialog" aria-modal="true">
        <p>${esc(message).replace(/\n/g, '<br>')}</p>
        <div class="confirm-buttons">
          <button type="button" data-answer="no">Cancel</button>
          <button type="button" data-answer="yes" class="confirm-yes">${esc(okLabel)}</button>
        </div>
      </div>`;
    overlay.addEventListener('click', event => {
      const answer = event.target.dataset.answer;
      // clicking the dark background also counts as Cancel
      if (!answer && event.target !== overlay) return;
      overlay.remove();
      resolve(answer === 'yes');
    });
    document.body.append(overlay);
    overlay.querySelector('.confirm-yes').focus();
  });
}

// A checkbox was ticked/un-ticked: do the right thing for its habit type.
// Both modes use this.
function handleTick(checkbox) {
  const weeklyId = checkbox.dataset.weekly;
  if (weeklyId) {
    if (checkbox.checked) addSession(weeklyId);
    else removeSession(weeklyId);
    return;
  }
  const id = checkbox.dataset.id;
  if (!id) return;
  const habit = habits.find(h => h.id === id);
  // (the penalty checkbox has no habit in the list, so `habit` is undefined there)
  if (habit && habit.type === 'todo') toggleTodo(id);
  else toggle(id);
}

// Short descriptions used in the editor list
function scheduleText(habit) {
  if (habit.type === 'daily')  return `daily · ${habit.time}`;
  if (habit.type === 'weekly') return `${habit.timesPerWeek}× per week`;
  if (habit.type === 'todo')   return 'one-time';
  if (habit.weekday)           return `every ${habit.weekday}`;
  return `every ${plural(habit.everyDays, 'day')}`;
}


// ---------- 5. The habit editor (add / edit / archive) ----------
// It's a full-screen panel on top of the app, with two views:
//   the LIST of all habits, and the FORM for one habit.
const WORD = MODE === 'system' ? 'quest' : 'habit';   // System says "quest"
const TYPE_LABELS = { daily: 'Daily', weekly: 'Weekly goal', recurring: 'Scheduled', todo: 'One-time to-do' };
const STAT_LABELS = { STR: 'STR · Body', AGI: 'AGI · Mobility', VIT: 'VIT · Health & self-care',
                      INT: 'INT · Mind & languages', SEN: 'SEN · Discipline & home' };

function openEditor() {
  let panel = document.getElementById('editor');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'editor';
    panel.className = 'editor';
    document.body.appendChild(panel);
    panel.addEventListener('click', onEditorClick);
    panel.addEventListener('submit', onEditorSubmit);
    panel.addEventListener('change', onEditorChange);
  }
  showEditorList();
}

function closeEditor() {
  document.getElementById('editor').remove();
  render(); // redraw the app with the changed habits
}

// ----- Select mode: tick several habits, then change or delete them all at once -----
let selectMode = false;
const selected = new Set(); // a Set is like an array, but each id can only be in it once

function showEditorList() {
  const rows = habits.map(h => `
    <li class="${selected.has(h.id) ? 'selected' : ''}">
      ${selectMode ? `<input type="checkbox" data-bulk="${h.id}" ${selected.has(h.id) ? 'checked' : ''}
                             aria-label="Select ${esc(h.name)}">` : ''}
      <div class="editor-row-text">
        <b>${esc(h.name)}</b>
        <small>${scheduleText(h)}${h.stat && MODE === 'system' ? ' · ' + h.stat : ''}</small>
      </div>
      ${selectMode ? '' : `<button data-action="edit" data-id="${h.id}" aria-label="Edit ${esc(h.name)}">✎</button>`}
    </li>`).join('');

  const option = (value, label) => `<option value="${value}">${label}</option>`;

  // The bar at the bottom with the bulk actions (only in select mode)
  const bulkBar = !selectMode ? '' : `
    <div class="bulk-bar">
      <b>${selected.size} selected</b>
      <div class="bulk-controls">
        <select name="bulk-type" ${selected.size ? '' : 'disabled'}>
          ${option('', 'Set type…')}
          ${Object.entries(TYPE_LABELS).map(([v, l]) => option(v, l)).join('')}
        </select>
        <select name="bulk-time" ${selected.size ? '' : 'disabled'}>
          ${option('', 'Set time of day…')}
          ${TIME_ORDER.map(t => option(t, t)).join('')}
        </select>
        <select name="bulk-tier" ${selected.size ? '' : 'disabled'}>
          ${option('', 'Set effort…')}
          ${option('small', 'Small')}${option('medium', 'Medium')}${option('big', 'Big')}
        </select>
        ${MODE === 'system' ? `
          <select name="bulk-stat" ${selected.size ? '' : 'disabled'}>
            ${option('', 'Set stat…')}
            ${Object.entries(STAT_LABELS).map(([v, l]) => option(v, l)).join('')}
          </select>` : ''}
        <button class="editor-delete" data-action="bulk-delete" ${selected.size ? '' : 'disabled'}>
          Delete ${selected.size || ''}
        </button>
      </div>
    </div>`;

  document.getElementById('editor').innerHTML = `
    <div class="editor-panel">
      <header>
        <h2>Edit ${WORD}s</h2>
        <button data-action="close" aria-label="Close">✕</button>
      </header>
      <div class="editor-top-buttons">
        ${selectMode
          ? `<button data-action="select-all">${selected.size === habits.length ? 'Select none' : 'Select all'}</button>
             <button data-action="select-mode">Done</button>`
          : `<button class="editor-add" data-action="add">+ Add a new ${WORD}</button>
             <button data-action="select-mode">☑ Select</button>`}
      </div>
      <ul class="editor-list">${rows}</ul>
      ${bulkBar}
    </div>`;
}

// Change one field on every selected habit, e.g. applyToSelected('tier', 'big')
function applyToSelected(field, value) {
  for (const habit of allHabits) {
    if (!selected.has(habit.id)) continue;
    // Only daily habits have a time of day
    if (field === 'time' && habit.type !== 'daily') continue;
    habit[field] = value;
    // Changing the type? Make sure the new type has the info it needs.
    if (field === 'type') {
      if (value === 'daily' && !habit.time) habit.time = 'anytime';
      if (value === 'weekly' && !habit.timesPerWeek) habit.timesPerWeek = 3;
      if (value === 'recurring' && !habit.everyDays && !habit.weekday) habit.everyDays = 7;
    }
  }
  saveHabits();
  showToast(`Updated ${selected.size} ${WORD}${selected.size === 1 ? '' : 's'}`);
  showEditorList();
}

// Shows the form. `habit` is undefined when adding a new one.
function showEditorForm(habit) {
  const h = habit || { name: '', type: 'daily', time: 'anytime', timesPerWeek: 3, everyDays: 7,
                       weekday: 'Saturday', tier: 'medium', stat: 'SEN' };
  const option = (value, label, current) =>
    `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`;

  document.getElementById('editor').innerHTML = `
    <div class="editor-panel">
      <header>
        <h2>${habit ? 'Edit' : 'New'} ${WORD}</h2>
        <button data-action="back" aria-label="Back">✕</button>
      </header>

      <!-- data-type decides which extra fields are visible (see base.css) -->
      <form class="editor-form" data-type="${h.type}" data-id="${habit ? habit.id : ''}">
        <label>Name
          <input name="name" required maxlength="50" value="${esc(h.name)}" placeholder="e.g. Drink 2L water">
        </label>

        <label>How often?
          <select name="type">
            ${Object.entries(TYPE_LABELS).map(([v, l]) => option(v, l, h.type)).join('')}
          </select>
        </label>

        <label class="only-daily">Time of day
          <select name="time">
            ${TIME_ORDER.map(t => option(t, t, h.time)).join('')}
          </select>
        </label>

        <label class="only-weekly">Times per week
          <input name="timesPerWeek" type="number" min="1" max="7" value="${h.timesPerWeek || 3}">
        </label>

        <fieldset class="only-recurring">
          <legend>Schedule</legend>
          <label class="inline">
            <input type="radio" name="schedule" value="every" ${!h.weekday ? 'checked' : ''}>
            Every <input name="everyDays" type="number" min="1" max="365" value="${h.everyDays || 7}"> days
          </label>
          <label class="inline">
            <input type="radio" name="schedule" value="weekday" ${h.weekday ? 'checked' : ''}>
            Every <select name="weekday">${WEEKDAYS.map(d => option(d, d, h.weekday || 'Saturday')).join('')}</select>
          </label>
        </fieldset>

        <label>Effort
          <select name="tier">
            ${option('small', 'Small', h.tier)}
            ${option('medium', 'Medium', h.tier)}
            ${option('big', 'Big', h.tier)}
          </select>
        </label>

        ${MODE === 'system' ? `
          <label>Stat it raises
            <select name="stat">
              ${Object.entries(STAT_LABELS).map(([v, l]) => option(v, l, h.stat)).join('')}
            </select>
          </label>` : ''}

        <div class="editor-buttons">
          <button type="submit" class="editor-save">Save</button>
          ${habit ? `<button type="button" class="editor-delete" data-action="archive" data-id="${habit.id}">Delete</button>` : ''}
        </div>
      </form>
    </div>`;
}

// Turn a name into a permanent id, e.g. "Drink water" -> "drink-water-lq3k9z"
// (the random-looking end is the current time, so ids never clash)
function makeId(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
  return `${slug || 'habit'}-${Date.now().toString(36)}`;
}

function onEditorSubmit(event) {
  event.preventDefault(); // stop the browser from reloading the page (forms do that by default)
  const form = event.target;
  // FormData reads every field of the form; Object.fromEntries turns it into { name: ..., type: ... }
  const data = Object.fromEntries(new FormData(form));
  if (!data.name.trim()) return;

  const existing = allHabits.find(h => h.id === form.dataset.id);
  const habit = {
    id: existing ? existing.id : makeId(data.name),
    name: data.name.trim(),
    type: data.type,
    tier: data.tier,
    stat: data.stat || (existing && existing.stat) || 'SEN',
  };
  if (data.type === 'daily')  habit.time = data.time;
  if (data.type === 'weekly') habit.timesPerWeek = Number(data.timesPerWeek) || 1;
  if (data.type === 'recurring') {
    if (data.schedule === 'weekday') habit.weekday = data.weekday;
    else habit.everyDays = Number(data.everyDays) || 1;
  }

  if (existing) allHabits[allHabits.indexOf(existing)] = habit; // replace
  else allHabits.push(habit);                                    // add
  saveHabits();
  showToast(`${existing ? 'Saved' : 'Added'}: ${habit.name}`);
  showEditorList();
}

function onEditorClick(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const habit = allHabits.find(h => h.id === button.dataset.id);

  if (action === 'close') { selectMode = false; selected.clear(); closeEditor(); }
  if (action === 'back')  showEditorList();
  if (action === 'select-mode') {
    selectMode = !selectMode;
    selected.clear();
    showEditorList();
  }
  if (action === 'select-all') {
    if (selected.size === habits.length) selected.clear();
    else habits.forEach(h => selected.add(h.id));
    showEditorList();
  }
  if (action === 'bulk-delete' && selected.size > 0) {
    askConfirm(`Delete ${selected.size} ${WORD}(s)? (Your past progress from them is kept.)`, 'Delete')
      .then(ok => {
        if (!ok) return;
        allHabits.forEach(h => { if (selected.has(h.id)) h.archived = true; });
        const count = selected.size;
        selected.clear();
        saveHabits();
        showToast(`Deleted ${count} ${WORD}${count === 1 ? '' : 's'}`);
        showEditorList();
      });
  }
  if (action === 'add')   showEditorForm();
  if (action === 'edit')  showEditorForm(habit);
  if (action === 'archive') {
    askConfirm(`Delete "${habit.name}"? (Your past progress from it is kept.)`, 'Delete')
      .then(ok => {
        if (!ok) return;
        habit.archived = true;
        saveHabits();
        showEditorList();
      });
  }
}

// When "How often?" changes, show the matching extra fields
function onEditorChange(event) {
  const target = event.target;

  // A select-mode checkbox: add/remove that habit from the selection
  if (target.dataset.bulk) {
    if (target.checked) selected.add(target.dataset.bulk);
    else selected.delete(target.dataset.bulk);
    showEditorList();
    return;
  }

  // One of the bulk dropdowns: "bulk-tier" → change field "tier" on all selected
  if (target.name && target.name.startsWith('bulk-') && target.value) {
    applyToSelected(target.name.replace('bulk-', ''), target.value);
    return;
  }

  if (event.target.name === 'type') {
    event.target.form.dataset.type = event.target.value;
  }
}

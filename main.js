// =========================================================
//  main.js: starts the app.
//  No mode chosen yet → show the picker.
//  Mode chosen → load that mode's CSS + JS file, and add the settings button.
// =========================================================

// Add a file to the page from JavaScript, the same as writing
// <link rel="stylesheet" href="system.css"> / <script src="system.js"> in the HTML.
function loadMode(mode) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = `${mode}.css`;
  document.head.appendChild(css);

  // Pet mode has an extra file with the drawings, which must load first.
  const files = mode === 'pet' ? ['pet-art.js', 'pet.js'] : [`${mode}.js`];
  for (const file of files) {
    const script = document.createElement('script');
    script.src = file;
    script.async = false; // run in the order we add them (added scripts don't by default!)
    document.body.appendChild(script);
  }
}

function chooseMode(mode) {
  localStorage.setItem(MODE_KEY, mode);
  location.reload(); // start fresh, now in the chosen mode
}


// ---------- The mode picker ----------
function showPicker() {
  document.body.className = 'picker';
  app.innerHTML = `
    <h1>Choose your style</h1>
    <button class="mode-card mode-system" data-mode="system">
      <strong>⚔️ The System</strong>
      <span>Daily quests, XP, stats and ranks. Level up from E-rank… and beyond.</span>
    </button>
    <button class="mode-card mode-pet" data-mode="pet">
      <strong>🥚 Pet Buddy</strong>
      <span>A little egg is waiting for you. Do your habits to help it hatch and grow.</span>
    </button>
    <p class="picker-note">You can switch later in ⚙ settings. Each mode keeps its own progress.</p>`;

  app.addEventListener('click', event => {
    const card = event.target.closest('[data-mode]');
    if (card) chooseMode(card.dataset.mode);
  });
}


// ---------- The ⚙ settings button + menu ----------
function addSettings() {
  const gear = document.createElement('button');
  gear.className = 'settings-button';
  gear.setAttribute('aria-label', 'Settings');
  gear.textContent = '⚙';

  const menu = document.createElement('div');
  menu.className = 'settings-menu';
  menu.hidden = true;
  menu.innerHTML = `
    <button data-action="edit">✎ Edit ${WORD}s</button>
    <button data-action="mode">⇄ Change mode</button>
    <button data-action="export">⬇ Back up (save a file)</button>
    <button data-action="import">⬆ Restore from backup</button>`;

  gear.addEventListener('click', () => { menu.hidden = !menu.hidden; });
  menu.addEventListener('click', event => {
    const action = event.target.dataset.action;
    menu.hidden = true;
    if (action === 'edit') openEditor();
    if (action === 'export') exportBackup();
    if (action === 'import') importBackup();
    if (action === 'mode') {
      askConfirm('Go back to the mode picker? Your progress in this mode is kept.')
        .then(ok => { if (ok) chooseMode(''); }); // '' = no mode → the picker shows
    }
  });

  document.body.append(gear, menu);
}


// ---------- Backup: export + import ----------
// Everything the app saves lives in localStorage under names starting with
// "habit-tracker" (System + mode) or "pet-" (Pet mode). A backup is all of those,
// written into one .json file you keep somewhere safe (Files, iCloud, email to yourself).
function isAppKey(key) {
  return key.startsWith('habit-tracker') || key.startsWith('pet-');
}

function exportBackup() {
  const data = {};
  for (const key of Object.keys(localStorage)) {
    if (isAppKey(key)) data[key] = localStorage.getItem(key);
  }
  const backup = { app: 'habit-tracker', version: 1, savedAt: new Date().toISOString(), data };

  // Make a file in memory (a "Blob") and click an invisible download link for it
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `habit-tracker-backup-${todayKey()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('Backup saved');
}

function importBackup() {
  // An invisible file picker: opening it lets you choose the backup file
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    if (!file) return;
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      showToast('That file is not a habit tracker backup.');
      return;
    }
    if (!backup || backup.app !== 'habit-tracker' || typeof backup.data !== 'object') {
      showToast('That file is not a habit tracker backup.');
      return;
    }
    const when = new Date(backup.savedAt).toLocaleString();
    const ok = await askConfirm(`Restore the backup from ${when}?\nThis replaces ALL current progress on this device.`, 'Restore');
    if (!ok) return;

    // Remove the current app data, then write the backup's data
    for (const key of Object.keys(localStorage)) {
      if (isAppKey(key)) localStorage.removeItem(key);
    }
    for (const [key, value] of Object.entries(backup.data)) {
      if (isAppKey(key) && typeof value === 'string') localStorage.setItem(key, value);
    }
    location.reload();
  });
  picker.click();
}


// ---------- Home-screen icon + name, per mode ----------
// When you tap Share → "Add to Home Screen", the iPhone takes the icon and name
// from these tags in the page. We add them here (not in index.html), so
// her phone gets the bird and yours gets the System emblem.
function setupHomeScreen(mode) {
  const petName = localStorage.getItem('pet-name');
  const name = mode === 'pet' ? (petName || 'Pet Buddy') : 'The System';
  const add = (tag, attrs) => {
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    document.head.appendChild(el);
  };
  document.title = name;
  add('meta', { name: 'apple-mobile-web-app-title', content: name });
  add('meta', { name: 'theme-color', content: mode === 'pet' ? '#96695c' : '#05060d' });
  add('link', { rel: 'apple-touch-icon', href: `icons/icon-${mode}-180.png` });
  add('link', { rel: 'icon', href: `icons/icon-${mode}-192.png` });
  add('link', { rel: 'manifest', href: `manifest-${mode}.webmanifest` });
}


// ---------- Start! ----------
if (MODE) {
  setupHomeScreen(MODE);
  loadMode(MODE);
  addSettings();
} else {
  showPicker();
}

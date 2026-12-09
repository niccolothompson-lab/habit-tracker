// =========================================================
//  pet.js: HER mode. A little bird that hatches, grows and
//  reacts to her habits. Drawings live in pet-art.js.
//  Uses the shared engine from core.js (habits, log, dates, rules).
//
//  Everything the pet saves uses keys starting with "pet-",
//  so the ⚙ backup includes it.
// =========================================================


// ---------- 1. Growth ----------
// Growth comes from the total number of habits ever done (every tick counts,
// weekly sessions too). At ~10 a day: hatch on day 1, fluffball after
// ~1 week, grown after ~1 month.
const HATCH_AT = 10;
const STAGES = [
  { id: 'egg',       from: 0,   label: 'Egg' },
  { id: 'chick',     from: 10,  label: 'Chick' },
  { id: 'fluffball', from: 70,  label: 'Fluffball' },
  { id: 'grown',     from: 300, label: 'Grown-up' },
];

function totalDone() {
  let count = 0;
  for (const day in log) count += log[day].length;
  return count;
}

function stageFor(count) {
  return STAGES.filter(s => count >= s.from).pop();
}

function nextStageAfter(stage) {
  return STAGES[STAGES.indexOf(stage) + 1] || null;
}


// ---------- 2. Name ----------
// She names the bird when it hatches. Until then there's no name saved.
const NAME_KEY = 'pet-name';
const HATCHED_KEY = 'pet-hatched-on';
let petName = localStorage.getItem(NAME_KEY);


// ---------- 3. Mood: from today + yesterday ----------
//   love     → every daily done today (hearts!)
//   happy    → half or more done today
//   content  → something done today
//   waiting  → nothing yet today, but yesterday was good ("good morning!")
//   sleepy   → nothing yesterday or today ("I missed you…")
const MOOD_HEARTS = { sleepy: 1, waiting: 2, content: 3, happy: 4, love: 5 };

function shareDone(day) {
  const dailies = habits.filter(h => h.type === 'daily');
  if (dailies.length === 0) return 0;
  return dailies.filter(h => isDoneOn(day, h.id)).length / dailies.length;
}

function currentMood() {
  const today = shareDone(todayKey());
  const yesterdayKey = addDays(todayKey(), -1);
  const yesterday = shareDone(yesterdayKey);
  const isNew = yesterdayKey < startDay; // the bird didn't exist yesterday

  if (today === 1)  return 'love';
  if (today >= 0.5) return 'happy';
  if (today > 0)    return 'content';
  if (yesterday > 0 || isNew) return 'waiting';
  return 'sleepy';
}

// Things the bird says. ${name} gets filled in.
const LINES = {
  love:    ['I love you sooo much! 💕', 'You did EVERYTHING! I\'m so proud 🥹', 'Best. Day. Ever!'],
  happy:   ['Yay, keep going! 🍓', 'You\'re doing amazing!', 'Hehe, this is fun!'],
  content: ['A good start! 🌱', 'One little step at a time 🍓', 'I believe in you!'],
  waiting: ['Good morning! ☀️ What are we doing today?', 'I\'m ready when you are!', '*looks at you hopefully*'],
  sleepy:  ['Zzz… I missed you…', '*yawns* …is it time to play?', 'I saved you a spot on the pillow…'],
  tap:     ['Hehe, that tickles!', 'Pip! 🐦', '*happy wiggle*', 'Again! Again!', 'I like you 💗'],
  egg:     ['*wiggle*', '*tap tap*', '…', '*wobble*', '*wiggle toe*'],
  // 🦶 secret lines, only when she taps the feet
  toes:    ['Wiggle toe! Wiggle toe! 🦶', 'Hehe, those are MY toes, Toe!', '*wiggles toes back at you*', 'Toe + toes = best friends 💗'],
};

// Pick a line that stays the same all day for the same mood
// (so it doesn't change every time she ticks something).
function lineFor(mood) {
  const list = LINES[mood];
  let n = 0;
  for (const ch of todayKey() + mood) n = (n * 31 + ch.charCodeAt(0)) % 9973;
  return list[n % list.length];
}

function randomLine(kind) {
  const list = LINES[kind];
  return list[Math.floor(Math.random() * list.length)];
}



// ---------- 4. Coins, treats and outfits ----------
// Coins EARNED are worked out from the log (like your XP), so unticking a
// habit takes its coins back. What she SPENDS is saved: the outfits she
// owns and the treats she fed. Coins = earned − spent.
const COINS_BY_TIER = { small: 1, medium: 3, big: 5 };
const ALL_DAILIES_COINS = 5;          // bonus for finishing every daily
const CLOSET_KEY = 'pet-closet';      // { owned: [...], wearing: { head, face, neck } }
const TREATS_KEY = 'pet-treats';      // { "2026-12-08": ['strawberry', ...] }

// Prices: a normal day pays for a treat or two; an outfit piece takes about a week.
const TREATS = [
  { id: 'seeds',      name: 'Sunflower seeds', icon: '🌻', price: 5,  line: 'Crunch crunch crunch! 🌻' },
  { id: 'tea',        name: 'Cup of tea',       icon: teaCupSVG(), price: 6, line: '*sip* …ahh. So cozy with you. ☁️💗', reaction: 'sipping' },
  { id: 'strawberry', name: 'Strawberry',      icon: '🍓', price: 8,  line: 'Strawberry!! My favourite!! 🍓' },
  { id: 'cookie',     name: 'Honey cookie',    icon: '🍪', price: 12, line: '*happy crumbs everywhere* 🍪' },
  { id: 'cake',       name: 'Mini cake',       icon: '🍰', price: 20, line: 'A whole cake?! For ME?! 🥹' },
  { id: 'chocy',      name: 'Lindt ball',      icon: chocoBallSVG(), price: 14, line: 'Chocy!! *melts in my beak* …can I have another? 🤎' },
];

const OUTFITS = [
  { id: 'bow',          slot: 'head', name: 'Pink bow',        icon: '🎀', price: 100 },
  { id: 'beanie',       slot: 'head', name: 'Knit beanie',     icon: '🧶', price: 140 },
  { id: 'flower-crown', slot: 'head', name: 'Flower crown',    icon: '🌸', price: 160 },
  { id: 'top-hat',      slot: 'head', name: 'Tiny top hat',    icon: '🎩', price: 200 },
  { id: 'freckles',     slot: 'face', name: 'Freckles',        icon: '✨', price: 70 },
  { id: 'glasses',      slot: 'face', name: 'Round glasses',   icon: '👓', price: 120 },
  { id: 'heart-shades', slot: 'face', name: 'Heart shades',    icon: '😎', price: 180 },
  { id: 'bowtie',       slot: 'neck', name: 'Bow tie',         icon: '🎗️', price: 100 },
  { id: 'scarf',        slot: 'neck', name: 'Cozy scarf',      icon: '🧣', price: 120 },
  { id: 'pearls',       slot: 'neck', name: 'Pearl necklace',  icon: '🦪', price: 150 },
];
const SLOT_NAMES = { head: 'Head', face: 'Face', neck: 'Neck' };

let closet = JSON.parse(localStorage.getItem(CLOSET_KEY)) || { owned: [], wearing: {} };
let treatsFed = JSON.parse(localStorage.getItem(TREATS_KEY)) || {};

function saveShop() {
  localStorage.setItem(CLOSET_KEY, JSON.stringify(closet));
  localStorage.setItem(TREATS_KEY, JSON.stringify(treatsFed));
}

function coinsEarned() {
  const dailies = habits.filter(h => h.type === 'daily');
  let total = 0;
  for (const day in log) {
    for (const id of log[day]) {
      const habit = allHabits.find(h => h.id === id); // allHabits: deleted ones still count
      if (habit) total += COINS_BY_TIER[habit.tier] || 1;
    }
    if (dailies.length > 0 && dailies.every(h => log[day].includes(h.id))) total += ALL_DAILIES_COINS;
  }
  return total;
}

function coinsSpent() {
  let total = 0;
  for (const id of closet.owned) total += OUTFITS.find(o => o.id === id)?.price || 0;
  for (const day in treatsFed) {
    for (const id of treatsFed[day]) total += TREATS.find(t => t.id === id)?.price || 0;
  }
  return total;
}

// Never show less than 0 (could happen if she unticks a habit after shopping)
function coins() {
  return Math.max(0, coinsEarned() - coinsSpent());
}


// ---------- 4b. The room ----------
// Furniture appears by itself at milestones (total ticks). Like XP and coins,
// nothing is saved: it's worked out from the log every time.
const ROOM_ITEMS = [
  { id: 'lamp',     at: 10,  name: 'a warm lamp' },
  { id: 'plant',    at: 40,  name: 'a little plant on the windowsill' },
  { id: 'shelf',    at: 70,  name: 'a shelf with jars and teacups' },
  { id: 'teapot',   at: 150, name: 'a teapot and a cookie jar' },
  { id: 'portrait', at: 300, name: 'a portrait of you two' },
];

function unlockedRoomItems(count) {
  return ROOM_ITEMS.filter(item => count >= item.at);
}

// The window follows her real clock (not the 4 AM day)
function timeOfDay() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 8)   return 'morning';
  if (hour >= 8 && hour < 17)  return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

// Where the pet sits: the egg and a sleepy bird in the basket-bed,
// a waiting bird under the window, a happy bird on the rug.
function spotFor(mood) {
  if (!mood || mood === 'sleepy') return 'bed';
  if (mood === 'waiting') return 'window';
  return 'rug';
}

// The painted room picture. Set it to null to go back to the drawn (SVG) room.
const ROOM_PICTURE = 'art/room-hut.jpg';

// The layers: room behind, pet in the middle, then light (or the basket front) on top
function roomScene(count, petButton, mood) {
  const time = timeOfDay();
  if (ROOM_PICTURE) {
    // painted room: picture + pet + a see-through "light" layer that tints
    // everything (bird included) for morning, evening and night
    return `
      <div class="room painted time-${time} spot-${spotFor(mood)}">
        <img class="room-back" src="${ROOM_PICTURE}" alt="">
        ${petButton}
        <div class="room-light"></div>
      </div>`;
  }
  const items = unlockedRoomItems(count).map(item => item.id);
  return `
    <div class="room spot-${spotFor(mood)}">
      ${roomBackSVG(items, time)}
      ${petButton}
      ${roomFrontSVG()}
    </div>`;
}

// ---------- 5. Drawing ----------
const SECTION_TITLES = {
  daily: 'Today',
  weekly: 'This week',
  recurring: 'Little chores',
  todo: 'To-dos',
};

function petItem(habit, checked) {
  return `
    <li class="${checked ? 'done' : ''}">
      <label>
        <input type="checkbox" data-id="${habit.id}" ${checked ? 'checked' : ''}>
        ${esc(habit.name)}
      </label>
      <small>${scheduleText(habit)}</small>
    </li>`;
}

function petWeeklyItem(habit) {
  const count = weeklyCount(habit.id);
  let boxes = '';
  for (let i = 0; i < habit.timesPerWeek; i++) {
    boxes += `<input type="checkbox" data-weekly="${habit.id}" ${i < count ? 'checked' : ''}
                     aria-label="${esc(habit.name)} ${i + 1}">`;
  }
  return `
    <li class="${count >= habit.timesPerWeek ? 'done' : ''}">
      <div>
        <span class="name">${esc(habit.name)}</span>
        <div class="sessions">${boxes}</div>
      </div>
      <small>${count} / ${habit.timesPerWeek}</small>
    </li>`;
}

function petCard(title, rows) {
  if (!rows) return '';
  return `<section class="card"><h2>${title}</h2><ul>${rows}</ul></section>`;
}

// The top part: the egg or the bird, with its name, mood and growth
function renderNest() {
  const count = totalDone();
  const stage = stageFor(count);
  const next = nextStageAfter(stage);

  if (stage.id === 'egg') {
    const progress = count / HATCH_AT;
    // the closer to hatching, the more it wiggles (wiggle-1, -2, -3)
    const wiggle = progress >= 0.8 ? 3 : progress >= 0.5 ? 2 : 1;
    return `
      <section class="nest">
        ${coinBadge()}
        <div class="speech">${randomLine('egg')}</div>
        ${roomScene(count, `<button class="pet wiggle-${wiggle}" data-tap="egg" aria-label="Tap the egg">${eggSVG(progress)}</button>`, null)}
        <p>Something is wiggling inside…<br>Do your habits to help it hatch!</p>
        ${growthBar(count, STAGES[0], STAGES[1])}
      </section>`;
  }

  const mood = currentMood();
  const hearts = MOOD_HEARTS[mood];
  return `
    <section class="nest mood-${mood}">
      ${coinBadge()}
      <div class="speech" id="speech">${lineFor(mood)}</div>
      ${roomScene(count, `<button class="pet" data-tap="bird" aria-label="Pet ${esc(petName || 'your bird')}">${birdSVG(stage.id, mood, closet.wearing)}</button>`, mood)}
      <h1 class="pet-name">${esc(petName || '…')}</h1>
      <div class="hearts" aria-label="${hearts} of 5 hearts">${'♥'.repeat(hearts)}<span>${'♥'.repeat(5 - hearts)}</span></div>
      ${next ? growthBar(count, stage, next) : `<small class="growth-text">${stage.label} · something mysterious awaits… ✨ ???</small>`}
      <div class="nest-buttons">
        <button data-open="treats">🍓 Treats</button>
        <button data-open="closet">🎀 Closet</button>
      </div>
    </section>`;
}

function coinBadge() {
  return `<div class="coin-badge" aria-label="${coins()} coins">${coinSVG(22)}<span>${coins()}</span></div>`;
}

function growthBar(count, stage, next) {
  const percent = Math.floor((count - stage.from) / (next.from - stage.from) * 100);
  const label = stage.id === 'egg'
    ? `Hatching: ${count} / ${next.from}`
    : `${stage.label} · ${count - stage.from} / ${next.from - stage.from} to grow`;
  return `
    <div class="growth">
      <small class="growth-text">${label}</small>
      <div class="growth-bar"><div style="width: ${percent}%"></div></div>
    </div>`;
}

let lastStageId = null;
let lastCoins = null;
let lastRoomCount = null;

function render() {
  const count = totalDone();
  const stage = stageFor(count);

  // Just hatched (or hatched but not named yet)? Show the hatching moment.
  if (stage.id !== 'egg' && !petName) {
    showHatching();
  }
  // Grew into a new stage since the last time we drew?
  if (lastStageId && lastStageId !== 'egg' && stage.id !== lastStageId &&
      STAGES.findIndex(s => s.id === stage.id) > STAGES.findIndex(s => s.id === lastStageId)) {
    showToast(`✨ ${petName} grew into a ${stage.label.toLowerCase()}!`);
  }
  lastStageId = stage.id;

  // Something new appeared in the room? (not for the lamp: hatching is surprise enough)
  const roomItems = unlockedRoomItems(count);
  if (!ROOM_PICTURE && lastRoomCount !== null && roomItems.length > lastRoomCount && petName) {
    showToast(`✨ Something new in the kitchen: ${roomItems[roomItems.length - 1].name}!`);
  }
  lastRoomCount = roomItems.length;

  const ofType = type => habits.filter(h => h.type === type);
  const dailies = ofType('daily');
  const doneToday = dailies.filter(h => isDoneToday(h.id)).length;

  const dailyRows  = dailies.map(h => petItem(h, isDoneToday(h.id))).join('');
  const weeklyRows = ofType('weekly').map(petWeeklyItem).join('');
  const choreRows  = ofType('recurring').filter(h => recurringStatus(h).show)
                       .map(h => petItem(h, isDoneToday(h.id))).join('');
  const todoRows   = ofType('todo').filter(h => !lastDone(h.id))
                       .map(h => petItem(h, false)).join('');

  app.innerHTML = `
    ${renderNest()}
    ${petCard(`${SECTION_TITLES.daily} · ${doneToday} / ${dailies.length}`, dailyRows)}
    ${petCard(SECTION_TITLES.weekly, weeklyRows)}
    ${petCard(SECTION_TITLES.recurring, choreRows)}
    ${petCard(SECTION_TITLES.todo, todoRows)}
  `;

  // Earned coins? A little "+3" floats up from the coin badge.
  const now = coins();
  if (lastCoins !== null && now > lastCoins) {
    const pop = document.createElement('span');
    pop.className = 'coin-pop';
    pop.textContent = `+${now - lastCoins}`;
    document.querySelector('.coin-badge').appendChild(pop);
  }
  lastCoins = now;
}


// ---------- 6. The hatching moment ----------
function showHatching() {
  if (document.querySelector('.hatching')) return; // already showing
  const overlay = document.createElement('div');
  overlay.className = 'hatching';
  overlay.innerHTML = `
    <div class="hatching-box">
      <div class="hatching-egg">${eggSVG(1)}</div>
      <div class="hatching-bird">${birdSVG('chick', 'love')}</div>
      <h2>It hatched! 🐣</h2>
      <p>A tiny fluffy bird is looking at you.<br>What will you call it?</p>
      <form class="name-form">
        <input name="name" required maxlength="20" placeholder="Its name…" autocomplete="off">
        <button>That's the name! 💕</button>
      </form>
    </div>`;
  overlay.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const name = event.target.name.value.trim();
    if (!name) return;
    petName = name;
    localStorage.setItem(NAME_KEY, name);
    localStorage.setItem(HATCHED_KEY, todayKey());
    overlay.remove();
    render();
    showToast(`Welcome to the world, ${name}! 🐣`);
  });
  document.body.appendChild(overlay);
}



// ---------- 7. The shop: treats + closet ----------
function openShop(tab) {
  let shop = document.getElementById('shop');
  const alreadyOpen = !!shop;
  const scroll = shop?.querySelector('.shop-panel').scrollTop || 0; // remember where she scrolled to
  if (!shop) {
    shop = document.createElement('div');
    shop.id = 'shop';
    shop.className = 'shop';
    document.body.appendChild(shop);
    shop.addEventListener('click', onShopClick);
  }
  shop.dataset.tab = tab;
  const wallet = coins();
  const stage = stageFor(totalDone());

  let body;
  if (tab === 'treats') {
    body = `
      <p class="shop-hint">Treats are eaten right away. ${esc(petName)} will love it 💕</p>
      <div class="shop-grid">
        ${TREATS.map(t => `
          <div class="shop-item">
            <span class="shop-icon">${t.icon}</span>
            <strong>${t.name}</strong>
            <button data-feed="${t.id}" ${wallet < t.price ? 'disabled' : ''}>Feed · ${t.price} ${coinSVG(14)}</button>
          </div>`).join('')}
      </div>`;
  } else {
    // the closet: a preview of the bird wearing its outfit, then the items per slot
    const slots = Object.keys(SLOT_NAMES).map(slot => `
      <h3>${SLOT_NAMES[slot]}</h3>
      <div class="shop-grid">
        ${OUTFITS.filter(o => o.slot === slot).map(o => {
          const owned = closet.owned.includes(o.id);
          const wearing = closet.wearing[slot] === o.id;
          const button = wearing ? `<button data-wear="${o.id}" class="wearing">Wearing ✓</button>`
                       : owned   ? `<button data-wear="${o.id}">Wear</button>`
                       : `<button data-buy="${o.id}" ${wallet < o.price ? 'disabled' : ''}>${o.price} ${coinSVG(14)}</button>`;
          return `
            <div class="shop-item ${owned ? 'owned' : ''}">
              <span class="shop-icon">${o.icon}</span>
              <strong>${o.name}</strong>
              ${button}
            </div>`;
        }).join('')}
      </div>`).join('');
    body = `
      <div class="closet-preview">${birdSVG(stage.id, 'happy', closet.wearing)}</div>
      ${slots}`;
  }

  shop.innerHTML = `
    <div class="shop-panel ${alreadyOpen ? 'no-slide' : ''}">
      <div class="shop-top">
        <div class="shop-tabs">
          <button data-tab="treats" class="${tab === 'treats' ? 'active' : ''}">🍓 Treats</button>
          <button data-tab="closet" class="${tab === 'closet' ? 'active' : ''}">🎀 Closet</button>
        </div>
        <div class="coin-badge">${coinSVG(22)}<span>${wallet}</span></div>
        <button class="shop-close" data-close aria-label="Close">✕</button>
      </div>
      ${body}
    </div>`;
  shop.querySelector('.shop-panel').scrollTop = scroll;
}

function closeShop() {
  document.getElementById('shop')?.remove();
}

function onShopClick(event) {
  const shop = document.getElementById('shop');
  if (event.target === shop) return closeShop(); // tapped the dark area outside the panel
  const button = event.target.closest('button');
  if (!button) return;

  if ('close' in button.dataset) return closeShop();
  if (button.dataset.tab) return openShop(button.dataset.tab);

  if (button.dataset.feed) {
    const treat = TREATS.find(t => t.id === button.dataset.feed);
    if (coins() < treat.price) return;
    const today = todayKey();
    treatsFed[today] = [...(treatsFed[today] || []), treat.id];
    saveShop();
    closeShop();
    render();
    playTreat(treat);
    return;
  }

  if (button.dataset.buy) {
    const item = OUTFITS.find(o => o.id === button.dataset.buy);
    if (coins() < item.price) return;
    closet.owned.push(item.id);
    closet.wearing[item.slot] = item.id;   // put it on straight away
    saveShop();
    showToast(`New in the closet: ${item.name} ${item.icon}`);
  }

  if (button.dataset.wear) {
    const item = OUTFITS.find(o => o.id === button.dataset.wear);
    // tapping what it's already wearing takes it off
    closet.wearing[item.slot] = closet.wearing[item.slot] === item.id ? null : item.id;
    saveShop();
  }

  render();                      // the bird on the main screen changes too
  openShop(shop.dataset.tab);    // redraw the shop with the new coins / outfit
}

// The treat drops in, the bird munches, hearts fly
function playTreat(treat) {
  const nest = document.querySelector('.nest');
  const pet = nest.querySelector('.pet');
  const food = document.createElement('span');
  food.className = 'treat-drop';
  food.innerHTML = treat.icon;   // innerHTML, because an icon can be an emoji OR a drawing
  pet.appendChild(food);

  setTimeout(() => {
    food.remove();
    const reaction = treat.reaction || 'eating'; // tea gets a slow sip instead of munching
    pet.classList.add(reaction);
    nest.querySelector('.speech').textContent = treat.line;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const heart = document.createElement('span');
        heart.className = 'heart-pop';
        heart.textContent = '💗';
        heart.style.marginLeft = `${(i - 1) * 30}px`;
        pet.appendChild(heart);
        setTimeout(() => heart.remove(), 900);
      }, i * 200);
    }
    setTimeout(() => pet.classList.remove(reaction), 1800);
  }, 700);
}


// ---------- 8. Reacting to taps and ticks ----------
app.addEventListener('change', event => handleTick(event.target));

// Tapping the bird (or egg): a little hop, a heart, and something cute
app.addEventListener('click', event => {
  const opener = event.target.closest('[data-open]');
  if (opener) return openShop(opener.dataset.open);

  const pet = event.target.closest('[data-tap]');
  if (!pet) return;
  pet.classList.remove('hop');
  void pet.offsetWidth;          // trick: forces the browser to restart the animation
  pet.classList.add('hop');

  const heart = document.createElement('span');
  heart.className = 'heart-pop';
  heart.textContent = pet.dataset.tap === 'egg' ? '✨' : '💗';
  pet.appendChild(heart);          // the heart floats up from the pet, wherever it sits in the room
  setTimeout(() => heart.remove(), 900);

  const speech = pet.closest('.nest').querySelector('.speech');
  const onToes = event.target.closest('[data-toes]');
  if (onToes) {
    // 🦶 easter egg: the toes wiggle
    onToes.classList.remove('wiggling');
    void onToes.getBBox();
    onToes.classList.add('wiggling');
    heart.textContent = '🦶';
  }
  // 🥚 easter egg: once in a while, a secret line just for her
  const kind = onToes ? 'toes' : pet.dataset.tap === 'egg' ? 'egg' : 'tap';
  const secret = kind === 'tap' && Math.random() < 0.08;
  if (speech) speech.textContent = secret ? 'Psst… I love you, Toe 💗' : randomLine(kind);
});

render();
setInterval(render, 10 * 60 * 1000); // redraw every 10 minutes, so the sky in the window keeps up with the clock

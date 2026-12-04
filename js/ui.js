/**
 * DOM presentation: screens, HUD, level map, shop, settings and toasts.
 * Game logic stays in Game; this module only reflects it.
 */
import { ADS_COIN_PACK, BOOSTER_ORDER, BOOSTERS, BUNDLES, COLORS, DAILY_REWARDS, ECONOMY, QUESTS, SKINS, THEMES, plural } from './config.js';
import { LEVELS, LEVELS_PER_WORLD, WORLDS, colorsForLevel } from './levels.js';

const $ = (id) => document.getElementById(id);
/** Player names come from the platform: never trust them as markup. */
const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const scoreLabel = (value) => Number(value || 0).toLocaleString('ru-RU');
const starsMarkup = () => `
  <svg class="icon star"><use href="#i-star"></use></svg>
  <svg class="icon star"><use href="#i-star"></use></svg>
  <svg class="icon star"><use href="#i-star"></use></svg>`;

export class UI {
  constructor({ store, onAction }) {
    this.store = store;
    this.onAction = onAction;
    this.screens = [...document.querySelectorAll('.screen')];
    this.currentScreen = 'menu';
    this.backTarget = 'menu';
    this.installOpen = false;
    this.toastTimer = 0;
    this.levelNameTimer = 0;
    /** Rewarded ad button is shown only when the platform reports it usable. */
    this.adsAvailable = false;
    this.adsBusy = false;
    /** One-time rating nudge: the plate under the trophy and its pulse timer. */
    this.ratingHintEl = null;
    this.ratingPulseTimer = 0;
    this.coinsAdAvailable = false;
    this.coinsAdBusy = false;
    /** Level map: show only ten worlds unless the player expands it. */
    this.showAllWorlds = false;

    this.el = {
      gameUi: $('gameUi'),
      hudLevel: $('hudLevel'),
      hudCoins: $('hudCoins'),
      hudCoinChip: $('hudCoinChip'),
      dockShots: $('dockShots'),
      shotsPill: $('shotsPill'),
      progressFill: $('progressFill'),
      boosterBar: $('boosterBar'),
      hudSound: $('btnSound'),
      hudMusic: $('btnMusic'),
      stageLevelName: $('stageLevelName'),
      targetHint: $('targetHint'),
      targetHintText: $('targetHintText'),
      cancelBooster: $('btnCancelBooster'),
      toast: $('toast'),
      levelGrid: $('levelGrid'),
      levelsJump: $('levelsJump'),
      levelsAllWorlds: $('levelsAllWorlds'),
      dailyReward: $('dailyReward'),
      dailyStreak: $('dailyStreak'),
      btnDailyClaim: $('btnDailyClaim'),
      dailyClose: $('dailyClose'),
      completeStars: $('completeStars'),
      completeCoins: $('completeCoins'),
      levelsProgressFill: $('levelsProgressFill'),
      levelsProgressText: $('levelsProgressText'),
      shopList: $('shopList'),
      shopFeature: $('shopFeature'),
      bundleRow: $('bundleRow'),
      themeRow: $('themeRow'),
      skinRow: $('skinRow'),
      questsBadge: $('questsBadge'),
      questDailySub: $('questDailySub'),
      questList: $('questList'),
      ratingList: $('ratingList'),      ratingMe: $('ratingMe'),
      ratingNote: $('ratingNote'),
      btnRating: $('btnRating'),
      btnRatingLogin: $('btnRatingLogin'),
      btnClaimDaily: $('btnClaimDaily'),
      btnClaimAll: $('btnClaimAll'),
      dailyGift: $('dailyGift'),
      dailyGiftBadge: $('dailyGiftBadge'),
      btnContinueCoins: $('btnContinueCoins'),
      continueCost: $('continueCost'),
      menuStars: $('menuStars'),
      menuStarsWrap: $('menuStarsWrap'),
      menuStarsDot: $('menuStarsDot'),
      playSub: $('playSub'),
      installHint: $('installHint'),
      installScreen: document.querySelector('[data-screen="install"]'),
      winStars: $('winStars'),
      winHint: $('winHint'),
      winScore: $('winScore'),
      winCoins: $('winCoins'),
      winShots: $('winShots'),
      btnDoubleWin: $('btnDoubleWin'),
      btnNextLevel: $('btnNextLevel'),
      loseTitle: $('loseTitle'),
      loseText: $('loseText'),
      loseScore: $('loseScore'),
      loseCoins: $('loseCoins'),
      loseLeft: $('loseLeft'),
      pauseShots: $('pauseShots'),
      toggleSound: $('toggleSound'),
      toggleMusic: $('toggleMusic'),
      toggleMotion: $('toggleMotion'),
      toggleFullscreen: $('toggleFullscreen'),
      fullscreenRow: $('fullscreenRow'),
      statLevels: $('statLevels'),
      statStars: $('statStars'),
      statStreak: $('statStreak'),
      statCoins: $('statCoins'),
      confirmReset: $('confirmReset'),
      offlineStatus: $('offlineStatus'),
      offlineGate: $('offlineGate'),
      btnOfflineRetry: $('btnOfflineRetry'),
      shopCoinsAd: $('shopCoinsAd'),
      coinsShop: $('coinsShop'),
      coinsRow: $('coinsRow'),
      coinsNote: $('coinsNote'),
      btnRemoveAds: $('btnRemoveAds'),
      adBanner: $('adBanner'),
      gameBanner: $('gameBanner'),
      btnContinueAd: $('btnContinueAd'),
    };

    this.bind();
    this.renderAll();
    this.initThemedMenu();
    this.bindThemedExtras();
    this.applySettings();
    this.updateInstallHint();
    this.showScreen('menu');
  }

  /** Themed menu: a foreground reef scene built from the design package art. */
  initThemedMenu() {
    const design = window.__DESIGN__;
    const scene = document.getElementById('oceanMenuScene');
    if (!scene || !design) return;
    const art = design.art?.characters || {};
    const mascots = [
      ['blue', 'ocean-mascot--fish'],
      ['red', 'ocean-mascot--crab'],
      ['green', 'ocean-mascot--turtle'],
    ]
      .filter(([key]) => art[key])
      .map(([key, cls]) => `<img class="ocean-mascot ${cls}" src="${escapeHtml(art[key])}" alt="">`)
      .join('');
    scene.innerHTML = `${mascots}
      <svg class="ocean-menu-reef" viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 206 Q70 190 140 204 T280 200 T400 207 L400 240 L0 240Z" fill="#0a3346" opacity=".82"/>
        <g opacity=".92">
          <path d="M36 214 C20 180 24 150 44 134 C50 160 45 184 60 213Z" fill="#ff7f9f"/>
          <path d="M60 214 C52 186 58 162 74 150 C78 172 72 192 82 214Z" fill="#ff9fbb"/>
          <path d="M300 214 C288 182 294 154 312 140 C316 164 310 186 324 214Z" fill="#d68cff"/>
          <path d="M324 214 C318 190 324 170 340 158 C344 178 338 194 346 214Z" fill="#b06bff"/>
        </g>
        <g fill="none" stroke="#2f8f7f" stroke-width="5" stroke-linecap="round" opacity=".75">
          <path d="M250 214 C240 184 256 160 246 136"/>
          <path d="M262 214 C258 192 270 176 264 158"/>
          <path d="M112 214 C104 194 114 178 108 162"/>
        </g>
        <g fill="rgba(255,255,255,.3)">
          <circle cx="82" cy="88" r="4"/><circle cx="300" cy="64" r="3"/>
          <circle cx="344" cy="104" r="5"/><circle cx="206" cy="46" r="2.5"/>
          <circle cx="150" cy="118" r="2"/>
        </g>
      </svg>`;
  }

  /** Listeners that exist only in a design package build. */
  bindThemedExtras() {
    if (!window.__DESIGN__) return;
    this.el.levelsJump?.addEventListener('click', () => this.scrollLevelsToCurrent(true));
    this.el.dailyClose?.addEventListener('click', () => this.showScreen('menu'));
    if (this.el.btnDailyClaim) {
      this.el.btnDailyClaim.addEventListener('click', () => {
        // The delegated claimDaily action runs first; close the award afterwards.
        setTimeout(() => {
          if (this.currentScreen === 'daily') this.showScreen('menu');
        }, 650);
      });
    }
    if (this.el.dailyGift) {
      // Capture before main.js' direct gift listener: in the themed build the
      // gift opens the sea-award sheet, the sheet itself claims the bonus.
      this.el.dailyGift.addEventListener(
        'click',
        (event) => {
          if (!this.openDaily()) return;
          event.preventDefault();
          event.stopImmediatePropagation();
        },
        true,
      );
    }
  }

  /** Opens the themed daily award sheet when today's bonus is still waiting. */
  openDaily() {
    const sheet = document.querySelector('[data-screen="daily"]');
    if (!sheet) return false;
    const index = this.store.dailyRewardIndex();
    if (index === null) return false;
    if (this.el.dailyReward) this.el.dailyReward.textContent = String(DAILY_REWARDS[index]);
    if (this.el.dailyStreak) {
      this.el.dailyStreak.textContent = String(Math.min(7, (this.store.state.daily.streak || 0) + 1));
    }
    this.showScreen('daily');
    return true;
  }

  bind() {
    document.addEventListener('click', (event) => {
      if (event.target.closest('#installHintClose')) {
        event.preventDefault();
        event.stopPropagation();
        this.dismissInstallHint();
        return;
      }
      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;
      event.preventDefault();
      this.onAction(actionEl.dataset.action, { ...actionEl.dataset }, actionEl);
    });

    document.addEventListener('contextmenu', (event) => {
      if (event.target.closest('#game') || event.target.closest('.screen')) {
        event.preventDefault();
      }
    });

    // Keep the game surface from being zoomed by a double tap on iOS.
    let lastTouch = 0;
    document.addEventListener(
      'touchend',
      (event) => {
        const now = Date.now();
        if (now - lastTouch < 280 && event.target.closest('#game')) event.preventDefault();
        lastTouch = now;
      },
      { passive: false },
    );

    window.addEventListener('resize', () => this.updateInstallHint());
  }

  /* ------------------------------------------------------------- screens */

  showScreen(name) {
    this.currentScreen = name;
    for (const screen of this.screens) {
      screen.classList.toggle('is-active', screen.dataset.screen === name);
    }
    this.installOpen = false;
    this.el.installScreen?.classList.remove('is-active');
    this.hideConfirm();
    document.body.dataset.screen = name || 'game';
    document.body.classList.toggle('mode-menu', ['menu', 'levels', 'shop', 'settings'].includes(name));
  }

  showInstall() {
    if (!this.el.installScreen) return;
    this.installOpen = true;
    this.el.installScreen.classList.add('is-active');
    document.body.dataset.screen = 'install';
  }

  closeInstall() {
    this.installOpen = false;
    this.el.installScreen?.classList.remove('is-active');
    document.body.dataset.screen = this.currentScreen || 'menu';
  }

  hideConfirm() {
    this.el.confirmReset.hidden = true;
  }

  showConfirm() {
    this.el.confirmReset.hidden = false;
  }

  isMetaScreen() {
    return ['menu', 'levels', 'shop', 'settings'].includes(this.currentScreen);
  }

  /* --------------------------------------------------------------- toast */

  toast(text, duration = 2000) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = text;
    this.el.toast.classList.add('is-show');
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('is-show'), duration);
  }

  flashLevelName(name) {
    clearTimeout(this.levelNameTimer);
    this.el.stageLevelName.textContent = name;
    this.el.stageLevelName.classList.add('is-show');
    this.levelNameTimer = setTimeout(() => {
      this.el.stageLevelName.classList.remove('is-show');
    }, 1900);
  }

  /* --------------------------------------------------------------- coins */

  setCoins(value, { bump = true } = {}) {
    const text = Number(value).toLocaleString('ru-RU');
    this.el.hudCoins.textContent = text;
    document.querySelectorAll('.js-coins').forEach((node) => {
      node.textContent = text;
    });
    if (bump) {
      this.el.hudCoinChip.classList.remove('is-bump');
      // restart the CSS animation
      void this.el.hudCoinChip.offsetWidth;
      this.el.hudCoinChip.classList.add('is-bump');
    }
    this.updateQuestBadge();
  }

  /* ---------------------------------------------------------------- menu */

  renderAll() {
    this.setCoins(this.store.coins, { bump: false });
    this.renderMenu();
    this.renderLevels();
    this.renderShop();
    this.renderQuests();
    this.renderGift();
    this.applyTheme();
    this.applySettings();
  }

  /* --------------------------------------------------------- cosmetics */

  /** Paints the chosen field theme through a CSS variable. */
  applyTheme() {
    const theme = this.store.theme;
    document.documentElement.style.setProperty('--stage-bg', theme.bg);
    document.documentElement.style.setProperty('--stage-accent', theme.accent);
  }

  /* ------------------------------------------------------------ quests */

  updateQuestBadge() {
    if (!this.el.questsBadge) return;
    let ready = 0;
    if (this.store.dailyRewardIndex() !== null) ready += 1;
    for (const quest of QUESTS) {
      if (!this.store.questClaimed(quest.id) && this.store.questProgressOf(quest) >= quest.target) {
        ready += 1;
      }
    }
    this.el.questsBadge.hidden = ready === 0;
    this.el.questsBadge.textContent = String(ready);
  }

  renderQuests() {
    if (!this.el.questList) return;
    const index = this.store.dailyRewardIndex();
    const streak = this.store.dailyStreak();
    const reward = index === null ? DAILY_REWARDS[Math.min(streak, DAILY_REWARDS.length - 1)] : DAILY_REWARDS[index];
    const dayLabel = index === null ? 'получено сегодня' : `день ${(streak % DAILY_REWARDS.length) + 1} · +${reward} монет`;
    this.el.questDailySub.textContent = index === null ? `Серия: ${streak} дн. · приходите завтра` : dayLabel;
    if (this.el.btnClaimDaily) {
      this.el.btnClaimDaily.disabled = index === null;
      this.el.btnClaimDaily.textContent = index === null ? 'Получено' : 'Забрать';
    }

    this.el.questList.innerHTML = QUESTS.map((quest) => {
      const progress = Math.min(quest.target, this.store.questProgressOf(quest));
      const claimed = this.store.questClaimed(quest.id);
      const done = progress >= quest.target;
      const percent = Math.round((progress / quest.target) * 100);
      const button = claimed
        ? '<span class="quest__done">Получено</span>'
        : `<button class="btn btn--gold btn--sm" data-action="claimQuest" data-quest="${quest.id}" type="button" ${done ? '' : 'disabled'}>+${quest.reward}</button>`;
      return `
        <article class="quest${done ? ' is-done' : ''}${claimed ? ' is-claimed' : ''}">
          <div class="quest__head"><b>${quest.title}</b><small>${progress} из ${quest.target}</small></div>
          <div class="quest__bar"><i style="width:${percent}%"></i></div>
          ${button}
        </article>`;
    }).join('');

    let claimable = 0;
    const dailyIndex = this.store.dailyRewardIndex();
    if (dailyIndex !== null) claimable += DAILY_REWARDS[dailyIndex];
    for (const quest of QUESTS) {
      if (this.store.questClaimed(quest.id)) continue;
      if (this.store.questProgressOf(quest) >= quest.target) claimable += quest.reward;
    }
    if (this.el.btnClaimAll) {
      this.el.btnClaimAll.hidden = claimable === 0;
      this.el.btnClaimAll.textContent = `Забрать всё · ${claimable}`;
    }
    this.renderGift();

    this.updateQuestBadge();
  }

  /** Gift button in the menu header: golden with a dot while a bonus is waiting. */
  renderGift() {
    if (!this.el.dailyGift) return;
    const available = this.store.dailyRewardIndex() !== null;
    this.el.dailyGift.classList.toggle('is-ready', available);
    if (this.el.dailyGiftBadge) this.el.dailyGiftBadge.hidden = !available;
  }

  /** Player progress summary on the settings screen. */
  renderStats() {
    if (!this.el.statLevels) return;
    let stars = 0;
    let done = 0;
    for (const level of LEVELS) {
      const record = this.store.getLevelRecord(level.id);
      stars += record.stars;
      if (record.stars > 0) done += 1;
    }
    this.el.statLevels.textContent = String(done);
    this.el.statStars.textContent = String(stars);
    this.el.statStreak.textContent = `${this.store.dailyStreak()} дн.`;
    this.el.statCoins.textContent = String(this.store.coins);
  }

  /* --------------------------------------------------------- shop extras */

  renderShopExtras() {
    const themed = Boolean(window.__DESIGN__);
    const bestBundle = BUNDLES.reduce((best, bundle) => {
      const booster = BOOSTERS[bundle.booster];
      const save = booster.price * bundle.count - bundle.price;
      const share = save / (booster.price * bundle.count);
      if (!best || share > best.share) return { bundle, save, share };
      return best;
    }, null);

    // Themed storefront: one featured "best value" bundle above the catalogue,
    // the pattern casual top-grossing shops use to make the main offer obvious.
    if (this.el.shopFeature) {
      if (!themed || !bestBundle) {
        this.el.shopFeature.hidden = true;
        this.el.shopFeature.innerHTML = '';
      } else {
        const { bundle, save, share } = bestBundle;
        const booster = BOOSTERS[bundle.booster];
        const full = booster.price * bundle.count;
        const percent = Math.max(1, Math.round(share * 100));
        const short = Math.max(0, bundle.price - this.store.coins);
        this.el.shopFeature.hidden = false;
        this.el.shopFeature.innerHTML = `
          <span class="shop-feature__flag">Лучший выбор</span>
          <div class="shop-feature__art" style="--accent:${booster.color}">
            <span class="shop-feature__bubble shop-feature__bubble--a" aria-hidden="true"></span>
            <span class="shop-feature__bubble shop-feature__bubble--b" aria-hidden="true"></span>
            <span class="shop-feature__main" aria-hidden="true">
              <svg class="icon"><use href="#i-${bundle.booster}"></use></svg>
            </span>
          </div>
          <div class="shop-feature__text">
            <small>Набор с выгодой · ${bundle.count} в наборе</small>
            <b>${bundle.count} × ${booster.name}</b>
            <span class="shop-feature__prices"><s>${full}</s><em>${bundle.price}</em><i>−${percent}%</i></span>
            <span class="shop-feature__hint${short > 0 ? ' is-short' : ''}">
              ${short > 0 ? `Не хватает ${short} ${plural(short, 'монета', 'монеты', 'монет')}` : `Экономия ${save} ${plural(save, 'монета', 'монеты', 'монет')} · ${Math.round(bundle.price / bundle.count)} за штуку`}
            </span>
          </div>
          <button class="shop-feature__buy" type="button" data-action="buyBundle" data-bundle="${bundle.id}"
            aria-label="Забрать набор «${bundle.count} × ${booster.name}» за ${bundle.price} монет">
            <span class="shop-feature__btnprice"><svg class="icon"><use href="#i-coin"></use></svg>${bundle.price}</span>
            <span class="shop-feature__btnlabel">Забрать набор</span>
          </button>`;
      }
    }

    if (this.el.bundleRow) {
      this.el.bundleRow.innerHTML = BUNDLES.map((bundle) => {
        const booster = BOOSTERS[bundle.booster];
        const full = booster.price * bundle.count;
        const save = full - bundle.price;
        const percent = Math.max(1, Math.round((save / full) * 100));
        const isBest = Boolean(bestBundle) && bestBundle.bundle.id === bundle.id;
        const flag = themed && isBest ? '<span class="bundle__flag">Лучший выбор</span>' : '';
        return `
          <button class="bundle${themed && isBest ? ' is-best' : ''}" data-action="buyBundle" data-bundle="${bundle.id}" type="button">
            ${flag}
            <span class="bundle__icon"${themed ? ` style="color:${booster.color}"` : ''}><svg class="icon"><use href="#i-${bundle.booster === 'lightning' ? 'lightning' : bundle.booster}"></use></svg></span>
            <span class="bundle__text"><b>${bundle.count} × ${booster.name}</b><small>выгода ${save} монет</small></span>
            <span class="bundle__price">
              ${themed ? `<s class="bundle__old">${full}</s>` : ''}
              <svg class="icon"><use href="#i-coin"></use></svg>${bundle.price}
              ${themed ? `<span class="bundle__off">−${percent}%</span>` : ''}
            </span>
          </button>`;
      }).join('');
    }

    const cosmeticRow = (row, list, kind) => {
      if (!row) return;
      row.innerHTML = list.map((item) => {
        const owned = this.store.ownsCosmetic(kind, item.id);
        const active = kind === 'theme'
          ? this.store.state.cosmetics.theme === item.id
          : this.store.state.cosmetics.skin === item.id;
        const label = active ? 'Выбрано' : owned ? 'Выбрать' : `${item.price}`;
        return `
          <button class="cosmetic${active ? ' is-active' : ''}${owned ? ' is-owned' : ''}"
            data-action="cosmetic" data-kind="${kind}" data-id="${item.id}" type="button"
            ${kind === 'theme' ? `style="--swatch:${item.bg}"` : `style="--swatch:${item.color}"`}>
            <span class="cosmetic__swatch"></span>
            <b>${item.name}</b>
            <small>${label}${active || owned ? '' : ' монет'}</small>
          </button>`;
      }).join('');
    };
    cosmeticRow(this.el.themeRow, THEMES, 'theme');
    cosmeticRow(this.el.skinRow, SKINS, 'skin');
  }

  setContinueCoinsVisible(visible) {
    if (!this.el.btnContinueCoins) return;
    this.el.btnContinueCoins.hidden = !visible;
    if (this.el.continueCost) this.el.continueCost.textContent = String(ECONOMY.continueCost);
  }

  renderMenu() {
    let stars = 0;
    let completed = 0;
    for (const level of LEVELS) {
      const rec = this.store.getLevelRecord(level.id);
      stars += rec.stars;
      if (rec.stars > 0) completed += 1;
    }
    this.el.menuStars.textContent = String(stars);
    this.el.menuStarsWrap.hidden = stars === 0;
    this.el.menuStarsDot.hidden = stars === 0;
    const unlocked = this.store.unlocked;
    const allDone = completed >= LEVELS.length;
    const label = allDone
      ? 'Все уровни пройдены'
      : unlocked <= 1 && stars === 0
        ? 'Начать игру'
        : `Продолжить · уровень ${unlocked}`;
    this.el.playSub.textContent = window.__DESIGN__
      ? (allDone ? 'Все уровни пройдены' : `Уровень ${unlocked}`)
      : label;
    this.renderGift();
  }

  renderLevels() {
    const currentLevel = Math.min(LEVELS.length, this.store.unlocked);
    const currentWorld = Math.floor((currentLevel - 1) / LEVELS_PER_WORLD);
    // The map shows a window of ten worlds: the player's current block plus the
    // next one as a dimmed teaser. Older worlds stay reachable through the
    // "show all" toggle.
    const VISIBLE_WORLDS = 10;
    const firstWorld = this.showAllWorlds
      ? 0
      : Math.max(0, currentWorld - (VISIBLE_WORLDS - 1));
    const lastWorld = this.showAllWorlds
      ? WORLDS.length - 1
      : Math.min(WORLDS.length - 1, currentWorld + 1);
    if (window.__DESIGN__) {
      this.renderLevelsPath(currentLevel, currentWorld, firstWorld, lastWorld);
      return;
    }
    const worlds = [];
    let completed = 0;

    for (let w = 0; w < WORLDS.length; w += 1) {
      const start = w * LEVELS_PER_WORLD + 1;
      if (start > LEVELS.length) break;
      const end = Math.min(LEVELS.length, start + LEVELS_PER_WORLD - 1);
      let worldDone = 0;
      let worldStars = 0;
      const tiles = [];

      for (let id = start; id <= end; id += 1) {
        const rec = this.store.getLevelRecord(id);
        if (rec.stars > 0) {
          worldDone += 1;
          completed += 1;
        }
        worldStars += rec.stars;
      }
      this.worldProgress = this.worldProgress || [];
      this.worldProgress[w] = { done: worldDone, stars: worldStars, total: end - start + 1 };

      if (w < firstWorld || w > lastWorld) continue;

      const world = WORLDS[w];
      const isPreview = w > currentWorld;
      for (let id = start; id <= end; id += 1) {
        const level = LEVELS[id - 1];
        const unlocked = id <= this.store.unlocked;
        const rec = this.store.getLevelRecord(id);
        const classes = ['level-tile'];
        if (!unlocked) classes.push('is-locked');
        if (rec.stars > 0) classes.push('is-done');
        if (id === currentLevel && unlocked) classes.push('is-current');
        tiles.push(`
          <button class="${classes.join(' ')}" type="button"
            style="--tile-glow:${world.glow};--tile-tint:${world.tint}"
            data-action="${unlocked ? 'level' : 'lockedLevel'}" data-level="${id}"
            ${unlocked ? '' : 'aria-disabled="true"'}
            aria-label="Уровень ${id}. ${level.name}. ${rec.stars} из 3 звёзд${unlocked ? '' : '. Закрыт'}">
            ${unlocked ? '' : '<svg class="icon lock-chip"><use href="#i-lock"></use></svg>'}
            <b>${id}</b>
            ${rec.stars > 0 ? `<div class="stars" data-stars="${rec.stars}" aria-hidden="true">${starsMarkup()}</div>` : ''}
            <small>${unlocked ? (rec.stars > 0 ? 'пройден' : 'играть') : 'закрыт'}</small>
          </button>`);
      }

      const worldUnlocked = start <= this.store.unlocked;
      const isCurrentWorld = currentLevel >= start && currentLevel <= end;
      const previewTiles = Array.from({ length: end - start + 1 }, () => '<span class="level-tile level-tile--dim" aria-hidden="true">?</span>').join('');
      worlds.push(`
        <section class="level-world${worldUnlocked ? '' : ' is-locked'}${isCurrentWorld ? ' is-current' : ''}${isPreview ? ' is-preview' : ''}"
          style="--world-tint:${world.tint};--world-glow:${world.glow};--world-progress:${Math.round((worldDone / (end - start + 1)) * 100)}%;--world-index:${w + 1}">
          <header class="level-world__head">
            <span class="level-world__emoji" aria-hidden="true">
              <svg class="icon"><use href="#${world.icon}"></use></svg>
            </span>
            <div class="level-world__title">
              <h3>${world.name}</h3>
              <small>${isPreview ? 'откроется после текущего мира' : `${worldDone} из ${end - start + 1} · ★ ${worldStars}`}</small>
              <span class="world-palette" aria-label="Цветов на поле: ${colorsForLevel(start)}">
                ${COLORS.map((color, i) => `<i class="${i < colorsForLevel(start) ? 'is-on' : ''}" style="--dot:${color.base}"></i>`).join('')}
              </span>
            </div>
            ${worldUnlocked && !isPreview ? '' : '<span class="level-world__lock"><svg class="icon"><use href="#i-lock"></use></svg></span>'}
          </header>
          <div class="level-world__grid">${isPreview ? previewTiles : tiles.join('')}</div>
        </section>`);
    }

    const moreLabel = this.showAllWorlds ? 'Свернуть до 10 миров' : 'Показать все миры';
    const more = WORLDS.length > VISIBLE_WORLDS
      ? `<button class="level-more" type="button" data-action="toggleAllWorlds">${moreLabel}</button>`
      : '';
    this.el.levelGrid.innerHTML = `${more}${worlds.join('')}`;
    const percent = Math.round((completed / LEVELS.length) * 100);
    this.el.levelsProgressFill.style.width = `${percent}%`;
    this.el.levelsProgressText.textContent = `${completed} из ${LEVELS.length} уровней`;

    // Open the map at the first uncompleted level once the screen is visible.
    requestAnimationFrame(() => this.scrollLevelsToCurrent());
  }

  /**
   * Themed level map: one long S-shaped trail instead of world grids.
   * Ten nodes per world alternate left/right around a dashed path; future
   * worlds are gates at the end of the trail.
   */
  renderLevelsPath(currentLevel, currentWorld, firstWorld, lastWorld) {
    const art = window.__DESIGN__?.art?.characters || {};
    const mascot = art.green || art.blue || art.red || '';
    const completedByWorld = [];
    let completed = 0;

    for (let w = 0; w < WORLDS.length; w += 1) {
      const start = w * LEVELS_PER_WORLD + 1;
      if (start > LEVELS.length) break;
      const end = Math.min(LEVELS.length, start + LEVELS_PER_WORLD - 1);
      let done = 0;
      let stars = 0;
      for (let id = start; id <= end; id += 1) {
        const rec = this.store.getLevelRecord(id);
        if (rec.stars > 0) {
          done += 1;
          completed += 1;
        }
        stars += rec.stars;
      }
      completedByWorld[w] = { done, stars, total: end - start + 1 };
    }
    this.worldProgress = completedByWorld;

    const sections = [];
    for (let w = firstWorld; w <= lastWorld; w += 1) {
      const start = w * LEVELS_PER_WORLD + 1;
      if (start > LEVELS.length) break;
      const end = Math.min(LEVELS.length, start + LEVELS_PER_WORLD - 1);
      const world = WORLDS[w];
      const stats = completedByWorld[w];
      const isPreview = w > currentWorld;
      const isCurrentWorld = currentLevel >= start && currentLevel <= end;
      const palette = `<span class="map-gate__palette" aria-hidden="true">${COLORS.map((color, i) => `<i class="${i < colorsForLevel(start) ? 'is-on' : ''}" style="--dot:${color.base}"></i>`).join('')}</span>`;
      const gateClass = `map-gate${isPreview ? ' is-preview' : ''}${isCurrentWorld ? ' is-current' : ''}`;
      const gate = `
        <header class="${gateClass}">
          <span class="map-gate__medal" aria-hidden="true">
            <svg class="icon"><use href="#${world.icon}"></use></svg>
          </span>
          <span class="map-gate__plate">
            <small>МИР ${w + 1}</small>
            <b>${world.name}</b>
            <em>${isPreview ? `${stats.total} уровней · откроется после победы` : `${stats.done} из ${stats.total} · ★ ${stats.stars}`}</em>
            ${palette}
          </span>
          ${isPreview ? '<i class="map-gate__lock"><svg class="icon"><use href="#i-lock"></use></svg></i>' : ''}
          ${isCurrentWorld && !isPreview ? '<i class="map-gate__flag">ВЫ ЗДЕСЬ</i>' : ''}
        </header>`;

      if (isPreview) {
        sections.push(`<section class="map-world map-world--gate" style="--world-glow:${world.glow};--world-tint:${world.tint}">${gate}</section>`);
        continue;
      }

      const total = end - start + 1;
      const points = Array.from({ length: total }, (_, i) => ({
        x: i % 2 === 0 ? 27 : 73,
        y: ((i + 0.5) / total) * 100,
      }));
      let d = `M ${points[0].x} ${points[0].y.toFixed(2)}`;
      for (let i = 1; i < points.length; i += 1) {
        const a = points[i - 1];
        const b = points[i];
        const middle = ((a.y + b.y) / 2).toFixed(2);
        d += ` C ${a.x} ${middle} ${b.x} ${middle} ${b.x} ${b.y.toFixed(2)}`;
      }

      const steps = [];
      for (let id = start; id <= end; id += 1) {
        const index = id - start;
        const side = index % 2 === 0 ? 'left' : 'right';
        const level = LEVELS[id - 1];
        const unlocked = id <= this.store.unlocked;
        const rec = this.store.getLevelRecord(id);
        const classes = ['level-node'];
        if (rec.stars > 0) classes.push('is-done');
        if (!unlocked) classes.push('is-locked');
        if (id === currentLevel && unlocked) classes.push('is-current');
        const stars = rec.stars > 0
          ? `<span class="stars" data-stars="${rec.stars}" aria-hidden="true">${starsMarkup()}</span>`
          : '';
        const current = id === currentLevel && unlocked;
        steps.push(`
          <div class="map-step map-step--${side}">
            <button class="${classes.join(' ')}" type="button"
              data-action="${unlocked ? 'level' : 'lockedLevel'}" data-level="${id}"
              ${unlocked ? '' : 'aria-disabled="true"'}
              aria-label="Уровень ${id}. ${level.name}. ${rec.stars} из 3 звёзд${unlocked ? '' : '. Закрыт'}">
              <b>${id}</b>
              ${stars}
              ${current ? '<span class="level-node__cta">Играть</span>' : ''}
              ${unlocked ? '' : '<svg class="icon level-node__lock" aria-hidden="true"><use href="#i-lock"></use></svg>'}
            </button>
            ${current && mascot ? `<img class="level-node__mascot" src="${escapeHtml(mascot)}" alt="">` : ''}
          </div>`);
      }

      sections.push(`
        <section class="map-world${isCurrentWorld ? ' is-current' : ''}" style="--world-glow:${world.glow};--world-tint:${world.tint}">
          ${gate}
          <div class="map-path" style="--nodes:${total}">
            <svg class="map-path__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="${d}" fill="none" stroke="rgba(160,245,255,.18)" stroke-width="10" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
              <path d="${d}" fill="none" stroke="rgba(205,250,255,.62)" stroke-width="3" stroke-dasharray="1 11" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
            </svg>
            ${steps.join('')}
          </div>
        </section>`);
    }

    this.el.levelGrid.innerHTML = sections.join('');
    const percent = Math.round((completed / LEVELS.length) * 100);
    this.el.levelsProgressFill.style.width = `${percent}%`;
    this.el.levelsProgressText.textContent = `${completed} из ${LEVELS.length} уровней`;
    this.el.levelsAllWorlds?.classList.toggle('is-active', this.showAllWorlds);
    requestAnimationFrame(() => this.scrollLevelsToCurrent());
  }

  scrollLevelsToCurrent(smooth = false) {
    const grid = this.el.levelGrid;
    if (!grid || !grid.clientHeight) return;
    const current = grid.querySelector('.level-tile.is-current, .level-node.is-current');
    if (!current) {
      grid.scrollTop = 0;
      return;
    }
    const gridRect = grid.getBoundingClientRect();
    const tileRect = current.getBoundingClientRect();
    let top = grid.scrollTop + tileRect.top - gridRect.top - (gridRect.height - tileRect.height) / 2;
    // On the trail, prefer the world gate over centring when the current node
    // is close enough to the top of its world: the gate names the zone.
    if (current.classList.contains('level-node')) {
      const world = current.closest('.map-world');
      if (world) {
        const worldRect = world.getBoundingClientRect();
        const localTop = tileRect.top - worldRect.top;
        if (localTop < gridRect.height - 160) {
          top = grid.scrollTop + worldRect.top - gridRect.top - 8;
        }
      }
    }
    top = Math.max(0, top);
    if (smooth) grid.scrollTo({ top, behavior: 'smooth' });
    else grid.scrollTop = top;
  }

  toggleAllWorlds() {
    this.showAllWorlds = !this.showAllWorlds;
    this.renderLevels();
  }

  renderShop() {
    const ads = this.adsAvailable;
    const items = BOOSTER_ORDER.map((id) => {
      const booster = BOOSTERS[id];
      const owned = this.store.boosterCount(id);
      const affordable = this.store.coins >= booster.price;
      const missing = Math.max(0, booster.price - this.store.coins);
      const busy = this.adsBusy ? 'disabled' : '';
      const adButton = ads
        ? `<button class="shop-ad" type="button" data-action="buyAd" data-booster="${id}"
             aria-label="Получить «${booster.name}» за просмотр рекламы" ${busy}>
             <svg class="icon"><use href="#i-play"></use></svg><span>реклама<br><b>+1</b></span>
           </button>`
        : '';
      return `
        <article class="shop-item">
          <div class="shop-item__icon" style="color:${booster.color}">
            <svg class="icon"><use href="#i-${id}"></use></svg>
          </div>
          <div class="shop-item__body">
            <b>${booster.name}${owned ? `<em>${owned} шт.</em>` : ''}</b>
            <p>${booster.desc}</p>
            ${missing > 0 ? `<p class="shop-item__short">Не хватает ${missing} ${plural(missing, 'монета', 'монеты', 'монет')}</p>` : ''}
          </div>
          <div class="shop-item__actions">
            <button class="shop-buy" type="button" data-action="buy" data-booster="${id}"
              aria-label="Купить ${booster.name} за ${booster.price} монет"
              ${affordable && !this.adsBusy ? '' : 'disabled'}>
              <svg class="icon"><use href="#i-coin"></use></svg>${booster.price}
            </button>
            ${adButton}
          </div>
        </article>`;
    });
    this.el.shopList.innerHTML = items.join('');
    this.renderShopExtras();
  }

  /** Called by the controller when the platform reports ad availability. */
  setAdsAvailable(value) {
    const next = Boolean(value);
    if (next === this.adsAvailable) return;
    this.adsAvailable = next;
    if (this.currentScreen === 'shop') this.renderShop();
  }

  /** "+N монет за рекламу" row in the shop (store builds only). */
  setCoinsAdAvailable(value) {
    this.coinsAdAvailable = Boolean(value);
    const amount = $('shopCoinsAdAmount');
    if (amount) amount.textContent = `+${ADS_COIN_PACK} монет`;
    if (this.el.shopCoinsAd) this.el.shopCoinsAd.hidden = !this.coinsAdAvailable;
  }

  setCoinsAdBusy(value) {
    if (!this.el.shopCoinsAd) return;
    this.el.shopCoinsAd.disabled = Boolean(value);
  }

  showOffline() {
    if (!this.el.offlineGate) return;
    this.el.offlineGate.hidden = false;
  }

  hideOffline() {
    if (!this.el.offlineGate) return;
    this.el.offlineGate.hidden = true;
  }

  /* ----------------------------------------------------------- coin shop */

  /** Coin packs and the "remove ads" product, prices from the store bridge. */
  renderCoinShop({ packs = [], hasRemoveAds = false, removeAdsPrice = '', action = 'buyCoinsPack' } = {}) {
    if (!this.el.coinsRow || !this.el.coinsShop) return;
    this.el.coinsShop.hidden = packs.length === 0;
    this.el.coinsRow.innerHTML = packs
      .map(
        (pack) => `<button class="coin-pack" type="button" data-action="${action}" data-product="${pack.id}">
          <b>${pack.coins} шт</b><small>${pack.price}</small>
        </button>`,
      )
      .join('');
    const showRemove = !hasRemoveAds && Boolean(removeAdsPrice);
    this.el.btnRemoveAds.hidden = !showRemove;
    this.el.btnRemoveAds.textContent = showRemove ? `Убрать рекламу · ${removeAdsPrice}` : '';
    this.el.btnRemoveAds.dataset.action = 'buyRemoveAds';
  }

  /** Dims purchase buttons while a payment is being processed. */
  setShopBusy(busy) {
    const row = this.el.coinsRow;
    if (row) row.classList.toggle('is-busy', Boolean(busy));
    if (this.el.btnRemoveAds) this.el.btnRemoveAds.classList.toggle('is-busy', Boolean(busy));
    // Dimming alone leaves buttons tappable: a second tap mid-payment used to
    // answer "предыдущий платёж ещё обрабатывается" and feel like a failure.
    this.el.coinsShop?.querySelectorAll('button').forEach((button) => {
      button.disabled = Boolean(busy);
    });
    if (this.el.coinsShop) this.el.coinsShop.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  /** Persistent status line under the coin packs: what the payment is doing now. */
  setShopStatus(text) {
    const note = this.el.coinsNote;
    if (!note) return;
    note.textContent = text || '';
    note.hidden = !text;
  }

  setBannerSlot(visible) {
    if (!this.el.adBanner) return;
    this.el.adBanner.hidden = !visible;
  }

  bannerRect() {
    if (!this.el.adBanner) return null;
    const rect = this.el.adBanner.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }

  /** Reserves bottom space for the native banner strip (exact ad height). */
  setBannerReserved(visible, height = 58) {
    document.body.classList.toggle('has-banner', Boolean(visible));
    document.documentElement.style.setProperty('--banner-h', `${Math.round(height)}px`);
  }

  /** Reserved slot under the board; the native banner sits exactly here. */
  setGameBannerSlot(visible) {
    if (!this.el.gameBanner) return;
    this.el.gameBanner.hidden = !visible;
  }

  gameBannerRect() {
    if (!this.el.gameBanner || this.el.gameBanner.hidden) return null;
    const rect = this.el.gameBanner.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }

  setContinueAdVisible(visible) {
    if (!this.el.btnContinueAd) return;
    this.el.btnContinueAd.hidden = !visible;
    this.el.btnContinueAd.disabled = false;
    // Without an ad to offer, the coin option becomes the primary action.
    if (this.el.btnContinueCoins) {
      this.el.btnContinueCoins.classList.toggle('btn--gold', !visible);
      this.el.btnContinueCoins.classList.toggle('btn--ghost', visible);
    }
  }

  setAdsBusy(value) {
    this.adsBusy = Boolean(value);
    if (this.currentScreen === 'shop') this.renderShop();
  }

  /* ----------------------------------------------------------------- hud */

  syncHud(game) {
    if (!game) return;
    const level = game.level;
    this.el.hudLevel.textContent = String(level.id);
    this.el.dockShots.textContent = String(game.shots);
    this.el.shotsPill.classList.toggle('is-low', game.shots <= 5);
    this.el.shotsPill.setAttribute('aria-label', `Осталось ходов: ${game.shots}`);
    const progress = game.startBubbles
      ? Math.round((1 - game.grid.count() / game.startBubbles) * 100)
      : 100;
    this.el.progressFill.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    this.setCoins(this.store.coins, { bump: false });
    this.syncBoosters();
  }

  syncBoosters() {
    for (const id of BOOSTER_ORDER) {
      const button = this.el.boosterBar.querySelector(`[data-booster="${id}"]`);
      if (!button) continue;
      const count = this.store.boosterCount(id);
      const badge = button.querySelector('.booster__count');
      if (badge) {
        badge.classList.toggle('is-cart', count <= 0);
        if (count <= 0) {
          badge.innerHTML = '<svg class="icon"><use href="#i-shop"></use></svg><b>+</b>';
        } else {
          badge.textContent = String(count);
        }
      }
      button.classList.toggle('is-empty', count <= 0);
      button.disabled = false;
      button.setAttribute(
        'aria-label',
        count <= 0
          ? `${BOOSTERS[id].name}: нет в наличии. Открыть магазин.`
          : `${BOOSTERS[id].name}. В наличии: ${count}. ${BOOSTERS[id].desc}`,
      );
    }
  }

  setBoosterActive(type) {
    this.el.boosterBar.querySelectorAll('.booster').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.booster === type);
    });
  }

  showTargetHint(type) {
    const hints = {
      bomb: 'Выберите шарик для взрыва',
      lightning: 'Выберите цвет — молния уберёт его весь',
      rocket: 'Выберите шарик — ракета сожжёт столбец',
    };
    this.el.targetHintText.textContent = hints[type] || 'Выберите шарик';
    this.el.targetHint.hidden = false;
    this.setBoosterActive(type);
  }

  hideTargetHint() {
    this.el.targetHint.hidden = true;
    this.setBoosterActive(null);
  }

  /** Hides the hint bar but keeps the booster armed (its cross button). */
  hideTargetHintOnly() {
    this.el.targetHint.hidden = true;
  }

  /* ------------------------------------------------------------- results */

  showWin({ game, stars, coins, nextExists, hint = '' }) {
    this.syncHud(game);
    this.renderMenu();
    this.renderLevels();
    this.el.winStars.dataset.stars = '0';
    this.el.winScore.textContent = String(game.score);
    this.el.winCoins.textContent = `+${coins}`;
    this.el.winShots.textContent = String(game.shots);
    this.el.btnNextLevel.textContent = nextExists ? 'Далее' : 'К уровням';
    if (this.el.winHint) {
      this.el.winHint.textContent = hint;
      this.el.winHint.hidden = !hint;
    }
    this.showScreen('win');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.el.winStars.dataset.stars = String(stars);
      });
    });
  }

  /**
   * The "×2" button on the win card: only when the platform can play a rewarded
   * video and only before the player has already doubled this level.
   */
  setDoubleWinVisible(visible) {
    if (!this.el.btnDoubleWin) return;
    this.el.btnDoubleWin.hidden = !visible;
    this.el.btnDoubleWin.disabled = false;
  }

  /** Shows the doubled reward on the win card and updates the wallet. */
  setDoubledWin(coins) {
    if (this.el.winCoins) this.el.winCoins.textContent = `+${coins}`;
    if (this.el.btnDoubleWin) this.el.btnDoubleWin.hidden = true;
  }

  /** The very last level is cleared: a separate celebration, not the win card. */  showComplete({ stars, coins }) {
    this.renderMenu();
    this.renderLevels();
    this.el.completeStars.textContent = `${stars}`;
    this.el.completeCoins.textContent = `${coins}`;
    this.showScreen('complete');
  }

  showLose({ game, reason, coins = 0 }) {
    this.syncHud(game);
    const overflow = reason === 'overflow';    this.el.loseTitle.textContent = overflow ? 'Поле переполнено' : 'Ходы закончились';
    this.el.loseText.textContent = overflow
      ? 'Шарики коснулись нижней границы. Попробуйте другой маршрут — или возьмите бустер.'
      : 'Шарики остались на поле. Попробуйте ещё раз — или возьмите бустер.';
    this.el.loseScore.textContent = String(game.score);
    this.el.loseCoins.textContent = `+${coins}`;
    this.el.loseLeft.textContent = String(game.grid.count());
    this.showScreen('lose');
  }

  showPause(game) {
    if (game) {
      this.el.pauseShots.textContent = String(game.shots);
      this.syncHud(game);
    }
    this.showScreen('pause');
  }

  /* -------------------------------------------------------------- rating */

  /**
   * The entry in the menu exists only when the platform backend answered: a
   * broken table looks worse than no table at all.
   */
  setRatingAvailable(available) {
    if (this.el.btnRating) this.el.btnRating.hidden = !available;
  }

  /**
   * One-time nudge towards the new rating: a plate under the trophy plus three
   * pulses on the button. The plate is placed from the button rectangle, so the
   * tail always points at the trophy whatever the screen width is.
   */
  showRatingHint(text = 'Проверь свой топ') {
    this.hideRatingHint();
    const button = this.el.btnRating;
    if (!button || button.hidden) return false;

    const hint = document.createElement('div');
    hint.className = 'rating-hint';
    hint.textContent = text;
    hint.setAttribute('role', 'status');
    document.body.appendChild(hint);

    const rect = button.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const width = hint.offsetWidth;
    const left = Math.min(window.innerWidth - width - 10, Math.max(10, center - width / 2));
    hint.style.left = `${left}px`;
    hint.style.top = `${rect.bottom + 12}px`;
    // The tail is clamped so it never leaves the plate on a narrow screen.
    hint.style.setProperty('--tail-x', `${Math.min(width - 16, Math.max(16, center - left))}px`);
    this.ratingHintEl = hint;

    if (!this.store.settings.reducedMotion) {
      button.classList.add('is-hinting');
      this.ratingPulseTimer = setTimeout(() => button.classList.remove('is-hinting'), 2900);
    }
    return true;
  }

  hideRatingHint() {
    if (this.ratingPulseTimer) {
      clearTimeout(this.ratingPulseTimer);
      this.ratingPulseTimer = 0;
    }
    if (this.el.btnRating) this.el.btnRating.classList.remove('is-hinting');
    if (this.ratingHintEl) {
      this.ratingHintEl.remove();
      this.ratingHintEl = null;
    }
  }

  get ratingHintVisible() {
    return Boolean(this.ratingHintEl);
  }

  /**
   * The leaderboard screen. Rows come from the platform backend; `me` is the
   * current player id, so their own row is highlighted. Names are platform
   * input, so they are escaped, never inserted as markup.
   */
  renderRating({
    rows = [],
    rank = null,
    me = '',
    total = 0,
    loading = false,
    error = '',
    available = true,
    authorized = true,
  } = {}) {
    if (!this.el.ratingList) return;
    if (this.el.btnRatingLogin) this.el.btnRatingLogin.hidden = !available || authorized;

    if (this.el.ratingMe) {
      this.el.ratingMe.hidden = loading || !rank;
      this.el.ratingMe.textContent = rank ? `Ваше место: ${rank} · ${scoreLabel(total)} очков` : '';
    }

    if (this.el.ratingNote) {
      this.el.ratingNote.textContent = !available
        ? 'Рейтинг работает в сборке на Пикабу Играх.'
        : authorized
          ? rank
            ? 'Сумма очков за все пройденные уровни.'
            : 'Пройдите уровень — и вы попадёте в таблицу.'
          : 'Войдите в Пикабу, чтобы ваше имя появилось в рейтинге.';
    }

    if (loading) {
      this.el.ratingList.innerHTML = '<p class="rating-empty">Загружаем рейтинг…</p>';
      return;
    }
    if (error) {
      this.el.ratingList.innerHTML = `<p class="rating-empty">${escapeHtml(error)}</p>`;
      return;
    }
    if (!rows.length) {
      this.el.ratingList.innerHTML = '<p class="rating-empty">Пока никто не играл — займите первое место.</p>';
      return;
    }
    this.el.ratingList.innerHTML = rows
      .map(
        (row, index) => `
        <div class="rating-row${row.id === me ? ' is-me' : ''}">
          <span class="rating-row__place">${index + 1}</span>
          <span class="rating-row__name">${escapeHtml(row.name)}</span>
          <span class="rating-row__total">${scoreLabel(row.total)}</span>
        </div>`,
      )
      .join('');
  }

  /* ------------------------------------------------------------ settings */

  applySettings() {
    const { sound, music, reducedMotion, autoFullscreen } = this.store.settings;
    this.el.toggleSound.setAttribute('aria-checked', String(sound));
    this.el.toggleMusic.setAttribute('aria-checked', String(music));
    if (this.el.toggleMotion) this.el.toggleMotion.setAttribute('aria-checked', String(reducedMotion));
    if (this.el.toggleFullscreen) {
      this.el.toggleFullscreen.setAttribute('aria-checked', String(autoFullscreen !== false));
    }
    document.body.classList.toggle('reduce-motion', Boolean(reducedMotion));
    this.setIcon(this.el.hudSound, sound ? '#i-sound' : '#i-sound-off');
    this.setIcon(this.el.hudMusic, music ? '#i-music' : '#i-music-off');
    this.el.hudSound.classList.toggle('is-off', !sound);
    this.el.hudMusic.classList.toggle('is-off', !music);
  }

  /** The fullscreen row exists only where the browser lets the game use it. */
  setFullscreenAvailable(available) {
    if (this.el.fullscreenRow) this.el.fullscreenRow.hidden = !available;
    this.applySettings();
  }

  setIcon(button, href) {
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', href);
  }

  setOfflineReady(ready) {
    const node = this.el.offlineStatus;
    if (!node) return;
    node.innerHTML = ready ? '<i></i> офлайн' : '<i></i> кэш';
    node.style.opacity = ready ? '1' : '0.55';
  }

  updateInstallHint() {
    if (!this.el.installHint) return;
    const standalone =
      window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches;
    this.el.installHint.hidden = standalone || this.store.settings.hintDismissed;
  }

  dismissInstallHint() {
    this.store.setSettings({ hintDismissed: true });
    if (this.el.installHint) this.el.installHint.hidden = true;
  }

  /* -------------------------------------------------------------- helpers */

  boosterButton(id) {
    return this.el.boosterBar.querySelector(`[data-booster="${id}"]`);
  }

  setNextLevelLabel(text) {
    this.el.btnNextLevel.textContent = text;
  }
}

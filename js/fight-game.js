(function () {
  var GRID = window.FIGHT_SPRITES;
  var WEAPONS = {
    dagger: { delay: 450, damage: 9 },
    sword: { delay: 750, damage: 15 },
    hammer: { delay: 1150, damage: 24 }
  };

  var TIMING = {
    windup: 500,
    strike: 350,
    vulnerable: 500,
    recover: 450,
    hitFlash: 380,
    defendMin: 1600,
    defendMax: 2800,
    flash: 650
  };

  var PLAYER_MAX_HP = 100;
  var ENEMY_MAX_HP = 100;
  var ENEMY_DAMAGE = 14;

  var enemyStates = {
    DEFEND: 'defend',
    ATTACK_WINDUP: 'attack_windup',
    ATTACK_STRIKE: 'attack_strike',
    VULNERABLE: 'vulnerable',
    RECOVER: 'recover',
    HIT: 'hit',
    DEFEAT: 'defeat'
  };

  var gameStates = {
    INTRO: 'intro',
    WEAPON_SELECT: 'weapon_select',
    PLAYING: 'playing',
    WIN: 'win',
    LOSE: 'lose'
  };

  var arena;
  var arenaWrap;
  var selectedWeapon = 'sword';
  var playerHp = PLAYER_MAX_HP;
  var enemyHp = ENEMY_MAX_HP;
  var gameState = gameStates.INTRO;
  var enemyState = enemyStates.DEFEND;
  var enemyTimer = null;
  var playerAttackTimer = null;
  var flashTimer = null;
  var isPlayerAttacking = false;
  var isDodging = false;
  var canDodge = false;
  var flashKind = null;
  var screenMessage = null;

  function getScenePhase() {
    if (gameState === gameStates.INTRO) return 'intro';
    if (gameState === gameStates.WEAPON_SELECT) return 'weapon_select';
    return 'combat';
  }

  function renderScene() {
    var frame = 'idle';

    if (gameState === gameStates.WIN) {
      frame = 'defeat';
    } else if (gameState === gameStates.LOSE) {
      frame = 'defend';
    } else if (gameState === gameStates.PLAYING) {
      frame = enemyState;
    }

    PixelGrid.render(arena, {
      size: GRID.size,
      cellSize: GRID.cellSize,
      palette: GRID.palette,
      pixels: GRID.buildScene({
        phase: getScenePhase(),
        frame: frame,
        enemyHp: enemyHp,
        playerHp: playerHp,
        enemyMaxHp: ENEMY_MAX_HP,
        playerMaxHp: PLAYER_MAX_HP,
        selectedWeapon: selectedWeapon,
        message: screenMessage,
        flash: flashKind,
        playerAttacking: isPlayerAttacking
      })
    });
  }

  function setFlash(kind) {
    flashKind = kind;
    renderScene();

    if (flashTimer) {
      clearTimeout(flashTimer);
    }

    flashTimer = window.setTimeout(function () {
      flashKind = null;
      renderScene();
    }, TIMING.flash);
  }

  function goToIntro() {
    clearEnemyTimer();
    clearPlayerAttackTimer();
    gameState = gameStates.INTRO;
    playerHp = PLAYER_MAX_HP;
    enemyHp = ENEMY_MAX_HP;
    isPlayerAttacking = false;
    isDodging = false;
    canDodge = false;
    flashKind = null;
    screenMessage = null;
    enemyState = enemyStates.DEFEND;
    renderScene();
  }

  function goToWeaponSelect() {
    clearEnemyTimer();
    clearPlayerAttackTimer();
    gameState = gameStates.WEAPON_SELECT;
    isPlayerAttacking = false;
    isDodging = false;
    canDodge = false;
    flashKind = null;
    screenMessage = null;
    renderScene();
  }

  function chooseWeapon(weaponId) {
    if (gameState !== gameStates.WEAPON_SELECT && gameState !== gameStates.PLAYING && gameState !== gameStates.LOSE) {
      return;
    }

    selectedWeapon = weaponId;

    if (gameState === gameStates.WEAPON_SELECT) {
      startCombat();
      return;
    }

    renderScene();
  }

  function clearEnemyTimer() {
    if (enemyTimer) {
      clearTimeout(enemyTimer);
      enemyTimer = null;
    }
  }

  function clearPlayerAttackTimer() {
    if (playerAttackTimer) {
      clearTimeout(playerAttackTimer);
      playerAttackTimer = null;
    }
  }

  function setDodgeAvailable(active) {
    canDodge = active;
  }

  function enemyGuardOpen() {
    return enemyState === enemyStates.VULNERABLE || enemyState === enemyStates.HIT;
  }

  function scheduleEnemy(nextState, delay) {
    clearEnemyTimer();
    enemyTimer = window.setTimeout(function () {
      enterEnemyState(nextState);
    }, delay);
  }

  function enterEnemyState(nextState) {
    if (gameState !== gameStates.PLAYING) return;

    enemyState = nextState;

    if (nextState === enemyStates.DEFEND) {
      isDodging = false;
      setDodgeAvailable(false);
      screenMessage = null;
      renderScene();
      scheduleEnemy(enemyStates.ATTACK_WINDUP, randomBetween(TIMING.defendMin, TIMING.defendMax));
      return;
    }

    if (nextState === enemyStates.ATTACK_WINDUP) {
      setDodgeAvailable(true);
      renderScene();
      scheduleEnemy(enemyStates.ATTACK_STRIKE, TIMING.windup);
      return;
    }

    if (nextState === enemyStates.ATTACK_STRIKE) {
      setDodgeAvailable(false);
      renderScene();
      scheduleEnemy(enemyStates.VULNERABLE, TIMING.strike);
      window.setTimeout(function () {
        if (gameState !== gameStates.PLAYING) return;
        if (!isDodging) {
          damagePlayer(ENEMY_DAMAGE);
        } else {
          setFlash('dodge');
        }
        isDodging = false;
      }, TIMING.strike - 40);
      return;
    }

    if (nextState === enemyStates.VULNERABLE) {
      renderScene();
      scheduleEnemy(enemyStates.RECOVER, TIMING.vulnerable);
      return;
    }

    if (nextState === enemyStates.RECOVER) {
      renderScene();
      scheduleEnemy(enemyStates.DEFEND, TIMING.recover);
      return;
    }

    if (nextState === enemyStates.HIT) {
      renderScene();
      scheduleEnemy(enemyStates.DEFEND, TIMING.hitFlash);
      return;
    }

    if (nextState === enemyStates.DEFEAT) {
      clearEnemyTimer();
      endGame(true);
    }
  }

  function damageEnemy(amount) {
    enemyHp = Math.max(0, enemyHp - amount);
    setFlash('hit');

    if (enemyHp <= 0) {
      enterEnemyState(enemyStates.DEFEAT);
      return;
    }

    enemyState = enemyStates.HIT;
    clearEnemyTimer();
    enterEnemyState(enemyStates.HIT);
  }

  function damagePlayer(amount) {
    playerHp = Math.max(0, playerHp - amount);
    renderScene();

    if (playerHp <= 0) {
      endGame(false);
    }
  }

  function resolvePlayerAttack() {
    isPlayerAttacking = false;
    renderScene();

    if (gameState !== gameStates.PLAYING) return;

    if (enemyGuardOpen()) {
      damageEnemy(WEAPONS[selectedWeapon].damage);
      return;
    }

    if (enemyState === enemyStates.ATTACK_STRIKE && !isDodging) {
      setFlash('block');
      damagePlayer(Math.round(ENEMY_DAMAGE * 0.5));
      return;
    }

    setFlash('block');
  }

  function playerAttack() {
    if (gameState !== gameStates.PLAYING || isPlayerAttacking) return;

    isPlayerAttacking = true;
    renderScene();
    clearPlayerAttackTimer();
    playerAttackTimer = window.setTimeout(resolvePlayerAttack, WEAPONS[selectedWeapon].delay);
  }

  function playerDodge() {
    if (!canDodge || gameState !== gameStates.PLAYING) return;
    isDodging = true;
    setDodgeAvailable(false);
    setFlash('dodge');
  }

  function randomBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function startCombat() {
    clearEnemyTimer();
    clearPlayerAttackTimer();
    gameState = gameStates.PLAYING;
    playerHp = PLAYER_MAX_HP;
    enemyHp = ENEMY_MAX_HP;
    isPlayerAttacking = false;
    isDodging = false;
    canDodge = false;
    flashKind = null;
    screenMessage = null;
    renderScene();
    enterEnemyState(enemyStates.DEFEND);
  }

  function endGame(won) {
    gameState = won ? gameStates.WIN : gameStates.LOSE;
    clearEnemyTimer();
    clearPlayerAttackTimer();
    setDodgeAvailable(false);
    isPlayerAttacking = false;
    screenMessage = won ? 'you_win' : 'try_again';
    renderScene();
  }

  function getCellFromEvent(event) {
    var rect = arena.getBoundingClientRect();
    var cellSize = GRID.cellSize;
    var gap = 1;
    var step = cellSize + gap;
    var x = Math.floor((event.clientX - rect.left) / step);
    var y = Math.floor((event.clientY - rect.top) / step);

    return {
      x: Math.max(0, Math.min(GRID.size - 1, x)),
      y: Math.max(0, Math.min(GRID.size - 1, y))
    };
  }

  function handleArenaPointer(event) {
    var cell = getCellFromEvent(event);

    if (gameState === gameStates.INTRO) {
      goToWeaponSelect();
      return;
    }

    if (gameState === gameStates.WEAPON_SELECT) {
      if (GRID.isWeaponRow(cell.y)) {
        chooseWeapon(GRID.weaponFromCell(cell.x, cell.y));
      }
      return;
    }

    if (gameState === gameStates.WIN) {
      goToIntro();
      return;
    }

    if (gameState === gameStates.LOSE) {
      goToIntro();
      return;
    }

    if (GRID.isWeaponRow(cell.y)) {
      chooseWeapon(GRID.weaponFromCell(cell.x, cell.y));
      return;
    }

    if (canDodge) {
      playerDodge();
      return;
    }

    playerAttack();
  }

  function bindEvents() {
    arenaWrap.addEventListener('click', handleArenaPointer);

    document.addEventListener('keydown', function (event) {
      if (gameState === gameStates.INTRO && (event.code === 'Space' || event.key === 'Enter')) {
        event.preventDefault();
        goToWeaponSelect();
        return;
      }

      if (gameState === gameStates.WEAPON_SELECT) {
        if (event.key === '1') chooseWeapon('dagger');
        if (event.key === '2') chooseWeapon('sword');
        if (event.key === '3') chooseWeapon('hammer');
        return;
      }

      if (gameState === gameStates.WIN || gameState === gameStates.LOSE) {
        if (event.code === 'Space' || event.key === 'Enter') {
          event.preventDefault();
          goToIntro();
        }
        return;
      }

      if (event.key === '1') chooseWeapon('dagger');
      if (event.key === '2') chooseWeapon('sword');
      if (event.key === '3') chooseWeapon('hammer');

      if (event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault();
        if (canDodge) {
          playerDodge();
          return;
        }
        playerAttack();
      }
    });
  }

  function initFightGame() {
    arena = document.getElementById('fight-arena');
    arenaWrap = document.getElementById('fight-arena-wrap');

    if (!arena || !arenaWrap) return;

    goToIntro();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFightGame);
  } else {
    initFightGame();
  }
})();

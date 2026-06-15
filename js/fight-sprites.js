window.FIGHT_SPRITES = (function () {
  var SIZE = 48;

  var C = {
    BG: 0,
    MID: 1,
    DARK: 2
  };

  var PALETTE = ['#FFF7F8', '#efe0e5', '#dfc0ca'];

  function buffer() {
    return new Array(SIZE * SIZE).fill(C.BG);
  }

  function idx(x, y) {
    return y * SIZE + x;
  }

  function plot(buf, x, y, color) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    buf[idx(x, y)] = color;
  }

  function fillRect(buf, x, y, w, h, color) {
    for (var row = y; row < y + h; row += 1) {
      for (var col = x; col < x + w; col += 1) {
        plot(buf, col, row, color);
      }
    }
  }

  function outlineRect(buf, x, y, w, h, color) {
    for (var col = x; col < x + w; col += 1) {
      plot(buf, col, y, color);
      plot(buf, col, y + h - 1, color);
    }
    for (var row = y; row < y + h; row += 1) {
      plot(buf, x, row, color);
      plot(buf, x + w - 1, row, color);
    }
  }

  function drawHead(buf, x, y, hurt) {
    fillRect(buf, x, y, 8, 8, C.MID);
    outlineRect(buf, x, y, 8, 8, C.DARK);
    if (hurt) {
      plot(buf, x + 2, y + 3, C.DARK);
      plot(buf, x + 5, y + 3, C.DARK);
      plot(buf, x + 3, y + 5, C.DARK);
      plot(buf, x + 4, y + 5, C.DARK);
    } else {
      plot(buf, x + 2, y + 3, C.DARK);
      plot(buf, x + 5, y + 3, C.DARK);
      plot(buf, x + 3, y + 5, C.DARK);
    }
    fillRect(buf, x + 1, y - 1, 6, 2, C.DARK);
  }

  function drawTorso(buf, x, y) {
    fillRect(buf, x, y, 10, 12, C.MID);
    outlineRect(buf, x, y, 10, 12, C.DARK);
    fillRect(buf, x + 3, y + 2, 4, 4, C.BG);
  }

  function drawLegs(buf, x, y, spread) {
    fillRect(buf, x, y, 4, 8, C.DARK);
    fillRect(buf, x + spread, y, 4, 8, C.DARK);
    fillRect(buf, x + 1, y + 1, 2, 6, C.MID);
    fillRect(buf, x + spread + 1, y + 1, 2, 6, C.MID);
  }

  function drawShield(buf, x, y, w, h, raised) {
    fillRect(buf, x, y, w, h, raised ? C.DARK : C.MID);
    outlineRect(buf, x, y, w, h, C.DARK);
    fillRect(buf, x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4), C.BG);
  }

  function drawSword(buf, x, y, length, vertical) {
    if (vertical) {
      fillRect(buf, x, y, 2, length, C.DARK);
      fillRect(buf, x - 1, y + length - 2, 4, 2, C.DARK);
      return;
    }

    fillRect(buf, x, y, length, 2, C.DARK);
    fillRect(buf, x + length - 2, y - 1, 2, 4, C.DARK);
  }

  function drawBaseBody(buf, options) {
    var hurt = options.hurt;
    var slumped = options.slumped;
    var headY = slumped ? 18 : 12;
    var torsoY = slumped ? 26 : 20;
    var legY = slumped ? 36 : 30;

    drawHead(buf, 20, headY, hurt || slumped);
    drawTorso(buf, 19, torsoY);
    drawLegs(buf, 20, legY, slumped ? 2 : 6);
  }

  function drawCharacter(buf, type) {
    if (type === 'defeat') {
      drawBaseBody(buf, { slumped: true, hurt: true });
      drawShield(buf, 8, 34, 8, 6, false);
      drawSword(buf, 34, 36, 8, false);
      return;
    }

    drawBaseBody(buf, { hurt: type === 'hit' });

    if (type === 'idle' || type === 'defend') {
      drawShield(buf, 10, 16, 12, 18, true);
      drawSword(buf, 32, 18, 10, false);
      return;
    }

    if (type === 'vulnerable') {
      drawShield(buf, 12, 30, 10, 8, false);
      drawSword(buf, 33, 26, 8, false);
      fillRect(buf, 18, 22, 12, 8, C.MID);
      return;
    }

    if (type === 'attack_windup') {
      drawShield(buf, 11, 18, 11, 16, true);
      drawSword(buf, 28, 8, 2, 12);
      fillRect(buf, 4, 6, 6, 6, C.DARK);
      fillRect(buf, 5, 7, 4, 4, C.MID);
      return;
    }

    if (type === 'attack_strike') {
      drawShield(buf, 12, 20, 10, 14, true);
      drawSword(buf, 24, 22, 18, false);
      fillRect(buf, 36, 20, 6, 6, C.DARK);
      return;
    }

    if (type === 'hit') {
      drawShield(buf, 11, 18, 11, 14, false);
      drawSword(buf, 31, 24, 8, false);
      fillRect(buf, 16, 14, 16, 16, C.MID);
      return;
    }

    drawShield(buf, 10, 16, 12, 18, true);
    drawSword(buf, 32, 18, 10, false);
  }

  var GLYPHS = {
    A: ['010', '101', '111', '101', '101'],
    B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'],
    D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    G: ['011', '100', '110', '101', '011'],
    H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'],
    K: ['101', '101', '110', '101', '101'],
    L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '101', '101', '101'],
    N: ['101', '111', '111', '101', '101'],
    O: ['010', '101', '101', '101', '010'],
    R: ['110', '101', '110', '101', '101'],
    T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '011'],
    W: ['101', '101', '101', '111', '101'],
    Y: ['101', '101', '010', '010', '010']
  };

  function drawText(buf, text, startX, startY, scale) {
    var x = startX;
    scale = scale || 1;

    text.split('').forEach(function (char) {
      if (char === ' ') {
        x += 2 * scale;
        return;
      }

      var glyph = GLYPHS[char];
      if (!glyph) return;

      glyph.forEach(function (row, rowIndex) {
        row.split('').forEach(function (pixel, colIndex) {
          if (pixel !== '1') return;
          fillRect(buf, x + colIndex * scale, startY + rowIndex * scale, scale, scale, C.DARK);
        });
      });

      x += (rowLength(glyph[0]) + 1) * scale;
    });
  }

  function rowLength(row) {
    return row.length;
  }

  function measureText(text, scale) {
    var width = 0;
    scale = scale || 1;

    text.split('').forEach(function (char, index) {
      if (char === ' ') {
        width += 2 * scale;
        return;
      }
      var glyph = GLYPHS[char];
      if (!glyph) return;
      width += (rowLength(glyph[0]) + 1) * scale;
    });

    return Math.max(0, width - scale);
  }

  function drawCenteredText(buf, text, y, scale) {
    var width = measureText(text, scale);
    var x = Math.max(0, Math.floor((SIZE - width) / 2));
    drawText(buf, text, x, y, scale);
  }

  function drawHpBar(buf, y, hp, maxHp) {
    var filled = Math.round((hp / maxHp) * SIZE);
    fillRect(buf, 0, y, SIZE, 2, C.BG);
    if (filled > 0) {
      fillRect(buf, 0, y, filled, 2, C.DARK);
    }
    outlineRect(buf, 0, y, SIZE, 2, C.DARK);
  }

  function drawWeaponRow(buf, selectedWeapon) {
    var rowY = 42;
    var slots = [
      { id: 'dagger', x: 2, w: 14 },
      { id: 'sword', x: 17, w: 14 },
      { id: 'hammer', x: 32, w: 14 }
    ];

    slots.forEach(function (slot) {
      var selected = slot.id === selectedWeapon;
      fillRect(buf, slot.x, rowY, slot.w, 6, selected ? C.MID : C.BG);
      outlineRect(buf, slot.x, rowY, slot.w, 6, C.DARK);

      if (slot.id === 'dagger') {
        fillRect(buf, slot.x + 6, rowY + 1, 2, 4, C.DARK);
      }

      if (slot.id === 'sword') {
        fillRect(buf, slot.x + 6, rowY + 1, 2, 5, C.DARK);
        fillRect(buf, slot.x + 5, rowY + 5, 4, 1, C.DARK);
      }

      if (slot.id === 'hammer') {
        fillRect(buf, slot.x + 4, rowY + 1, 6, 2, C.DARK);
        fillRect(buf, slot.x + 6, rowY + 3, 2, 3, C.DARK);
      }
    });
  }

  function drawFlash(buf, kind) {
    if (kind === 'hit') {
      fillRect(buf, 14, 18, 20, 14, C.MID);
      drawCenteredText(buf, 'HIT', 22, 1);
      return;
    }

    if (kind === 'block') {
      drawCenteredText(buf, 'BLOCKED', 21, 1);
      return;
    }

    if (kind === 'dodge') {
      drawCenteredText(buf, 'DODGE', 22, 1);
    }
  }

  function buildScene(options) {
    var buf = buffer();
    var phase = options.phase;

    if (phase === 'intro') {
      drawCharacter(buf, 'idle');
      drawCenteredText(buf, 'FIGHT ME', 4, 1);
      return buf;
    }

    if (phase === 'weapon_select') {
      drawCharacter(buf, 'idle');
      drawWeaponRow(buf, options.selectedWeapon);
      return buf;
    }

    drawHpBar(buf, 0, options.enemyHp, options.enemyMaxHp);
    drawHpBar(buf, 39, options.playerHp, options.playerMaxHp);
    drawCharacter(buf, options.frame);
    drawWeaponRow(buf, options.selectedWeapon);

    if (options.message === 'you_win') {
      drawCenteredText(buf, 'YOU WIN', 4, 1);
    }

    if (options.message === 'try_again') {
      drawCenteredText(buf, 'TRY AGAIN', 4, 1);
    }

    if (options.flash) {
      drawFlash(buf, options.flash);
    }

    if (options.playerAttacking) {
      fillRect(buf, 0, 41, SIZE, 1, C.DARK);
    }

    return buf;
  }

  function weaponFromCell(x, y) {
    if (y < 42) return null;
    if (x < 16) return 'dagger';
    if (x < 32) return 'sword';
    return 'hammer';
  }

  function isWeaponRow(y) {
    return y >= 42;
  }

  return {
    size: SIZE,
    cellSize: 7.5,
    palette: PALETTE,
    buildScene: buildScene,
    weaponFromCell: weaponFromCell,
    isWeaponRow: isWeaponRow
  };
})();

function initIntroAvatarHover(wrap, grid) {
  if (!wrap || !grid || !window.HOME_AVATAR) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var config = window.HOME_AVATAR;
  var cells = grid.querySelectorAll('span');
  var palette = config.palette;
  var pixels = config.pixels;
  var isPainting = false;
  var paintedThisStroke = new Set();
  var hoveredCell = null;

  if (!cells.length || !palette.length) return;

  cells.forEach(function (cell, index) {
    cell.dataset.level = pixels[index];
    cell.style.backgroundColor = palette[pixels[index]];
  });

  function setCellLevel(cell, level) {
    level = Math.max(0, Math.min(palette.length - 1, level));
    cell.dataset.level = String(level);
    cell.style.backgroundColor = palette[level];
  }

  function getNextLevel(cell) {
    var current = parseInt(cell.dataset.level, 10) || 0;
    return (current + 1) % palette.length;
  }

  function cycleCellLevel(cell) {
    setCellLevel(cell, getNextLevel(cell));
  }

  function getCellFromEvent(event) {
    var target = document.elementFromPoint(event.clientX, event.clientY);
    if (!target || target.tagName !== 'SPAN' || !grid.contains(target)) return null;
    return target;
  }

  function clearHoverPreview() {
    if (!hoveredCell) return;

    var level = parseInt(hoveredCell.dataset.level, 10) || 0;
    hoveredCell.style.backgroundColor = palette[level];
    hoveredCell = null;
  }

  function updateHoverPreview(event) {
    if (isPainting) {
      clearHoverPreview();
      return;
    }

    var cell = getCellFromEvent(event);
    if (cell === hoveredCell) return;

    clearHoverPreview();
    if (!cell) return;

    hoveredCell = cell;
    cell.style.backgroundColor = palette[getNextLevel(cell)];
  }

  function paintAt(event) {
    var cell = getCellFromEvent(event);
    if (!cell || paintedThisStroke.has(cell)) return;

    if (cell === hoveredCell) {
      hoveredCell = null;
    }

    paintedThisStroke.add(cell);
    cycleCellLevel(cell);
  }

  wrap.addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;

    event.preventDefault();
    clearHoverPreview();
    isPainting = true;
    paintedThisStroke = new Set();
    wrap.classList.add('is-painting');
    wrap.setPointerCapture(event.pointerId);
    paintAt(event);
  });

  wrap.addEventListener('pointermove', function (event) {
    if (isPainting) {
      paintAt(event);
      return;
    }

    updateHoverPreview(event);
  });

  function stopPainting(event) {
    if (!isPainting) return;

    isPainting = false;
    paintedThisStroke = new Set();
    wrap.classList.remove('is-painting');

    if (wrap.hasPointerCapture(event.pointerId)) {
      wrap.releasePointerCapture(event.pointerId);
    }

    updateHoverPreview(event);
  }

  wrap.addEventListener('pointerup', stopPainting);
  wrap.addEventListener('pointercancel', stopPainting);

  wrap.addEventListener('pointerleave', function () {
    if (!isPainting) clearHoverPreview();
  });
}

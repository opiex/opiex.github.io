var PixelGrid = {
  render: function (container, config) {
    if (!container || !config || !config.pixels || !config.pixels.length) {
      return;
    }

    var size = config.size || 32;
    var cellSize = config.cellSize || 10;
    var palette = config.palette || [];
    var pixels = config.pixels;

    container.innerHTML = '';
    container.classList.add('pixel-grid');
    container.style.gridTemplateColumns = 'repeat(' + size + ', ' + cellSize + 'px)';
    container.style.setProperty('--avatar-cell-size', cellSize + 'px');

    pixels.forEach(function (level) {
      var cell = document.createElement('span');
      cell.style.backgroundColor = palette[level] || palette[palette.length - 1] || '#FFFFFF';
      container.appendChild(cell);
    });
  }
};

function seekToStartAndPlay(video, callback) {
  if (!video) return;

  video.pause();

  function finish() {
    var playAttempt = video.play();
    if (playAttempt && playAttempt.catch) {
      playAttempt.catch(function () {});
    }

    if (callback) {
      callback();
    }
  }

  if (video.readyState < 2) {
    video.addEventListener('loadeddata', function () {
      seekToStartAndPlay(video, callback);
    }, { once: true });
    return;
  }

  if (video.currentTime < 0.05) {
    finish();
    return;
  }

  video.addEventListener('seeked', finish, { once: true });
  video.currentTime = 0;
}

function startGalleryVideo(video) {
  seekToStartAndPlay(video);
}

function stopGalleryVideo(video) {
  if (!video) return;

  video.pause();

  if (video.readyState >= 2) {
    try {
      video.currentTime = 0;
    } catch (error) {}
  }
}

function primeGalleryVideoFrame(video) {
  if (!video || video.dataset.primed === 'true') return;

  function showFirstFrame() {
    video.dataset.primed = 'true';
    video.pause();

    if (video.currentTime < 0.05) {
      return;
    }

    video.addEventListener('seeked', function () {
      video.pause();
    }, { once: true });
    video.currentTime = 0;
  }

  if (video.readyState >= 2) {
    showFirstFrame();
    return;
  }

  video.addEventListener('loadeddata', showFirstFrame, { once: true });
}

function initCvGallery(gallery) {
  if (!gallery) return;

  var track = gallery.querySelector('.cv-gallery-track');
  if (!track) return;

  var slides = track.querySelectorAll('.cv-gallery-slide');
  if (!slides.length) return;

  var position = 0;
  var isDragging = false;
  var dragStartX = 0;
  var positionStart = 0;
  var moved = false;
  var pressedSlide = null;
  var dragPointerType = 'mouse';
  var hoveredSlide = null;
  var inactiveOpacity = 0.2;
  var hoverOpacity = 0.3;
  var transitionsEnabled = false;
  var activeSlide = slides[0];
  var pendingActiveSlide = null;
  var isAnimating = false;
  var snapEasing = '0.6s cubic-bezier(0.4, 0, 0.2, 1)';

  function getTapMoveThreshold() {
    return dragPointerType === 'touch' ? 14 : 3;
  }

  function getAlignInset() {
    var row = gallery.closest('.cv-row');
    return row ? row.getBoundingClientRect().left : 0;
  }

  function applyTrackLayout() {
    var inset = getAlignInset();
    track.style.paddingLeft = inset + 'px';
    track.style.paddingRight = inset + 'px';
    gallery.style.setProperty('--cv-gallery-inset', inset + 'px');
  }

  function slideSnapPosition(slide) {
    return -(slide.offsetLeft - getAlignInset());
  }

  function getLimits() {
    var lastSlide = slides[slides.length - 1];
    return {
      max: 0,
      min: slideSnapPosition(lastSlide)
    };
  }

  function getSnapPoints() {
    var points = [];

    slides.forEach(function (slide) {
      points.push(slideSnapPosition(slide));
    });

    return points;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getSlideVideo(slide) {
    return slide ? slide.querySelector('video') : null;
  }

  function setupVideos() {
    slides.forEach(function (slide) {
      var video = getSlideVideo(slide);
      if (!video) return;

      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.controls = false;
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.removeAttribute('controls');
      video.preload = 'auto';

      primeGalleryVideoFrame(video);
    });
  }

  function playVideo(video) {
    startGalleryVideo(video);
  }

  function pauseAllVideos() {
    slides.forEach(function (slide) {
      stopGalleryVideo(getSlideVideo(slide));
    });
  }

  function syncVideoPlayback(slide, shouldPlay) {
    pauseAllVideos();

    if (!shouldPlay || !slide || slide !== activeSlide || isAnimating) {
      return;
    }

    playVideo(getSlideVideo(slide));
  }

  function syncActiveVideoHover() {
    if (isDragging || isAnimating) return;

    slides.forEach(function (slide) {
      if (slide === activeSlide && slide.matches(':hover')) {
        syncVideoPlayback(slide, true);
      }
    });
  }

  function closeSprintInfoPanels(exceptWork) {
    gallery.querySelectorAll('.cv-sprint-work.is-info-open').forEach(function (work) {
      if (work === exceptWork) return;

      work.classList.remove('is-info-open');
      var btn = work.querySelector('.cv-sprint-info-btn');
      if (btn) {
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initSprintInfo() {
    var buttons = gallery.querySelectorAll('.cv-sprint-info-btn');
    if (!buttons.length) return;

    buttons.forEach(function (btn) {
      btn.addEventListener('pointerdown', function (event) {
        event.stopPropagation();
      });

      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        var work = btn.closest('.cv-sprint-work');
        var isOpen = work.classList.contains('is-info-open');

        closeSprintInfoPanels(null);

        if (!isOpen) {
          work.classList.add('is-info-open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });

    gallery.addEventListener('click', function (event) {
      if (event.target.closest('.cv-sprint-info-btn') || event.target.closest('.cv-sprint-info-panel')) {
        return;
      }

      closeSprintInfoPanels(null);
    });
  }

  function updateOpacity() {
    if (isAnimating) return;

    slides.forEach(function (slide) {
      var opacity;

      if (slide === activeSlide) {
        opacity = 1;
      } else if (slide === hoveredSlide && !isDragging) {
        opacity = hoverOpacity;
      } else {
        opacity = inactiveOpacity;
      }

      slide.style.opacity = opacity;
      slide.classList.toggle('is-inactive', slide !== activeSlide);

      if (slide !== activeSlide) {
        var work = slide.querySelector('.cv-sprint-work.is-info-open');
        if (work) {
          work.classList.remove('is-info-open');
          var btn = work.querySelector('.cv-sprint-info-btn');
          if (btn) {
            btn.setAttribute('aria-expanded', 'false');
          }
        }
      }
    });
  }

  function animateSnapOpacity(nextActiveSlide) {
    slides.forEach(function (slide) {
      slide.style.transition = 'opacity ' + snapEasing;
      slide.classList.toggle('is-inactive', slide !== nextActiveSlide);
      slide.style.opacity = slide === nextActiveSlide ? '1' : String(inactiveOpacity);
    });
    pauseAllVideos();
  }

  function settleAfterAnimation() {
    if (pendingActiveSlide) {
      activeSlide = pendingActiveSlide;
      pendingActiveSlide = null;
    }

    isAnimating = false;

    slides.forEach(function (slide) {
      slide.style.transition = 'none';
    });
    updateOpacity();
    syncActiveVideoHover();

    requestAnimationFrame(function () {
      slides.forEach(function (slide) {
        slide.style.transition = '';
      });
      syncActiveVideoHover();
    });
  }

  function beginAnimatedSnap(slide) {
    pendingActiveSlide = slide;
    isAnimating = true;
    animateSnapOpacity(slide);
    setPosition(slideSnapPosition(slide), true);
  }

  function setPosition(nextPosition, animate) {
    var limits = getLimits();
    position = clamp(nextPosition, limits.min, limits.max);
    var shouldAnimate = animate && transitionsEnabled;

    if (shouldAnimate) {
      track.style.transition = 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
    } else {
      track.style.transition = 'none';
    }

    track.style.transform = 'translate3d(' + position + 'px, 0, 0)';

    if (!shouldAnimate && !isDragging) {
      updateOpacity();
      syncActiveVideoHover();
    }
  }

  function snapToSlide(slide, animate) {
    var shouldAnimate = animate !== false && transitionsEnabled;

    if (shouldAnimate && slide !== activeSlide) {
      beginAnimatedSnap(slide);
      return;
    }

    pendingActiveSlide = null;
    isAnimating = false;
    activeSlide = slide;
    pauseAllVideos();
    setPosition(slideSnapPosition(slide), shouldAnimate);
    syncActiveVideoHover();
  }

  function snapToNearest(animate) {
    var points = getSnapPoints();
    var closest = points[0];
    var closestDistance = Infinity;
    var closestSlide = slides[0];

    slides.forEach(function (slide, index) {
      var point = points[index];
      var distance = Math.abs(position - point);

      if (distance < closestDistance) {
        closestDistance = distance;
        closest = point;
        closestSlide = slide;
      }
    });

    var shouldAnimate = animate !== false && transitionsEnabled;

    if (shouldAnimate && closestSlide !== activeSlide) {
      beginAnimatedSnap(closestSlide);
      return;
    }

    pendingActiveSlide = null;
    isAnimating = false;
    activeSlide = closestSlide;
    pauseAllVideos();
    setPosition(closest, shouldAnimate);
    syncActiveVideoHover();
  }

  function enableTransitions() {
    transitionsEnabled = true;
    gallery.classList.add('cv-gallery--ready');
    slides.forEach(function (slide) {
      slide.style.transition = '';
    });
  }

  function boot() {
    setupVideos();
    initSprintInfo();
    applyTrackLayout();
    activeSlide = slides[0];
    snapToSlide(activeSlide, false);

    requestAnimationFrame(function () {
      requestAnimationFrame(enableTransitions);
    });
  }

  function onResize() {
    var wasReady = transitionsEnabled;
    var currentSlide = activeSlide;
    transitionsEnabled = false;
    slides.forEach(function (slide) {
      slide.style.transition = 'none';
    });
    applyTrackLayout();
    snapToSlide(currentSlide, false);

    if (wasReady) {
      requestAnimationFrame(enableTransitions);
    }
  }

  slides.forEach(function (slide) {
    slide.style.transition = 'none';
    slide.style.opacity = inactiveOpacity;

    slide.addEventListener('mouseenter', function () {
      if (isDragging || isAnimating) return;
      hoveredSlide = slide;
      updateOpacity();
      if (slide === activeSlide) {
        syncVideoPlayback(slide, true);
      }
    });

    slide.addEventListener('mouseleave', function () {
      if (isDragging || isAnimating) return;
      if (hoveredSlide === slide) {
        hoveredSlide = null;
        updateOpacity();
      }
      if (slide === activeSlide) {
        pauseAllVideos();
      }
    });
  });

  gallery.addEventListener('pointerdown', function (event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (event.pointerType === 'mouse' && event.buttons !== 1) return;

    isDragging = true;
    moved = false;
    dragPointerType = event.pointerType || 'mouse';
    pressedSlide = event.target.closest('.cv-gallery-slide');
    dragStartX = event.clientX;
    positionStart = position;
    track.style.transition = 'none';
    gallery.classList.add('is-dragging');
    gallery.setPointerCapture(event.pointerId);
  });

  gallery.addEventListener('pointermove', function (event) {
    if (!isDragging) return;

    var delta = event.clientX - dragStartX;
    if (Math.abs(delta) > getTapMoveThreshold()) moved = true;

    setPosition(positionStart + delta, false);
  });

  track.addEventListener('transitionend', function (event) {
    if (event.target !== track || event.propertyName !== 'transform') return;
    settleAfterAnimation();
  });

  track.addEventListener('transitioncancel', function (event) {
    if (event.target !== track || event.propertyName !== 'transform') return;
    settleAfterAnimation();
  });

  function endDrag(event) {
    if (!isDragging) return;

    var clickedSlide = pressedSlide;
    isDragging = false;
    pressedSlide = null;
    gallery.classList.remove('is-dragging');

    if (gallery.hasPointerCapture(event.pointerId)) {
      gallery.releasePointerCapture(event.pointerId);
    }

    if (!moved && clickedSlide && gallery.contains(clickedSlide)) {
      if (clickedSlide === activeSlide && clickedSlide.classList.contains('cv-gallery-slide--video')) {
        openVideoLightbox(getSlideVideo(clickedSlide));
        syncActiveVideoHover();
        return;
      }

      snapToSlide(clickedSlide, true);
      return;
    }

    snapToNearest(true);
  }

  gallery.addEventListener('pointerup', endDrag);
  gallery.addEventListener('pointercancel', endDrag);

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    closeSprintInfoPanels(null);
  });

  window.addEventListener('resize', onResize);

  var media = gallery.querySelectorAll('img, video');
  var pending = Array.prototype.filter.call(media, function (item) {
    if (item.tagName === 'IMG') {
      return !item.complete;
    }

    return item.readyState < 1;
  });

  if (!pending.length) {
    boot();
    return;
  }

  var loaded = 0;
  pending.forEach(function (item) {
    function done() {
      loaded += 1;
      if (loaded === pending.length) boot();
    }

    if (item.tagName === 'IMG') {
      item.addEventListener('load', done);
      item.addEventListener('error', done);
      return;
    }

    item.addEventListener('loadeddata', done);
    item.addEventListener('error', done);
  });
}

function syncLightboxPausedState(lightbox) {
  var inner = lightbox.querySelector('.cv-video-lightbox-inner');
  var lightboxVideo = inner.querySelector('video');
  var isPaused = lightboxVideo.paused;

  inner.classList.toggle('is-paused', isPaused);
  inner.setAttribute('aria-label', isPaused ? 'Paused. Tap to play.' : 'Tap to pause.');
}

function toggleLightboxPlayback(lightbox) {
  var lightboxVideo = lightbox.querySelector('.cv-video-lightbox-inner video');

  if (lightboxVideo.paused) {
    playVideoLightbox(lightboxVideo);
  } else {
    lightboxVideo.pause();
  }

  syncLightboxPausedState(lightbox);
}

function openVideoLightbox(sourceVideo) {
  if (!sourceVideo) return;

  var lightbox = document.getElementById('cv-video-lightbox');
  if (!lightbox) return;

  stopGalleryVideo(sourceVideo);

  var lightboxVideo = lightbox.querySelector('video');
  var source = sourceVideo.currentSrc || sourceVideo.src;

  lightboxVideo.pause();
  lightboxVideo.loop = true;
  lightboxVideo.playsInline = true;
  lightboxVideo.controls = false;
  lightboxVideo.muted = false;
  lightboxVideo.volume = 1;
  lightboxVideo.removeAttribute('muted');
  lightbox.hidden = false;
  lightbox.classList.remove('is-open');
  document.body.classList.add('cv-video-lightbox-open');

  var inner = lightbox.querySelector('.cv-video-lightbox-inner');
  inner.classList.remove('is-paused');
  inner.removeAttribute('aria-label');

  function startAtBeginning() {
    seekToStartAndPlay(lightboxVideo, function () {
      syncLightboxPausedState(lightbox);
      requestAnimationFrame(function () {
        lightbox.classList.add('is-open');
      });
    });
  }

  if (lightboxVideo.src !== source) {
    lightboxVideo.src = source;
  }

  if (lightboxVideo.readyState >= 2) {
    startAtBeginning();
    return;
  }

  lightboxVideo.addEventListener('loadeddata', startAtBeginning, { once: true });
  lightboxVideo.load();
}

function closeVideoLightbox() {
  var lightbox = document.getElementById('cv-video-lightbox');
  if (!lightbox) return;

  var lightboxVideo = lightbox.querySelector('video');
  lightboxVideo.pause();
  lightboxVideo.muted = true;
  lightboxVideo.removeAttribute('src');
  lightboxVideo.load();
  lightbox.hidden = true;
  lightbox.classList.remove('is-open');
  lightbox.querySelector('.cv-video-lightbox-inner').classList.remove('is-paused');
  document.body.classList.remove('cv-video-lightbox-open');

  document.querySelectorAll('.cv-gallery-slide--video:not(.is-inactive)').forEach(function (slide) {
    if (slide.matches(':hover')) {
      startGalleryVideo(slide.querySelector('video'));
    }
  });
}

function playVideoLightbox(video) {
  if (!video) return;

  var playAttempt = video.play();
  if (playAttempt && playAttempt.catch) {
    playAttempt.catch(function () {});
  }
}

(function initVideoLightbox() {
  var lightbox = document.getElementById('cv-video-lightbox');
  if (!lightbox) return;

  var inner = lightbox.querySelector('.cv-video-lightbox-inner');
  var lightboxVideo = inner.querySelector('video');

  lightbox.addEventListener('click', function (event) {
    if (event.target === lightbox) {
      closeVideoLightbox();
    }
  });

  inner.addEventListener('click', function (event) {
    event.stopPropagation();
    toggleLightboxPlayback(lightbox);
  });

  lightboxVideo.addEventListener('play', function () {
    syncLightboxPausedState(lightbox);
  });

  lightboxVideo.addEventListener('pause', function () {
    syncLightboxPausedState(lightbox);
  });

  lightbox.querySelector('.cv-video-lightbox-close').addEventListener('click', function (event) {
    event.stopPropagation();
    closeVideoLightbox();
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !lightbox.hidden) {
      closeVideoLightbox();
    }
  });
})();

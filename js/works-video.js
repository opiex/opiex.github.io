(function () {
  document.querySelectorAll('[data-works-video]').forEach(function (frame) {
    var video = frame.querySelector('video');
    if (!video) return;

    frame.addEventListener('mouseenter', function () {
      var playAttempt = video.play();
      if (playAttempt && typeof playAttempt.catch === 'function') {
        playAttempt.catch(function () {});
      }
    });

    frame.addEventListener('mouseleave', function () {
      video.pause();
      video.currentTime = 0;
    });

    frame.addEventListener('click', function () {
      openVideoLightbox(video);
    });
  });

  var lightbox = document.getElementById('cv-video-lightbox');
  if (!lightbox) return;

  var lightboxInner = lightbox.querySelector('.cv-video-lightbox-inner');
  var lightboxVideo = lightbox.querySelector('video');

  lightboxInner.addEventListener('click', function (event) {
    if (event.target !== lightboxInner && event.target !== lightboxVideo) return;
    toggleLightboxPlayback(lightbox);
  });

  lightboxVideo.addEventListener('click', function (event) {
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

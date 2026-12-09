// Profile avatar loop: idle (standing) -> working (laptop + headphones)
// -> idle ... Each clip is 5 s. The status line mirrors the profile:
// "is working" shows while the working clip plays, and clears on idle.
// Two <video> elements are preloaded so the cut between clips is instant.
(function () {
  var circle = document.getElementById('avatar-circle');
  var idle = document.getElementById('video-idle');
  var working = document.getElementById('video-working');
  var status = document.getElementById('avatar-status');

  // Note: no pause() / currentTime resets here. A switch only happens
  // on 'ended', so the clip being shown has ended and play() restarts
  // it from 0 on its own; the clip being hidden has already ended.
  // Resetting currentTime on a loading video aborts its fetch
  // (net::ERR_ABORTED), so it is deliberately avoided.
  function showIdle() {
    circle.classList.remove('working');
    status.textContent = '';
    idle.play().catch(function () {});
  }
  function showWorking() {
    circle.classList.add('working');
    status.textContent = 'is working';
    working.play().catch(function () {});
  }

  idle.addEventListener('ended', showWorking);
  working.addEventListener('ended', showIdle);

  // Start on idle (autoplay attribute already tries; this covers
  // browsers that need an explicit play call).
  showIdle();
})();

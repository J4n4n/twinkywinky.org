// Profile avatar loop: one 25 s video with ALL her states, in order —
//   0–5 s  idle (standing)
//   5–10 s working (laptop + headphones)
//  10–15 s making something (glowing orb)
//  15–20 s milestone (star wand)
//  20–25 s waking (stretch)
// The status line mirrors the profile: "is working" shows only while
// the working segment plays.
(function () {
  var video = document.getElementById('avatar-video');
  var status = document.getElementById('avatar-status');

  video.addEventListener('timeupdate', function () {
    var t = video.currentTime % 25;
    status.textContent = (t >= 5 && t < 10) ? 'is working' : '';
  });

  // Autoplay is set on the element; this covers browsers that need an
  // explicit play call.
  video.play().catch(function () {});
})();

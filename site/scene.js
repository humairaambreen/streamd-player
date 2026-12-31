// Switches one scene between its original sound and the dub, without losing its place.
const film = document.getElementById("film");
const dub = document.getElementById("dub");
const buttons = [...document.querySelectorAll(".voices button")];

function choose(voice) {
  const hindi = voice === "hindi";
  film.muted = hindi;
  dub.muted = !hindi;
  dub.currentTime = film.currentTime;
  for (const b of buttons) b.setAttribute("aria-pressed", b.dataset.voice === voice);
}
for (const b of buttons) {
  b.onclick = () => {
    choose(b.dataset.voice);
    film.play();
  };
}
film.onclick = () => (film.paused ? film.play() : film.pause());
film.onplay = () => dub.play();
film.onpause = () => dub.pause();
film.onseeked = () => (dub.currentTime = film.currentTime);
film.ontimeupdate = () => {
  if (Math.abs(dub.currentTime - film.currentTime) > 0.15) dub.currentTime = film.currentTime;
};

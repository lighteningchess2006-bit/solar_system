(() => {
  const player = document.querySelector("[data-nocturne-player]");
  if (!player) return;

  // Musopen recording (CC0): https://commons.wikimedia.org/wiki/File:Nocturne_Op._9_no._2_in_E_flat_major.mp3
  const recording = new URL("assets/chopin-nocturne-op9-no2.mp3", document.currentScript.src);
  const title = "Chopin’s Nocturne in E-flat major, Op. 9 No. 2";
  const audio = document.createElement("audio");
  audio.preload = "none";
  audio.volume = 0.55;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "nocturne-player__button";

  const status = document.createElement("span");
  status.className = "nocturne-player__status";
  status.setAttribute("role", "status");
  player.append(button, audio, status);

  function updateButton() {
    const action = audio.paused || audio.ended ? "Play" : "Pause";
    button.textContent = `${action} Nocturne`;
    button.title = `${action} ${title}`;
  }

  function showPlaybackError() {
    audio.pause();
    status.textContent = "Music couldn’t play. Try again.";
    updateButton();
  }

  for (const event of ["play", "pause", "ended"]) {
    audio.addEventListener(event, updateButton);
  }
  audio.addEventListener("error", showPlaybackError);
  updateButton();

  button.addEventListener("click", async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }

    status.textContent = "";
    if (!audio.hasAttribute("src")) audio.src = recording.href;
    else if (audio.error) audio.load();

    try {
      await audio.play();
    } catch (error) {
      if (error.name !== "AbortError") showPlaybackError();
    }
  });

  window.addEventListener("pagehide", () => audio.pause());
})();

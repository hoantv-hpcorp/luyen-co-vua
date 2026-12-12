import correctUrl from "./assets/sounds/correct.wav";
import hopUrl from "./assets/sounds/hop.wav";
import wrongUrl from "./assets/sounds/wrong.wav";

function sound(url: string) {
  let audio: HTMLAudioElement | undefined;
  return () => {
    audio ??= new Audio(url);
    audio.currentTime = 0;
    // a browser may refuse to play: the game goes on silently
    audio.play().catch(() => {});
  };
}

export const playCorrect = sound(correctUrl);
export const playWrong = sound(wrongUrl);
export const playHop = sound(hopUrl);

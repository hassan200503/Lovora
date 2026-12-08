export type HomeScene = {
  id: string;
  src: string;
  poster: string;
  label: string;
  title: string;
  caption: string;
  alt: string;
};

const loops = "/media/loops/home";

/**
 * Three self-hosted, sound-off loops made for the signed-in stage. The files
 * are short, darkly graded and compressed for the hero (< 400 KB each), so the
 * first frame paints from the preloaded poster and motion can follow almost
 * immediately. The day of the journey chooses the opening scene; the couple
 * can move between moods without ever loading more than one video at a time.
 */
export const HOME_SCENES = [
  {
    id: "dusk-watching",
    src: `${loops}/dusk-watching.mp4`,
    poster: `${loops}/dusk-watching.jpg`,
    label: "Rooftop",
    title: "The long way home",
    caption: "The city, the dog, and nowhere else to be.",
    alt: "A couple and their dog on a rooftop at sunset, looking over the city.",
  },
  {
    id: "sunset-embrace",
    src: `${loops}/sunset-embrace.mp4`,
    poster: `${loops}/sunset-embrace.jpg`,
    label: "Dusk",
    title: "The golden hour",
    caption: "A promise, made quietly at the edge of the day.",
    alt: "Two people holding each other in silhouette against a burning sunset.",
  },
  {
    id: "hands",
    src: `${loops}/hands.mp4`,
    poster: `${loops}/hands.jpg`,
    label: "Near",
    title: "The promise",
    caption: "Still holding on, after all this time.",
    alt: "A close-up of two hands held together.",
  },
] as const satisfies readonly HomeScene[];

/** A stable scene for a given day, so the stage feels new each morning. */
export function homeSceneFor(seed: number): number {
  const safe = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : 0;
  return safe % HOME_SCENES.length;
}

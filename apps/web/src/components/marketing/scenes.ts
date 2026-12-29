export type Scene = {
  id: string;
  src: string;
  poster: string;
  title: string;
  label: string;
  caption: string;
  alt: string;
};

const loops = "/media/loops";

export const HERO_SCENES = [
  {
    id: "sunset-embrace",
    src: `${loops}/sunset-embrace.mp4`,
    poster: `${loops}/sunset-embrace.jpg`,
    title: "The Golden Hour",
    label: "01 · Dusk",
    caption: "A promise, made quietly at the edge of the day.",
    alt: "A couple silhouetted against a burning orange sunset.",
  },
  {
    id: "spring-blossom",
    src: `${loops}/spring-blossom.mp4`,
    poster: `${loops}/spring-blossom.jpg`,
    title: "April, Again",
    label: "02 · Spring",
    caption: "The whole world in bloom, and only one face worth noticing.",
    alt: "Pink cherry blossom branches against a clear spring sky.",
  },
  {
    id: "dusk-watching",
    src: `${loops}/dusk-watching.mp4`,
    poster: `${loops}/dusk-watching.jpg`,
    title: "The Long Way Home",
    label: "03 · Golden hour",
    caption: "The city, the dog, and nowhere else to be.",
    alt: "A couple and their dog sitting together on a rooftop at sunset.",
  },
  {
    id: "coast-walk",
    src: `${loops}/coast-walk.mp4`,
    poster: `${loops}/coast-walk.jpg`,
    title: "The Shore",
    label: "04 · Evening",
    caption: "Salt air, wet sand, and no plans at all.",
    alt: "A couple walking hand in hand along a beach at dusk.",
  },
  {
    id: "first-dance",
    src: `${loops}/first-dance.mp4`,
    poster: `${loops}/first-dance.jpg`,
    title: "The First Dance",
    label: "05 · Nightfall",
    caption: "A crowded street, and only you in focus.",
    alt: "A couple dancing together in warm evening light on a city street.",
  },
  {
    id: "hands",
    src: `${loops}/hands.mp4`,
    poster: `${loops}/hands.jpg`,
    title: "The Promise",
    label: "06 · Close",
    caption: "Still holding on, after all this time.",
    alt: "A close-up of two hands held together.",
  },
] as const satisfies readonly Scene[];

export const REEL_SCENES = [
  {
    id: "rain-heart",
    src: `${loops}/rain-heart.mp4`,
    poster: `${loops}/rain-heart.jpg`,
    title: "Rain, 11pm",
    label: "Scene 01 · A window, after midnight",
    caption: "One small heart drawn against the weather.",
    alt: "A finger drawing a heart on a rain-covered window.",
  },
  {
    id: "lavender-field",
    src: `${loops}/lavender-field.mp4`,
    poster: `${loops}/lavender-field.jpg`,
    title: "The Field",
    label: "Scene 02 · Summer, somewhere south",
    caption: "They walked until the noise fell away.",
    alt: "A couple walking through a lavender field on a summer day.",
  },
  {
    id: "golden-years",
    src: `${loops}/golden-years.mp4`,
    poster: `${loops}/golden-years.jpg`,
    title: "The Bench",
    label: "Scene 03 · A park, late afternoon",
    caption: "The best kind of love grows older, not smaller.",
    alt: "An older couple embracing in a green park.",
  },
  {
    id: "street-walk",
    src: `${loops}/street-walk.mp4`,
    poster: `${loops}/street-walk.jpg`,
    title: "Platform Four",
    label: "Scene 04 · A town, on the way out",
    caption: "No destination worth mentioning. Together was the point.",
    alt: "A couple walking away from the camera at sunset.",
  },
  {
    id: "spring-blossom",
    src: `${loops}/spring-blossom.mp4`,
    poster: `${loops}/spring-blossom.jpg`,
    title: "April, Again",
    label: "Scene 05 · The garden",
    caption: "Every year it comes back. So do we.",
    alt: "Cherry blossom branches in full bloom.",
  },
  {
    id: "first-dance",
    src: `${loops}/first-dance.mp4`,
    poster: `${loops}/first-dance.jpg`,
    title: "The Last Dance",
    label: "Scene 06 · The street, at sunset",
    caption: "The song ended. They stayed.",
    alt: "A couple dancing on a sunlit street.",
  },
] as const satisfies readonly Scene[];

/**
 * The sign-in and welcome stages shuffle the whole library instead of walking
 * it in order: every visit opens on a different frame of the same story.
 */
export const AUTH_SCENES = [
  {
    id: "sunset-embrace",
    src: `${loops}/sunset-embrace.mp4`,
    poster: `${loops}/sunset-embrace.jpg`,
    title: "The Golden Hour",
    label: "Dusk · The first promise",
    caption: "A promise, made quietly at the edge of the day.",
    alt: "A couple silhouetted against a burning orange sunset.",
  },
  {
    id: "spring-blossom",
    src: `${loops}/spring-blossom.mp4`,
    poster: `${loops}/spring-blossom.jpg`,
    title: "April, Again",
    label: "Spring · The garden",
    caption: "The whole world in bloom, and only one face worth noticing.",
    alt: "Pink cherry blossom branches against a clear spring sky.",
  },
  {
    id: "dusk-watching",
    src: `${loops}/dusk-watching.mp4`,
    poster: `${loops}/dusk-watching.jpg`,
    title: "The Long Way Home",
    label: "Rooftops · Golden hour",
    caption: "The city, the dog, and nowhere else to be.",
    alt: "A couple and their dog sitting together on a rooftop at sunset.",
  },
  {
    id: "coast-walk",
    src: `${loops}/coast-walk.mp4`,
    poster: `${loops}/coast-walk.jpg`,
    title: "Salt & Silence",
    label: "The shore · Evening",
    caption: "Salt air, wet sand, and no plans at all.",
    alt: "A couple walking hand in hand along a beach at dusk.",
  },
  {
    id: "first-dance",
    src: `${loops}/first-dance.mp4`,
    poster: `${loops}/first-dance.jpg`,
    title: "The First Dance",
    label: "The street · Nightfall",
    caption: "A crowded street, and only you in focus.",
    alt: "A couple dancing together in warm evening light on a city street.",
  },
  {
    id: "hands",
    src: `${loops}/hands.mp4`,
    poster: `${loops}/hands.jpg`,
    title: "Still Holding On",
    label: "Close · The promise",
    caption: "After all this time, the same hand.",
    alt: "A close-up of two hands held together.",
  },
  {
    id: "rain-heart",
    src: `${loops}/rain-heart.mp4`,
    poster: `${loops}/rain-heart.jpg`,
    title: "Rain, 11pm",
    label: "A window · After midnight",
    caption: "One small heart drawn against the weather.",
    alt: "A finger drawing a heart on a rain-covered window.",
  },
  {
    id: "lavender-field",
    src: `${loops}/lavender-field.mp4`,
    poster: `${loops}/lavender-field.jpg`,
    title: "The Field",
    label: "Summer · Somewhere south",
    caption: "They walked until the noise fell away.",
    alt: "A couple walking through a lavender field on a summer day.",
  },
  {
    id: "golden-years",
    src: `${loops}/golden-years.mp4`,
    poster: `${loops}/golden-years.jpg`,
    title: "The Bench",
    label: "The park · Late afternoon",
    caption: "The best kind of love grows older, not smaller.",
    alt: "An older couple embracing in a green park.",
  },
  {
    id: "street-walk",
    src: `${loops}/street-walk.mp4`,
    poster: `${loops}/street-walk.jpg`,
    title: "Platform Four",
    label: "A town · On the way out",
    caption: "No destination worth mentioning. Together was the point.",
    alt: "A couple walking away from the camera at sunset.",
  },
] as const satisfies readonly Scene[];

export const QUOTE_SCENES = [
  HERO_SCENES[1],
  HERO_SCENES[5],
  REEL_SCENES[1],
] as const satisfies readonly Scene[];

export const MARQUEE_SCENES = [
  HERO_SCENES[0],
  HERO_SCENES[1],
  HERO_SCENES[2],
  HERO_SCENES[3],
  HERO_SCENES[4],
  HERO_SCENES[5],
  REEL_SCENES[0],
  REEL_SCENES[1],
  REEL_SCENES[2],
  REEL_SCENES[3],
] as const;

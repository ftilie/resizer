export interface Sample {
  name: string;
  src: string;
  /** The image after content-aware resizing to a square in this app. */
  carvedSrc: string;
  width: number;
  height: number;
  alt: string;
  /** Who made it, for images that come from someone else. */
  credit?: Credit;
}

interface Credit {
  author: string;
  page: string;
  license: string;
  licensePage: string;
}

const UNSPLASH = { license: "Unsplash License", licensePage: "https://unsplash.com/license" };

/**
 * Images to try the editor with. The first one shows until another is pointed at:
 * its subjects are far apart, so a centered crop cuts both of them.
 */
export const SAMPLES: readonly Sample[] = [
  {
    name: "Night balloon",
    src: "/demo/night-balloon.webp",
    carvedSrc: "/demo/night-balloon-content-aware.webp",
    width: 2000,
    height: 1200,
    alt: "Illustration of a red balloon and a sailboat under the moon",
  },
  {
    name: "Yellow wall",
    src: "/demo/wall.webp",
    carvedSrc: "/demo/wall-content-aware.webp",
    width: 2400,
    height: 1600,
    alt: "A person walking along a bright yellow wall",
    credit: { author: "Rodion Kutsaev", page: "https://unsplash.com/photos/IJ25m7fXqtk", ...UNSPLASH },
  },
  {
    name: "Canoe",
    src: "/demo/canoe.webp",
    carvedSrc: "/demo/canoe-content-aware.webp",
    width: 2400,
    height: 1596,
    alt: "Two people in a canoe on a green lake",
    credit: { author: "Matthew Clark", page: "https://unsplash.com/photos/_IMinUHfUs0", ...UNSPLASH },
  },
  {
    name: "Lighthouse",
    src: "/demo/lighthouse.webp",
    carvedSrc: "/demo/lighthouse-content-aware.webp",
    width: 1600,
    height: 2391,
    alt: "A lighthouse at dusk",
    credit: { author: "Joshua Hibbert", page: "https://unsplash.com/photos/Pn6iimgM-wo", ...UNSPLASH },
  },
  {
    name: "Puppy",
    src: "/demo/puppy.webp",
    carvedSrc: "/demo/puppy-content-aware.webp",
    width: 2400,
    height: 1600,
    alt: "Two hands holding up a French bulldog puppy",
    credit: {
      author: "Brooke Cagle",
      page: "https://commons.wikimedia.org/wiki/File:Brooke_Cagle_2017_(Unsplash).jpg",
      license: "CC0",
      licensePage: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
  },
];

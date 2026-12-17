export interface Friend {
  blogURL: string;
  avatarURL: string;
  title: string;
  description: string;
}

export const FRIENDS: Friend[] = [
  {
    blogURL: "https://blog.longlin.tech/",
    avatarURL:
      "https://avatars.githubusercontent.com/u/110278150?s=400&u=1cc03388b1a41b5d409de8c19b6d8a356d686b78&v=4",
    title: "longlin's 个人小站",
    description: "Simple is Complex.",
  },
  {
    blogURL: "https://blog.stv.pm/",
    avatarURL: "https://avatars.githubusercontent.com/u/113920720?v=4",
    title: "Steven Lynn's Blog",
    description: "Steven Lynn的个人博客",
  },
  {
    blogURL: "https://observatoryx.vercel.app/",
    avatarURL:
      "https://observatoryx.vercel.app/_astro/IMG_7218.B5FsYGDl_1NB5Au.webp",
    title: "ObservatoryX",
    description: "天文观测站",
  },
  {
    blogURL: "https://hakadao.cc",
    avatarURL: "https://avatars.githubusercontent.com/u/33394391?v=4",
    title: "Hakadao",
    description: "whoami",
  },
];

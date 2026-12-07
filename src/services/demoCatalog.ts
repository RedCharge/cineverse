import type {
  MediaType,
  TmdbCredits,
  TmdbMediaItem,
  TmdbPaginatedResponse,
  TmdbPersonDetail,
  TmdbSeasonDetail,
  TmdbVideo,
  TmdbWatchProviderCountry,
} from '../types/cineverse';

const IMG_DUNE = '/src/assets/images/hero_dune_horizon_1796560535678.jpg';
const IMG_WITCHER = '/src/assets/images/hero_witcher_cliff_1796560539299.jpg';
const IMG_EMERALD = '/src/assets/images/hero_emerald_thriller_1796560537542.jpg';
const POSTER_SCIFI = '/src/assets/images/poster_sci_fi_odyssey_1796560537003.jpg';
const POSTER_HORROR = '/src/assets/images/poster_midnight_horror_1796560537802.jpg';
const POSTER_ANIMATED = '/src/assets/images/poster_animated_adventure_1796560537576.jpg';

function makePosterSvg(title: string, c1: string, c2: string, accent: string, subtitle: string): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 26);
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 22);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="35%" r="55%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="600" fill="url(#bg)"/>
    <rect width="400" height="600" fill="url(#glow)"/>
    <circle cx="200" cy="215" r="88" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
    <circle cx="200" cy="215" r="52" fill="${accent}" fill-opacity="0.16"/>
    <text x="32" y="492" fill="#FFFFFF" fill-opacity="0.72" font-family="sans-serif" font-size="16" font-weight="600" letter-spacing="2">${safeSub.toUpperCase()}</text>
    <text x="32" y="534" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="800">${safeTitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeBackdropSvg(title: string, c1: string, c2: string, accent: string): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 30);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
      <radialGradient id="gl" cx="65%" cy="40%" r="50%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#bg)"/>
    <rect width="1280" height="720" fill="url(#gl)"/>
    <path d="M0 540 Q 320 440 640 520 T 1280 490 L 1280 720 L 0 720 Z" fill="#000000" fill-opacity="0.35"/>
    <text x="72" y="640" fill="#FFFFFF" fill-opacity="0.22" font-family="sans-serif" font-size="44" font-weight="800">${safeTitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeAvatarSvg(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="${bg}"/><text x="80" y="96" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="56" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_MOVIES: TmdbMediaItem[] = [
  {
    id: 335984,
    media_type: 'movie',
    title: 'Blade Runner 2049',
    tagline: 'The key to the future is finally unearthed.',
    overview:
      "Young Blade Runner K's discovery of a long-buried secret leads him to track down former Blade Runner Rick Deckard, who's been missing for thirty years.",
    poster_path: POSTER_SCIFI,
    backdrop_path: IMG_DUNE,
    release_date: '2017-10-04',
    vote_average: 8.1,
    vote_count: 13450,
    popularity: 185.4,
    runtime: 164,
    genre_ids: [878, 18, 28],
    genres: [
      { id: 878, name: 'Science Fiction' },
      { id: 18, name: 'Drama' },
      { id: 28, name: 'Action' },
    ],
    production_companies: [
      { id: 1, name: 'Alcon Entertainment', logo_path: null, origin_country: 'US' },
      { id: 2, name: 'Columbia Pictures', logo_path: null, origin_country: 'US' },
    ],
  },
  {
    id: 559969,
    media_type: 'movie',
    title: 'El Camino: A Breaking Bad Movie',
    tagline: 'Free Jesse Pinkman.',
    overview:
      'In the wake of his dramatic escape from captivity, Jesse Pinkman must come to terms with his past in order to forge some kind of future.',
    poster_path: makePosterSvg('El Camino', '#2B1E14', '#0F0B08', '#E08E45', 'Crime Thriller'),
    backdrop_path: IMG_DUNE,
    release_date: '2019-10-11',
    vote_average: 7.3,
    vote_count: 5120,
    popularity: 120.2,
    runtime: 122,
    genre_ids: [53, 18, 80],
    genres: [
      { id: 53, name: 'Thriller' },
      { id: 18, name: 'Drama' },
      { id: 80, name: 'Crime' },
    ],
    production_companies: [{ id: 3, name: 'Sony Pictures Television', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 585,
    media_type: 'movie',
    title: 'Monsters, Inc.',
    tagline: 'We scare because we care.',
    overview:
      'Lovable Sulley and his wisecracking sidekick Mike Wazowski discover a little human girl has wandered into Monstropolis, turning their world upside down.',
    poster_path: POSTER_ANIMATED,
    backdrop_path: makeBackdropSvg('Monsters, Inc.', '#102A43', '#1E3A5F', '#38BDF8'),
    release_date: '2001-11-01',
    vote_average: 7.8,
    vote_count: 18200,
    popularity: 142.8,
    runtime: 92,
    genre_ids: [16, 35, 12],
    genres: [
      { id: 16, name: 'Animation' },
      { id: 35, name: 'Comedy' },
      { id: 12, name: 'Adventure' },
    ],
    production_companies: [{ id: 4, name: 'Pixar Animation Studios', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 693134,
    media_type: 'movie',
    title: 'Dune: Part Two',
    tagline: 'Long live the fighters.',
    overview:
      'Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.',
    poster_path: POSTER_SCIFI,
    backdrop_path: IMG_DUNE,
    release_date: '2024-02-27',
    vote_average: 8.3,
    vote_count: 8900,
    popularity: 240.5,
    runtime: 166,
    genre_ids: [878, 12, 28],
    genres: [
      { id: 878, name: 'Science Fiction' },
      { id: 12, name: 'Adventure' },
      { id: 28, name: 'Action' },
    ],
    production_companies: [{ id: 5, name: 'Legendary Pictures', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 726208,
    media_type: 'movie',
    title: 'Cadaver',
    tagline: 'When starvation hits, humanity fades.',
    overview:
      'In the aftermath of a nuclear disaster, a starving family attends a charitable dinner at a grand hotel—only to realize the audience is part of the show.',
    poster_path: POSTER_HORROR,
    backdrop_path: IMG_EMERALD,
    release_date: '2020-10-22',
    vote_average: 6.4,
    vote_count: 1120,
    popularity: 92.1,
    runtime: 86,
    genre_ids: [27, 53, 18],
    genres: [
      { id: 27, name: 'Horror' },
      { id: 53, name: 'Thriller' },
      { id: 18, name: 'Drama' },
    ],
    production_companies: [{ id: 6, name: 'Motion Blur', logo_path: null, origin_country: 'NO' }],
  },
  {
    id: 157336,
    media_type: 'movie',
    title: 'Interstellar',
    tagline: 'Mankind was born on Earth. It was never meant to die here.',
    overview:
      'The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel.',
    poster_path: POSTER_SCIFI,
    backdrop_path: makeBackdropSvg('Interstellar', '#0B1021', '#1D2948', '#F59E0B'),
    release_date: '2014-11-05',
    vote_average: 8.4,
    vote_count: 34500,
    popularity: 210.0,
    runtime: 169,
    genre_ids: [878, 12, 18],
    genres: [
      { id: 878, name: 'Science Fiction' },
      { id: 12, name: 'Adventure' },
      { id: 18, name: 'Drama' },
    ],
    production_companies: [{ id: 7, name: 'Syncopy', logo_path: null, origin_country: 'GB' }],
  },
  {
    id: 569094,
    media_type: 'movie',
    title: 'Spider-Man: Across the Spider-Verse',
    tagline: "It's how you wear the mask that matters.",
    overview:
      'After reuniting with Gwen Stacy, Brooklyn’s full-time, friendly neighborhood Spider-Man is catapulted across the Multiverse.',
    poster_path: POSTER_ANIMATED,
    backdrop_path: makeBackdropSvg('Across the Spider-Verse', '#250D2E', '#0F172A', '#EF4444'),
    release_date: '2023-05-31',
    vote_average: 8.4,
    vote_count: 6800,
    popularity: 174.3,
    runtime: 140,
    genre_ids: [16, 28, 12],
    genres: [
      { id: 16, name: 'Animation' },
      { id: 28, name: 'Action' },
      { id: 12, name: 'Adventure' },
    ],
    production_companies: [{ id: 8, name: 'Sony Pictures Animation', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 666277,
    media_type: 'movie',
    title: 'Past Lives',
    tagline: 'What if this is a past life as well?',
    overview:
      'Nora and Hae Sung, two deeply connected childhood friends, are wrested apart after Nora’s family emigrates from South Korea. Twenty years later, they reunite for one fateful week.',
    poster_path: makePosterSvg('Past Lives', '#1F2937', '#111827', '#F472B6', 'Romantic Drama'),
    backdrop_path: makeBackdropSvg('Past Lives', '#1E293B', '#0F172A', '#EC4899'),
    release_date: '2023-06-02',
    vote_average: 7.9,
    vote_count: 2100,
    popularity: 88.4,
    runtime: 106,
    genre_ids: [10749, 18],
    genres: [
      { id: 10749, name: 'Romance' },
      { id: 18, name: 'Drama' },
    ],
    production_companies: [{ id: 9, name: 'A24', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 515001,
    media_type: 'movie',
    title: 'Free Solo',
    tagline: 'No ropes. No fear.',
    overview:
      'Follow Alex Honnold as he becomes the first person to ever free solo climb Yosemite’s 3,000-foot high El Capitan wall without ropes or safety gear.',
    poster_path: makePosterSvg('Free Solo', '#1C2532', '#0E131B', '#FBBF24', 'Documentary'),
    backdrop_path: IMG_WITCHER,
    release_date: '2018-09-28',
    vote_average: 8.0,
    vote_count: 1940,
    popularity: 64.2,
    runtime: 100,
    genre_ids: [99, 12],
    genres: [
      { id: 99, name: 'Documentary' },
      { id: 12, name: 'Adventure' },
    ],
    production_companies: [{ id: 10, name: 'National Geographic', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 940551,
    media_type: 'movie',
    title: 'Solaris Horizon',
    tagline: 'Beyond the outer rim awaits first contact.',
    overview:
      'An orbital research crew intercepts a rhythmic harmonic signal orbiting a rogue ice moon, sparking a race against time before solar flares sever communication.',
    poster_path: POSTER_SCIFI,
    backdrop_path: IMG_DUNE,
    release_date: '2026-12-18',
    vote_average: 7.7,
    vote_count: 420,
    popularity: 112.0,
    runtime: 132,
    genre_ids: [878, 53],
    genres: [
      { id: 878, name: 'Science Fiction' },
      { id: 53, name: 'Thriller' },
    ],
    production_companies: [{ id: 11, name: 'CineVerse Originals', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 940552,
    media_type: 'movie',
    title: 'Midnight at Blackwood',
    tagline: 'Some doors are locked from the inside.',
    overview:
      'A restoration architect hired to inventory an abandoned coastal estate discovers hidden acoustic corridors recording whispers from decades past.',
    poster_path: POSTER_HORROR,
    backdrop_path: IMG_EMERALD,
    release_date: '2026-11-20',
    vote_average: 7.4,
    vote_count: 680,
    popularity: 96.5,
    runtime: 108,
    genre_ids: [27, 53],
    genres: [
      { id: 27, name: 'Horror' },
      { id: 53, name: 'Thriller' },
    ],
    production_companies: [{ id: 12, name: 'Northwind Pictures', logo_path: null, origin_country: 'GB' }],
  },
  {
    id: 940553,
    media_type: 'movie',
    title: 'Late Night Encore',
    tagline: 'One stage. One unforgettable mistake.',
    overview:
      'Two rival touring comedians accidentally book the same sold-out European theater tour and must share a single tour bus across six countries.',
    poster_path: makePosterSvg('Late Night Encore', '#311B33', '#15101F', '#F59E0B', 'Comedy'),
    backdrop_path: makeBackdropSvg('Late Night Encore', '#311B33', '#111827', '#F59E0B'),
    release_date: '2026-09-14',
    vote_average: 7.5,
    vote_count: 540,
    popularity: 85.1,
    runtime: 104,
    genre_ids: [35, 10749],
    genres: [
      { id: 35, name: 'Comedy' },
      { id: 10749, name: 'Romance' },
    ],
    production_companies: [{ id: 13, name: 'Brightlight Films', logo_path: null, origin_country: 'US' }],
  },
];

export const DEMO_TV_SHOWS: TmdbMediaItem[] = [
  {
    id: 71912,
    media_type: 'tv',
    name: 'The Witcher',
    tagline: 'The worst monsters are the ones we create.',
    overview:
      'Geralt of Rivia, a mutated monster-hunter for hire, journeys toward his destiny in a turbulent world where people often prove more wicked than beasts.',
    poster_path: makePosterSvg('The Witcher', '#1C222B', '#0D1014', '#94A3B8', 'Dark Fantasy'),
    backdrop_path: IMG_WITCHER,
    first_air_date: '2019-12-20',
    vote_average: 8.1,
    vote_count: 5890,
    popularity: 265.3,
    number_of_seasons: 3,
    number_of_episodes: 24,
    genre_ids: [10759, 10765, 18],
    genres: [
      { id: 10759, name: 'Action & Adventure' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
      { id: 18, name: 'Drama' },
    ],
    seasons: [
      { id: 101, name: 'Season 1', overview: 'Geralt, Yennefer, and Ciri cross paths across the Continent.', poster_path: POSTER_HORROR, season_number: 1, episode_count: 8, air_date: '2019-12-20' },
      { id: 102, name: 'Season 2', overview: 'Geralt protects Ciri at Kaer Morhen.', poster_path: POSTER_HORROR, season_number: 2, episode_count: 8, air_date: '2021-12-17' },
    ],
    production_companies: [{ id: 20, name: 'Sean Daniel Company', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 81356,
    media_type: 'tv',
    name: 'Ratched',
    tagline: 'Every monster has a story.',
    overview:
      'In 1947, Mildred Ratched arrives in Northern California to seek employment at a leading psychiatric hospital where new and unsettling experiments have begun.',
    poster_path: makePosterSvg('Ratched', '#062C24', '#081214', '#10B981', 'Psychological Drama'),
    backdrop_path: IMG_EMERALD,
    first_air_date: '2020-09-18',
    vote_average: 7.7,
    vote_count: 1450,
    popularity: 145.6,
    number_of_seasons: 1,
    number_of_episodes: 8,
    genre_ids: [80, 18, 9648],
    genres: [
      { id: 80, name: 'Crime' },
      { id: 18, name: 'Drama' },
      { id: 9648, name: 'Mystery' },
    ],
    seasons: [
      { id: 201, name: 'Season 1', overview: 'Nurse Mildred Ratched begins work at Lucia State Hospital.', poster_path: null, season_number: 1, episode_count: 8, air_date: '2020-09-18' },
    ],
    production_companies: [{ id: 21, name: 'Ryan Murphy Productions', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 72844,
    media_type: 'tv',
    name: 'The Haunting of Hill House',
    tagline: 'No live organism can continue for long to exist sanely under conditions of absolute reality.',
    overview:
      'Flashing between past and present, a fractured family confronts haunting memories of their old home and the terrifying events that drove them from it.',
    poster_path: POSTER_HORROR,
    backdrop_path: makeBackdropSvg('Hill House', '#111827', '#090D16', '#60A5FA'),
    first_air_date: '2018-10-12',
    vote_average: 8.1,
    vote_count: 2300,
    popularity: 132.4,
    number_of_seasons: 1,
    number_of_episodes: 10,
    genre_ids: [9648, 18, 10765],
    genres: [
      { id: 9648, name: 'Mystery' },
      { id: 18, name: 'Drama' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
    ],
    seasons: [
      { id: 301, name: 'Season 1', overview: 'The Crain siblings reunite after decades away from Hill House.', poster_path: POSTER_HORROR, season_number: 1, episode_count: 10, air_date: '2018-10-12' },
    ],
    production_companies: [{ id: 22, name: 'Amblin Television', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 66732,
    media_type: 'tv',
    name: 'Stranger Things',
    tagline: 'Every ending has a beginning.',
    overview:
      'When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces, and one strange little girl.',
    poster_path: makePosterSvg('Stranger Things', '#2A0B12', '#0D0E15', '#EF4444', 'Sci-Fi Mystery'),
    backdrop_path: makeBackdropSvg('Stranger Things', '#2A0B12', '#0B0D14', '#EF4444'),
    first_air_date: '2016-07-15',
    vote_average: 8.6,
    vote_count: 17400,
    popularity: 280.1,
    number_of_seasons: 4,
    number_of_episodes: 34,
    genre_ids: [18, 10765, 9648],
    genres: [
      { id: 18, name: 'Drama' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
      { id: 9648, name: 'Mystery' },
    ],
    seasons: [
      { id: 401, name: 'Season 1', overview: 'The disappearance of Will Byers.', poster_path: null, season_number: 1, episode_count: 8, air_date: '2016-07-15' },
      { id: 402, name: 'Season 4', overview: 'A new darkness rises in Hawkins.', poster_path: null, season_number: 4, episode_count: 9, air_date: '2022-05-27' },
    ],
    production_companies: [{ id: 23, name: '21 Laps Entertainment', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 95396,
    media_type: 'tv',
    name: 'Severance',
    tagline: 'We are different people inside.',
    overview:
      'Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.',
    poster_path: makePosterSvg('Severance', '#112233', '#09111A', '#38BDF8', 'Sci-Fi Thriller'),
    backdrop_path: IMG_EMERALD,
    first_air_date: '2022-02-18',
    vote_average: 8.4,
    vote_count: 1850,
    popularity: 168.0,
    number_of_seasons: 2,
    number_of_episodes: 19,
    genre_ids: [18, 9648, 10765],
    genres: [
      { id: 18, name: 'Drama' },
      { id: 9648, name: 'Mystery' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
    ],
    seasons: [
      { id: 501, name: 'Season 1', overview: 'Welcome to Lumon Industries.', poster_path: null, season_number: 1, episode_count: 9, air_date: '2022-02-18' },
    ],
    production_companies: [{ id: 24, name: 'Red Hour Productions', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 100088,
    media_type: 'tv',
    name: 'The Last of Us',
    tagline: 'When you are lost in the darkness, look for the light.',
    overview:
      'Twenty years after modern civilization has been destroyed, Joel, a hardened survivor, is hired to smuggle Ellie, a 14-year-old girl, out of an oppressive quarantine zone.',
    poster_path: makePosterSvg('The Last of Us', '#1E241B', '#0E120D', '#A3E635', 'Survival Drama'),
    backdrop_path: IMG_WITCHER,
    first_air_date: '2023-01-15',
    vote_average: 8.6,
    vote_count: 5100,
    popularity: 195.4,
    number_of_seasons: 2,
    number_of_episodes: 16,
    genre_ids: [18, 10759],
    genres: [
      { id: 18, name: 'Drama' },
      { id: 10759, name: 'Action & Adventure' },
    ],
    seasons: [
      { id: 601, name: 'Season 1', overview: 'A cross-country journey across post-pandemic America.', poster_path: null, season_number: 1, episode_count: 9, air_date: '2023-01-15' },
    ],
    production_companies: [{ id: 25, name: 'HBO', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 1668,
    media_type: 'tv',
    name: 'Friends',
    tagline: "I'll be there for you.",
    overview:
      'Follows the personal and professional lives of six twenty to thirty-something-year-old friends living in the Manhattan borough of New York City.',
    poster_path: makePosterSvg('Friends', '#2D2036', '#161221', '#FBBF24', 'Classic Sitcom'),
    backdrop_path: makeBackdropSvg('Friends', '#2D2036', '#14151E', '#FBBF24'),
    first_air_date: '1994-09-22',
    vote_average: 8.4,
    vote_count: 7900,
    popularity: 158.0,
    number_of_seasons: 10,
    number_of_episodes: 236,
    genre_ids: [35, 18],
    genres: [
      { id: 35, name: 'Comedy' },
      { id: 18, name: 'Drama' },
    ],
    seasons: [
      { id: 701, name: 'Season 1', overview: 'Central Perk beginnings.', poster_path: null, season_number: 1, episode_count: 24, air_date: '1994-09-22' },
    ],
    production_companies: [{ id: 26, name: 'Warner Bros. Television', logo_path: null, origin_country: 'US' }],
  },
  {
    id: 94605,
    media_type: 'tv',
    name: 'Arcane',
    tagline: 'Every legend has a beginning.',
    overview:
      'Amid the stark discord of twin cities Piltover and Zaun, two sisters fight on rival sides of a war between magic technologies and clashing convictions.',
    poster_path: POSTER_ANIMATED,
    backdrop_path: makeBackdropSvg('Arcane', '#171C3A', '#2B1238', '#38BDF8'),
    first_air_date: '2021-11-06',
    vote_average: 8.8,
    vote_count: 4600,
    popularity: 192.0,
    number_of_seasons: 2,
    number_of_episodes: 18,
    genre_ids: [16, 10759, 10765],
    genres: [
      { id: 16, name: 'Animation' },
      { id: 10759, name: 'Action & Adventure' },
      { id: 10765, name: 'Sci-Fi & Fantasy' },
    ],
    seasons: [
      { id: 801, name: 'Season 1', overview: 'The rise of Hextech and the divide of Zaun.', poster_path: POSTER_ANIMATED, season_number: 1, episode_count: 9, air_date: '2021-11-06' },
    ],
    production_companies: [{ id: 27, name: 'Fortiche Production', logo_path: null, origin_country: 'FR' }],
  },
];

export const DEMO_ALL_MEDIA: TmdbMediaItem[] = [
  DEMO_TV_SHOWS[0], // The Witcher
  DEMO_MOVIES[0],   // Blade Runner 2049
  DEMO_TV_SHOWS[1], // Ratched
  DEMO_MOVIES[3],   // Dune: Part Two
  DEMO_TV_SHOWS[2], // Haunting of Hill House
  DEMO_MOVIES[1],   // El Camino
  DEMO_TV_SHOWS[3], // Stranger Things
  DEMO_MOVIES[2],   // Monsters, Inc.
  DEMO_MOVIES[4],   // Cadaver
  DEMO_TV_SHOWS[4], // Severance
  DEMO_MOVIES[5],   // Interstellar
  DEMO_MOVIES[6],   // Spider-Verse
  DEMO_TV_SHOWS[5], // The Last of Us
  DEMO_MOVIES[7],   // Past Lives
  DEMO_TV_SHOWS[7], // Arcane
  DEMO_MOVIES[8],   // Free Solo
  DEMO_TV_SHOWS[6], // Friends
  DEMO_MOVIES[9],   // Solaris Horizon
  DEMO_MOVIES[10],  // Midnight at Blackwood
  DEMO_MOVIES[11],  // Late Night Encore
];

export const DEMO_CONTINUE_WATCHING = [
  {
    id: 'demo_tv_72844',
    tmdbId: 72844,
    mediaType: 'tv' as MediaType,
    title: 'Haunting of Hill House',
    backdropPath: makeBackdropSvg('Hill House', '#111827', '#090D16', '#60A5FA'),
    posterPath: POSTER_HORROR,
    seasonNumber: 1,
    episodeNumber: 5,
    episodeTitle: 'The Bent-Neck Lady',
    progressPercent: 64,
    durationMinutes: 56,
    xpLabel: '10XP',
  },
  {
    id: 'demo_tv_81356',
    tmdbId: 81356,
    mediaType: 'tv' as MediaType,
    title: 'Ratched',
    backdropPath: IMG_EMERALD,
    posterPath: makePosterSvg('Ratched', '#062C24', '#081214', '#10B981', 'Drama'),
    seasonNumber: 1,
    episodeNumber: 3,
    episodeTitle: 'Angel of Mercy',
    progressPercent: 42,
    durationMinutes: 50,
    xpLabel: '10XP',
  },
  {
    id: 'demo_movie_559969',
    tmdbId: 559969,
    mediaType: 'movie' as MediaType,
    title: 'El Camino',
    backdropPath: IMG_DUNE,
    posterPath: makePosterSvg('El Camino', '#2B1E14', '#0F0B08', '#E08E45', 'Thriller'),
    seasonNumber: 0,
    episodeNumber: 0,
    episodeTitle: '52m remaining',
    progressPercent: 58,
    durationMinutes: 122,
    xpLabel: '40XP',
  },
  {
    id: 'demo_tv_66732',
    tmdbId: 66732,
    mediaType: 'tv' as MediaType,
    title: 'Stranger Things',
    backdropPath: makeBackdropSvg('Stranger Things', '#2A0B12', '#0B0D14', '#EF4444'),
    posterPath: makePosterSvg('Stranger Things', '#2A0B12', '#0D0E15', '#EF4444', 'Sci-Fi'),
    seasonNumber: 4,
    episodeNumber: 7,
    episodeTitle: 'The Massacre at Hawkins Lab',
    progressPercent: 78,
    durationMinutes: 65,
    xpLabel: '10XP',
  },
];

export const DEMO_FRIEND_AVATARS = [
  makeAvatarSvg('AL', '#2563EB'),
  makeAvatarSvg('MK', '#0D9488'),
  makeAvatarSvg('SR', '#7C3AED'),
  makeAvatarSvg('JD', '#D97706'),
];

export const DEMO_PARTY_CARDS = [
  {
    name: 'Horror Marathon!',
    movieTitle: 'Cadaver',
    description: 'Horror marathon!',
    memberCount: 6,
    item: DEMO_MOVIES[4],
  },
  {
    name: 'Blade Runner 2049',
    movieTitle: 'Blade Runner 2049',
    description: 'Sci fi binge',
    memberCount: 8,
    item: DEMO_MOVIES[0],
  },
  {
    name: 'Monsters, Inc.',
    movieTitle: 'Monsters, Inc.',
    description: "Don't make me grow up",
    memberCount: 5,
    item: DEMO_MOVIES[2],
  },
  {
    name: 'Friends',
    movieTitle: 'Friends',
    description: 'We were on a break!',
    memberCount: 9,
    item: DEMO_TV_SHOWS[6],
  },
];

function paginate<T>(items: T[], page = 1): TmdbPaginatedResponse<T> {
  const pageSize = 12;
  const start = (page - 1) * pageSize;
  const slice = items.slice(start, start + pageSize);
  return {
    page,
    results: slice.length > 0 ? slice : items,
    total_pages: 1,
    total_results: items.length,
  };
}

export const demoCatalogService = {
  getTrendingAllDay: (page = 1) => paginate(DEMO_ALL_MEDIA, page),
  getTrendingMoviesWeek: (page = 1) => paginate(DEMO_MOVIES, page),
  getTrendingTvDay: (page = 1) => paginate(DEMO_TV_SHOWS, page),
  getPopularMovies: (page = 1) =>
    paginate([...DEMO_MOVIES].sort((a, b) => b.popularity - a.popularity), page),
  getTopRatedMovies: (page = 1) =>
    paginate([...DEMO_MOVIES].sort((a, b) => b.vote_average - a.vote_average), page),
  getUpcomingMovies: (page = 1) =>
    paginate(DEMO_MOVIES.filter((m) => (m.release_date || '').startsWith('2026')).concat(DEMO_MOVIES.slice(0, 4)), page),
  getNowPlayingMovies: (page = 1) => paginate(DEMO_MOVIES.slice(0, 8), page),
  discoverMoviesByGenre: (genreId: number, page = 1) => {
    const matched = DEMO_MOVIES.filter((m) => m.genre_ids?.includes(genreId));
    return paginate(matched.length > 0 ? matched : DEMO_MOVIES.slice(0, 6), page);
  },
  getPopularTv: (page = 1) =>
    paginate([...DEMO_TV_SHOWS].sort((a, b) => b.popularity - a.popularity), page),
  getTopRatedTv: (page = 1) =>
    paginate([...DEMO_TV_SHOWS].sort((a, b) => b.vote_average - a.vote_average), page),
  getOnTheAirTv: (page = 1) => paginate(DEMO_TV_SHOWS.slice(0, 6), page),
  getAiringTodayTv: (page = 1) => paginate(DEMO_TV_SHOWS.slice(2, 8), page),
  discoverTvByGenre: (genreId: number, page = 1) => {
    const matched = DEMO_TV_SHOWS.filter((t) => t.genre_ids?.includes(genreId));
    return paginate(matched.length > 0 ? matched : DEMO_TV_SHOWS, page);
  },
  searchMulti: (q: string, page = 1) => {
    const term = q.trim().toLowerCase();
    const matches = DEMO_ALL_MEDIA.filter((item) => {
      const title = (item.title || item.name || '').toLowerCase();
      return title.includes(term) || item.overview.toLowerCase().includes(term);
    });
    return paginate(matches, page);
  },
  searchMovies: (q: string, page = 1) => {
    const term = q.trim().toLowerCase();
    return paginate(
      DEMO_MOVIES.filter((m) => (m.title || '').toLowerCase().includes(term)),
      page,
    );
  },
  searchTv: (q: string, page = 1) => {
    const term = q.trim().toLowerCase();
    return paginate(
      DEMO_TV_SHOWS.filter((t) => (t.name || '').toLowerCase().includes(term)),
      page,
    );
  },
  getMovieDetails: (movieId: number): TmdbMediaItem =>
    DEMO_MOVIES.find((m) => m.id === movieId) || DEMO_MOVIES[0],
  getTvDetails: (tvId: number): TmdbMediaItem =>
    DEMO_TV_SHOWS.find((t) => t.id === tvId) || DEMO_TV_SHOWS[0],
  getTvSeasonDetails: (tvId: number, seasonNumber: number): TmdbSeasonDetail => {
    const show = DEMO_TV_SHOWS.find((t) => t.id === tvId) || DEMO_TV_SHOWS[0];
    return {
      id: tvId * 100 + seasonNumber,
      name: `Season ${seasonNumber}`,
      overview: show.overview,
      season_number: seasonNumber,
      episodes: [1, 2, 3, 4, 5, 6].map((epNum) => ({
        id: tvId * 1000 + seasonNumber * 10 + epNum,
        name: `Episode ${epNum}: ${epNum === 1 ? 'The Beginning' : epNum === 2 ? 'Crossroads' : epNum === 3 ? 'Shadows Stir' : epNum === 4 ? 'Signal Lost' : epNum === 5 ? 'Echoes' : 'Finale'}`,
        overview: `Chapter ${epNum} of ${show.name} continues the central mystery as alliances shift and stakes escalate.`,
        episode_number: epNum,
        season_number: seasonNumber,
        still_path: show.backdrop_path,
        air_date: show.first_air_date || '2024-01-01',
        runtime: 48,
        vote_average: 8.2,
      })),
    };
  },
  getCredits: (id: number): TmdbCredits => ({
    cast: [
      { id: 1001, name: 'Elena Vance', character: 'Lead Protagonist', profile_path: makeAvatarSvg('EV', '#334155'), order: 0 },
      { id: 1002, name: 'Marcus Thorne', character: 'Commander Kael', profile_path: makeAvatarSvg('MT', '#1E3A8A'), order: 1 },
      { id: 1003, name: 'Sora Takahashi', character: 'Dr. Lin', profile_path: makeAvatarSvg('ST', '#0F766E'), order: 2 },
      { id: 1004, name: 'Julian Mercer', character: 'The Architect', profile_path: makeAvatarSvg('JM', '#7C2D12'), order: 3 },
    ],
    crew: [
      { id: 2001, name: id % 2 === 0 ? 'Denis Villeneuve' : 'Clara Moreau', job: 'Director', department: 'Directing', profile_path: makeAvatarSvg('DV', '#4338CA') },
    ],
  }),
  getVideos: (id: number, mediaType: MediaType): { id: number; results: TmdbVideo[] } => ({
    id,
    results: [
      {
        id: `demo_vid_${mediaType}_${id}_1`,
        key: `demo_${mediaType}_${id}`,
        name: 'Official Theatrical Trailer (Demo Preview)',
        site: 'CineVerseDemo',
        size: 1080,
        type: 'Trailer',
        official: true,
        published_at: '2026-01-15T00:00:00Z',
      },
      {
        id: `demo_vid_${mediaType}_${id}_2`,
        key: `demo_${mediaType}_${id}_teaser`,
        name: 'Official Teaser Preview',
        site: 'CineVerseDemo',
        size: 1080,
        type: 'Teaser',
        official: true,
        published_at: '2025-11-10T00:00:00Z',
      },
    ],
  }),
  getSimilar: (id: number, mediaType: MediaType) =>
    paginate(
      (mediaType === 'tv' ? DEMO_TV_SHOWS : DEMO_MOVIES).filter((x) => x.id !== id),
      1,
    ),
  getWatchProviders: (id: number): { id: number; results: Record<string, TmdbWatchProviderCountry> } => ({
    id,
    results: {
      US: {
        flatrate: [
          { provider_id: 8, provider_name: 'CineStream Plus', logo_path: makeAvatarSvg('CS', '#E50914'), display_priority: 1 },
          { provider_id: 9, provider_name: 'Prime Cinema', logo_path: makeAvatarSvg('PC', '#0284C7'), display_priority: 2 },
        ],
        rent: [
          { provider_id: 2, provider_name: 'Apple TV Store', logo_path: makeAvatarSvg('AT', '#1E293B'), display_priority: 3 },
        ],
      },
    },
  }),
  getPersonDetails: (personId: number): TmdbPersonDetail => ({
    id: personId,
    name: personId === 2001 ? 'Denis Villeneuve' : 'Elena Vance',
    biography:
      'Acclaimed filmmaker and performer known for atmospheric sci-fi epics, character-driven thrillers, and sweeping visual storytelling.',
    birthday: '1982-06-14',
    place_of_birth: 'Montreal, Canada',
    profile_path: makeAvatarSvg(personId === 2001 ? 'DV' : 'EV', '#334155'),
    known_for_department: personId === 2001 ? 'Directing' : 'Acting',
    combined_credits: {
      cast: DEMO_MOVIES.slice(0, 4),
      crew: DEMO_TV_SHOWS.slice(0, 2),
    },
  }),
};

import type { MediaType, NavPage } from '../types/cineverse';

export interface SeoMetadataInput {
  title: string;
  description: string;
  ogType?: 'website' | 'video.movie' | 'video.tv_show';
  imageUrl?: string;
  canonicalPath?: string;
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | null;
}

const DEFAULT_DESCRIPTION =
  'Explore trending movies and TV series, stream titles in HD, track your watchlist, and host live watch parties with friends on CineVerse.';

function truncateDescription(text: string, maxLen = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return DEFAULT_DESCRIPTION;
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertStructuredData(data: Record<string, unknown> | null) {
  if (typeof document === 'undefined') return;
  const id = 'cineverse-dynamic-ldjson';
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applySeoMetadata(input: SeoMetadataInput) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const finalTitle = input.title.trim() || 'CineVerse — Stream Movies, TV Shows & Watch Parties';
  const finalDesc = truncateDescription(input.description || DEFAULT_DESCRIPTION);
  const origin = window.location.origin;
  const canonicalHref = input.canonicalPath
    ? `${origin}${input.canonicalPath}`
    : `${origin}${window.location.pathname}${window.location.search}`;
  const ogImage = input.imageUrl || `${origin}/og-cover.jpg`;

  document.title = finalTitle;

  upsertMeta('name', 'description', finalDesc);
  upsertMeta(
    'name',
    'robots',
    input.noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  );

  upsertMeta('property', 'og:type', input.ogType || 'website');
  upsertMeta('property', 'og:site_name', 'CineVerse');
  upsertMeta('property', 'og:title', finalTitle);
  upsertMeta('property', 'og:description', finalDesc);
  upsertMeta('property', 'og:url', canonicalHref);
  upsertMeta('property', 'og:image', ogImage);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', finalTitle);
  upsertMeta('name', 'twitter:description', finalDesc);
  upsertMeta('name', 'twitter:image', ogImage);

  upsertCanonical(canonicalHref);
  upsertStructuredData(input.structuredData ?? null);
}

export function applyPageSeo(page: NavPage) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const PAGE_META: Record<
    NavPage,
    {
      title: string;
      description: string;
      noIndex?: boolean;
      schemaType?: string;
    }
  > = {
    browse: {
      title: 'CineVerse — Stream Movies, TV Shows & Watch Parties',
      description: DEFAULT_DESCRIPTION,
      schemaType: 'CollectionPage',
    },
    discover: {
      title: 'Discover Trending Movies & Series by Genre | CineVerse',
      description:
        'Filter trending movies and TV shows by genre, discover top-rated releases, and find your next favorite watch on CineVerse.',
      schemaType: 'CollectionPage',
    },
    movies: {
      title: 'Popular, Top Rated & Action Movies | CineVerse',
      description:
        'Browse popular movies, theatrical releases, sci-fi, thrillers, comedy, animation, and top-rated cinema on CineVerse.',
      schemaType: 'CollectionPage',
    },
    tv: {
      title: 'Trending & Top-Rated TV Series Guides | CineVerse',
      description:
        'Explore popular TV series, season and episode guides, airing today listings, and top-rated shows on CineVerse.',
      schemaType: 'CollectionPage',
    },
    'coming-soon': {
      title: 'Upcoming Movies & Returning TV Shows | CineVerse',
      description:
        'See upcoming theatrical movie releases and returning television episodes arriving soon in your region on CineVerse.',
      schemaType: 'CollectionPage',
    },
    parties: {
      title: 'Live Watch Parties with Friends | CineVerse',
      description:
        'Join public watch parties or host synchronized movie nights with live group chat on CineVerse.',
    },
    watchlist: {
      title: 'Your Personal Movie & TV Watchlist | CineVerse',
      description: 'Manage your saved movies and TV shows and track watched episodes on CineVerse.',
      noIndex: true,
    },
    friends: {
      title: 'Friends & Activity | CineVerse',
      description: 'Connect with friends and see what movies and TV series they are watching on CineVerse.',
      noIndex: true,
    },
    messages: {
      title: 'Direct Messages | CineVerse',
      description: 'Share movie recommendations and message friends directly on CineVerse.',
      noIndex: true,
    },
    profile: {
      title: 'Viewer Profile, XP & Achievements | CineVerse',
      description: 'Track your viewing XP, achievements, favorite genres, and reviews on CineVerse.',
      noIndex: true,
    },
    settings: {
      title: 'Account & Streaming Preferences | CineVerse',
      description: 'Customize theme, language, region, and privacy preferences on CineVerse.',
      noIndex: true,
    },
    details: {
      title: 'Title Details & Reviews | CineVerse',
      description: DEFAULT_DESCRIPTION,
    },
    watch: {
      title: 'Watch Movie & TV Episodes Online | CineVerse',
      description: 'Stream movies and television episodes in a responsive theater player on CineVerse.',
    },
  };

  const meta = PAGE_META[page] || PAGE_META.browse;
  applySeoMetadata({
    title: meta.title,
    description: meta.description,
    noIndex: meta.noIndex,
    structuredData: meta.schemaType
      ? {
          '@context': 'https://schema.org',
          '@type': meta.schemaType,
          name: meta.title,
          description: meta.description,
          url: `${origin}${page === 'browse' ? '/' : `/?page=${page}`}`,
        }
      : null,
  });
}

export function buildMediaStructuredData(params: {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  overview: string;
  releaseDate?: string;
  genres?: string[];
  posterUrl?: string;
  rating?: number;
  voteCount?: number;
  isWatchPage?: boolean;
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = params.isWatchPage
    ? `${origin}/?page=watch&type=${params.mediaType}&id=${params.tmdbId}`
    : `${origin}/?page=details&type=${params.mediaType}&id=${params.tmdbId}`;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': params.mediaType === 'tv' ? 'TVSeries' : 'Movie',
    name: params.title,
    description: truncateDescription(params.overview || DEFAULT_DESCRIPTION, 240),
    url,
  };

  if (params.posterUrl) {
    schema.image = params.posterUrl;
  }
  if (params.releaseDate) {
    schema.datePublished = params.releaseDate;
  }
  if (params.genres && params.genres.length > 0) {
    schema.genre = params.genres;
  }
  if (params.rating && params.rating > 0 && params.voteCount && params.voteCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(params.rating.toFixed(1)),
      bestRating: 10,
      worstRating: 1,
      ratingCount: params.voteCount,
    };
  }

  return schema;
}

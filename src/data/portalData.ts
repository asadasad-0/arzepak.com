export type ListingPurpose = 'sale' | 'rent';

export interface PropertyListing {
  id: string;
  purpose: ListingPurpose;
  city: string;
  locality: string;
  fullAddress?: string;
  category: string;
  subType?: string;
  title: string;
  price: number;
  priceLabel: string;
  area: string;
  installmentAvailable?: boolean;
  beds: number;
  baths: number;
  furnishing?: 'Unfurnished' | 'Semi-Furnished' | 'Furnished';
  amenities?: string[];
  youtubeLinks?: string[];
  images?: string[];
  image: string;
  alt: string;
  ownerId?: string;
  agencyName?: string;
  description?: string;
}

export interface ProjectDevelopment {
  slug: string;
  name: string;
  developer: string;
  city: string;
  price: string;
  image: string;
  alt: string;
  summary: string;
  propertyTypes: string;
}

export interface CityHighlight {
  name: string;
  image: string;
}

export const HERO_IMAGE = '/src/assets/images/hero_modern_skyline_1796804353990.jpg';

export const SEARCH_CITIES = [
  'Lahore',
  'Islamabad',
  'Karachi',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Sahiwal',
] as const;

export const ALERT_CITIES = [
  'All Cities',
  'Lahore',
  'Islamabad',
  'Karachi',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
] as const;

export const PROPERTY_TYPES = [
  'House',
  'Apartment',
  'Plot',
  'Commercial',
  'Farmhouse',
  'Room',
  'Upper portion',
  'Lower portion',
  'Penthouse',
  'Residential plot',
  'Commercial plot',
  'Office',
  'Shop',
  'Warehouse',
  'Factory',
  'Building',
] as const;

export function normalizePropertyTypeParam(raw: string): string {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'houses') return 'House';
  if (normalized === 'apartments') return 'Apartment';
  if (normalized === 'plots') return 'Plot';
  if (normalized === 'rooms') return 'Room';
  const match = PROPERTY_TYPES.find((t) => t.toLowerCase() === normalized);
  return match || raw;
}

export const LISTINGS: PropertyListing[] = [
  {
    id: 'land-ferozpur-lahore',
    purpose: 'sale',
    city: 'Lahore',
    locality: 'Main Ferozpur Road',
    category: 'Plots',
    title: '160 Kanal Land For Sale',
    price: 6500000,
    priceLabel: 'PKR 65 Lac',
    area: '160 Kanal',
    beds: 0,
    baths: 0,
    image: '/src/assets/images/green_agricultural_land_1796804354399.jpg',
    alt: 'Open land in a green landscape',
  },
  {
    id: 'flour-mill-sahiwal',
    purpose: 'sale',
    city: 'Sahiwal',
    locality: 'Arifwala Road',
    category: 'Commercial',
    subType: 'Factory',
    title: 'Flour Mill For Sale',
    price: 350000000,
    priceLabel: 'PKR 35.0 Crore',
    area: '8 Kanal',
    beds: 0,
    baths: 0,
    image: '',
    alt: '',
  },
  {
    id: 'house-rent-eden-abad',
    purpose: 'rent',
    city: 'Lahore',
    locality: 'Eden Abad',
    category: 'Houses',
    subType: 'House',
    title: 'Brand New 3.5 Marla House for Rent',
    price: 50000,
    priceLabel: 'PKR 50,000 / month',
    area: '3.5 Marla',
    beds: 3,
    baths: 3,
    image: '',
    alt: '',
  },
  {
    id: 'international-school-dha-rahbar',
    purpose: 'sale',
    city: 'Lahore',
    locality: 'DHA Rahbar Round About',
    category: 'Commercial',
    subType: 'Building',
    title: 'International School For Sale with Best ROI',
    price: 450000000,
    priceLabel: 'PKR 45.0 Crore',
    area: '22 Kanal',
    beds: 0,
    baths: 0,
    image: '/src/assets/images/modern_campus_building_1796804354287.jpg',
    alt: 'Modern school building',
  },
  {
    id: 'house-wapda-town-lahore',
    purpose: 'sale',
    city: 'Lahore',
    locality: 'Wapda Town Phase 1',
    category: 'Houses',
    subType: 'House',
    title: '1 Kanal Brand New House For Sale',
    price: 95000000,
    priceLabel: 'PKR 9.5 Crore',
    area: '1 Kanal',
    beds: 6,
    baths: 0,
    image: '/src/assets/images/modern_family_villa_1796804353597.jpg',
    alt: 'Contemporary family home',
  },
  {
    id: 'penthouse-bahria-rawalpindi',
    purpose: 'sale',
    city: 'Rawalpindi',
    locality: 'Bahria Town Phase 7',
    category: 'Apartments',
    subType: 'Penthouse',
    title: '4 BHK Fully Furnished Penthouse for Sale',
    price: 50000000,
    priceLabel: 'PKR 5.0 Crore',
    area: '5600 Square Feet',
    beds: 4,
    baths: 5,
    image: '/src/assets/images/luxury_penthouse_interior_1796804354339.jpg',
    alt: 'Bright contemporary living room',
  },
];

export const PROJECTS: ProjectDevelopment[] = [
  {
    slug: 'jubilee-tower',
    name: 'Jubilee Tower',
    developer: 'Goldstar Developers',
    city: 'Lahore',
    price: 'PKR 2.5 Cr',
    image: '/src/assets/images/hero_modern_skyline_1796804353990.jpg',
    alt: 'Modern multi-storey tower',
    summary:
      'Mixed-use residential and corporate high-rise development located along Lahore’s central commercial corridor.',
    propertyTypes: 'Apartments & Corporate Offices',
  },
  {
    slug: 'pine-homes',
    name: 'Pine Homes',
    developer: 'Barrir Developers',
    city: 'Lahore',
    price: 'PKR 1.3 Cr',
    image: '/src/assets/images/modern_family_villa_1796804353597.jpg',
    alt: 'Modern residential development',
    summary:
      'Gated residential community featuring contemporary family homes, landscaped parks, and underground utilities.',
    propertyTypes: 'Modern Family Homes',
  },
  {
    slug: 'mall-99',
    name: 'Mall 99',
    developer: 'Prime Developers',
    city: 'Lahore',
    price: 'PKR 18.0 Cr',
    image: '/src/assets/images/modern_commercial_mall_1796804354450.jpg',
    alt: 'Contemporary commercial development',
    summary:
      'Contemporary commercial and retail destination offering flagship showroom floors and open pedestrian promenades.',
    propertyTypes: 'Retail Shops & Commercial Floors',
  },
];

export const CITY_HIGHLIGHTS: CityHighlight[] = [
  { name: 'Lahore', image: '/src/assets/images/modern_family_villa_1796804353597.jpg' },
  { name: 'Islamabad', image: '/src/assets/images/luxury_penthouse_interior_1796804354339.jpg' },
  { name: 'Karachi', image: '/src/assets/images/hero_modern_skyline_1796804353990.jpg' },
  { name: 'Rawalpindi', image: '/src/assets/images/modern_commercial_mall_1796804354450.jpg' },
  { name: 'Faisalabad', image: '/src/assets/images/modern_campus_building_1796804354287.jpg' },
  { name: 'Multan', image: '/src/assets/images/green_agricultural_land_1796804354399.jpg' },
];

const STORAGE_KEY = 'arzepakSavedProperties';

export function getSavedPropertyIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function persistSavedPropertyIds(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode failures cleanly
  }
}

function normalizeTypeToken(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function matchesPropertyType(p: PropertyListing, selectedType: string): boolean {
  const needle = normalizeTypeToken(selectedType);
  if (!needle) return true;

  const cat = normalizeTypeToken(p.category || '');
  const sub = normalizeTypeToken(p.subType || '');
  const title = normalizeTypeToken(p.title || '');

  if (sub && sub === needle) return true;
  if (cat === needle) return true;

  switch (needle) {
    case 'house':
      return (cat === 'houses' && (!sub || sub === 'house')) || sub === 'house';
    case 'houses':
      return cat === 'houses';
    case 'apartment':
      return (
        (cat === 'apartments' && (!sub || sub === 'apartment') && !title.includes('penthouse')) ||
        sub === 'apartment'
      );
    case 'apartments':
      return cat === 'apartments';
    case 'plot':
    case 'plots':
      return cat === 'plots';
    case 'room':
    case 'rooms':
      return cat === 'rooms' || sub === 'room';
    case 'farmhouse':
    case 'farm house':
      return (
        cat === 'farmhouse' ||
        sub === 'farm house' ||
        sub === 'farmhouse' ||
        title.includes('farmhouse') ||
        title.includes('farm house')
      );
    case 'upper portion':
      return sub === 'upper portion' || title.includes('upper portion');
    case 'lower portion':
      return sub === 'lower portion' || title.includes('lower portion');
    case 'penthouse':
      return sub === 'penthouse' || title.includes('penthouse');
    case 'residential plot':
      return sub === 'residential plot' || title.includes('residential plot');
    case 'commercial plot':
      return sub === 'commercial plot' || title.includes('commercial plot');
    case 'office':
      return sub === 'office' || title.includes('office');
    case 'shop':
      return sub === 'shop' || title.includes('shop');
    case 'warehouse':
      return sub === 'warehouse' || title.includes('warehouse');
    case 'factory':
      return sub === 'factory' || title.includes('factory') || title.includes('mill');
    case 'building':
      return sub === 'building' || title.includes('building') || title.includes('school');
    default:
      return cat.includes(needle) || sub.includes(needle) || title.includes(needle);
  }
}

export function filterListings(items: PropertyListing[], params: URLSearchParams): PropertyListing[] {
  const purpose = params.get('purpose') || '';
  const city = params.get('city') || '';
  const query = (params.get('query') || '').toLowerCase();
  const type = params.get('type') || '';
  const maxRaw = params.get('max');
  const max = maxRaw ? Number(maxRaw) : Infinity;
  const beds = Number(params.get('beds')) || 0;

  return items.filter((p) => {
    const matchesPurpose = !purpose || purpose === 'projects' || p.purpose === purpose;
    const matchesCity = !city || p.city === city;
    const matchesType = matchesPropertyType(p, type);
    const matchesMax = Number.isFinite(max) ? p.price <= max : true;
    const matchesBeds = p.beds >= beds;
    const matchesQuery =
      !query ||
      `${p.title} ${p.city} ${p.locality} ${p.category} ${p.subType || ''}`
        .toLowerCase()
        .includes(query);
    return (
      matchesPurpose &&
      matchesCity &&
      matchesType &&
      matchesMax &&
      matchesBeds &&
      matchesQuery
    );
  });
}

export function parseHashRoute(hash: string): { route: string; params: URLSearchParams } {
  const raw = (hash.startsWith('#') ? hash.slice(1) : hash) || 'home';
  const [routePart, queryPart = ''] = raw.split('?');
  return {
    route: routePart.replace(/^\//, ''),
    params: new URLSearchParams(queryPart),
  };
}

export function extractYouTubeId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    let candidate = '';
    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v') || '';
      } else {
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v') {
          candidate = parts[1] || '';
        }
      }
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}


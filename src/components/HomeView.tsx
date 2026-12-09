import { FormEvent, useState } from 'react';
import {
  ArrowUpRight,
  BedDouble,
  Building2,
  Check,
  Home,
  Map,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trees,
} from 'lucide-react';
import {
  ALERT_CITIES,
  CITY_HIGHLIGHTS,
  HERO_IMAGE,
  PROJECTS,
  PROPERTY_TYPES,
  SEARCH_CITIES,
  type PropertyListing,
} from '../data/portalData';
import { submitAlertSubscription } from '../lib/firebase';
import { PropertyCard } from './PropertyCard';

interface HomeViewProps {
  allListings: PropertyListing[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
}

const CATEGORIES = [
  { name: 'Houses', queryType: 'House', icon: Home, tint: 'bg-[#eaf8ef] text-[#008e49]' },
  { name: 'Apartments', queryType: 'Apartment', icon: Building2, tint: 'bg-[#f6effb] text-[#9942d5]' },
  { name: 'Plots', queryType: 'Plot', icon: Map, tint: 'bg-[#edf5ff] text-[#2580d8]' },
  { name: 'Commercial', queryType: 'Commercial', icon: Store, tint: 'bg-[#fff5e9] text-[#db7723]' },
  { name: 'Farmhouse', queryType: 'Farmhouse', icon: Trees, tint: 'bg-[#eaf8f4] text-[#10a983]' },
  { name: 'Rooms', queryType: 'Room', icon: BedDouble, tint: 'bg-[#fff0f4] text-[#ce5074]' },
] as const;

const POPULAR_SHORTCUTS = [
  { label: 'Lahore Houses', href: '#properties?city=Lahore&type=House' },
  { label: 'Plots for Sale', href: '#properties?purpose=sale&type=Plot' },
  { label: 'Homes for Rent', href: '#properties?purpose=rent' },
  { label: 'Commercial Properties', href: '#properties?type=Commercial' },
] as const;

export function HomeView({ allListings, savedIds, onToggleSave }: HomeViewProps) {
  const [purpose, setPurpose] = useState<'sale' | 'rent' | 'projects'>('sale');
  const [searchCity, setSearchCity] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState('');
  const [searchPrice, setSearchPrice] = useState('');
  const [searchBeds, setSearchBeds] = useState('');

  const [alertName, setAlertName] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  const [alertCity, setAlertCity] = useState('All Cities');
  const [submittingAlert, setSubmittingAlert] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [formError, setFormError] = useState('');

  const handleTabClick = (nextPurpose: 'sale' | 'rent' | 'projects') => {
    setPurpose(nextPurpose);
    if (nextPurpose === 'projects') {
      window.location.hash = '#projects';
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (purpose !== 'projects') params.set('purpose', purpose);
    if (searchCity) params.set('city', searchCity);
    if (searchQuery.trim()) params.set('query', searchQuery.trim());
    if (searchType) params.set('type', searchType);
    if (searchPrice) params.set('max', searchPrice);
    if (searchBeds) params.set('beds', searchBeds);
    const qs = params.toString();
    window.location.hash = '#properties' + (qs ? `?${qs}` : '');
  };

  const handleSubscribeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormMessage('');
    setFormError('');
    setSubmittingAlert(true);
    try {
      await submitAlertSubscription(alertName, alertEmail, alertCity);
      setFormMessage(
        `Property alert saved for ${alertCity}. We have recorded your subscription.`
      );
      setAlertName('');
      setAlertEmail('');
    } catch {
      setFormError('Could not save your alert subscription right now. Please try again.');
    } finally {
      setSubmittingAlert(false);
    }
  };

  const purposeWord =
    purpose === 'rent' ? 'Rent' : purpose === 'projects' ? 'Projects' : 'Sale';

  return (
    <div>
      {/* Hero Section */}
      <section
        aria-label="Find a property"
        className="relative min-h-[480px] sm:min-h-[520px] md:min-h-[540px] grid place-items-center overflow-hidden bg-[#283a39]"
      >
        <img
          src={HERO_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,#07100ecc,#07100e6e_65%,#07100e7c)]"
        />

        <div className="relative z-10 w-[min(1040px,92%)] py-9 sm:py-11 md:py-[55px] text-white text-center">
          <h1 className="text-[26px] min-[400px]:text-[32px] md:text-[clamp(32px,4.6vw,52px)] font-extrabold tracking-[-0.045em] leading-[1.12] m-0 mb-6 sm:mb-7 text-balance">
            Find your dream home for <span className="text-[#b4f0c9]">{purposeWord}</span>
          </h1>

          <div
            className="flex justify-center gap-[5px] mb-[9px]"
            role="tablist"
            aria-label="Property purpose"
          >
            {(
              [
                { key: 'sale', label: 'Buy' },
                { key: 'rent', label: 'Rent' },
                { key: 'projects', label: 'Projects' },
              ] as const
            ).map((tab) => {
              const selected = purpose === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleTabClick(tab.key)}
                  className={`h-[38px] min-w-[82px] sm:min-w-[94px] px-3 rounded-t-[6px] text-[12px] font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-white text-[#172c40]'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-[145px_minmax(150px,1fr)_repeat(3,minmax(120px,0.75fr))_110px] gap-2 max-w-[970px] mx-auto p-2.5 sm:p-2 bg-white rounded-[10px] shadow-[0_12px_32px_rgba(0,0,0,0.2)] text-left"
          >
            <label className="min-[480px]:col-span-2 md:col-span-1 flex flex-col justify-center gap-1 min-w-0 min-h-[54px] px-2.5 py-1.5 border border-[#e0e5e8] rounded-[7px]">
              <span className="text-[#7d8a99] text-[9px] font-extrabold uppercase tracking-[0.08em]">
                City
              </span>
              <select
                value={searchCity}
                onChange={(e) => setSearchCity(e.target.value)}
                className="w-full bg-transparent border-0 outline-none text-[#293c50] text-[12px] font-medium min-w-0"
              >
                <option value="">All cities</option>
                {SEARCH_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-[480px]:col-span-2 md:col-span-1 flex flex-col justify-center gap-1 min-w-0 min-h-[54px] px-2.5 py-1.5 border border-[#e0e5e8] rounded-[7px]">
              <span className="text-[#7d8a99] text-[9px] font-extrabold uppercase tracking-[0.08em]">
                Location
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Area, society, or keyword"
                aria-label="Search location"
                className="w-full bg-transparent border-0 outline-none text-[#293c50] text-[12px] min-w-0 placeholder:text-[#8492a3]"
              />
            </label>

            <label className="flex flex-col justify-center gap-1 min-w-0 min-h-[55px] px-2.5 py-1.5 border border-[#e0e5e8] rounded-[7px]">
              <span className="text-[#7d8a99] text-[9px] font-extrabold uppercase tracking-[0.08em]">
                Property type
              </span>
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value)}
                className="w-full bg-transparent border-0 outline-none text-[#293c50] text-[12px] font-medium min-w-0"
              >
                <option value="">Any type</option>
                {PROPERTY_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col justify-center gap-1 min-w-0 min-h-[55px] px-2.5 py-1.5 border border-[#e0e5e8] rounded-[7px]">
              <span className="text-[#7d8a99] text-[9px] font-extrabold uppercase tracking-[0.08em]">
                Max price (PKR)
              </span>
              <select
                value={searchPrice}
                onChange={(e) => setSearchPrice(e.target.value)}
                className="w-full bg-transparent border-0 outline-none text-[#293c50] text-[12px] font-medium min-w-0"
              >
                <option value="">Any price</option>
                <option value="5000000">5 million</option>
                <option value="25000000">25 million</option>
                <option value="100000000">100 million</option>
                <option value="500000000">500 million</option>
              </select>
            </label>

            <label className="flex flex-col justify-center gap-1 min-w-0 min-h-[55px] px-2.5 py-1.5 border border-[#e0e5e8] rounded-[7px]">
              <span className="text-[#7d8a99] text-[9px] font-extrabold uppercase tracking-[0.08em]">
                Bedrooms
              </span>
              <select
                value={searchBeds}
                onChange={(e) => setSearchBeds(e.target.value)}
                className="w-full bg-transparent border-0 outline-none text-[#293c50] text-[12px] font-medium min-w-0"
              >
                <option value="">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
                <option value="4">4+</option>
              </select>
            </label>

            <button
              type="submit"
              className="min-[480px]:col-span-2 md:col-span-1 min-h-[46px] md:min-h-[54px] lg:min-h-0 rounded-[7px] bg-[#008e49] hover:bg-[#00783d] text-white font-extrabold text-[12px] inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Search</span>
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12px] text-white/90">
            <span className="text-white/70 font-medium">Popular:</span>
            {POPULAR_SHORTCUTS.map((shortcut) => (
              <a
                key={shortcut.label}
                href={shortcut.href}
                className="underline decoration-white/40 underline-offset-4 hover:text-[#b4f0c9] hover:decoration-[#b4f0c9] transition-colors whitespace-nowrap"
              >
                {shortcut.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section id="categories" className="bg-[#fbfcfc] py-10 md:py-12">
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="text-center">
            <span className="inline-block text-[#00783d] text-[11px] font-bold uppercase tracking-[0.1em]">
              Explore categories
            </span>
            <h2 className="text-[#172c40] text-[24px] md:text-[29px] font-extrabold tracking-[-0.035em] mt-2 mb-3">
              Browse by Property Type
            </h2>
            <span className="block w-[58px] h-1 mx-auto bg-[#008e49] rounded" />
          </div>

          <div className="grid grid-cols-2 min-[420px]:grid-cols-3 lg:grid-cols-6 gap-2.5 md:gap-4 mt-7 md:mt-9">
            {CATEGORIES.map(({ name, queryType, icon: Icon, tint }) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  window.location.hash = `#properties?type=${encodeURIComponent(queryType)}`;
                }}
                className="min-h-[108px] min-[420px]:min-h-[118px] md:min-h-[145px] flex flex-col items-center justify-center gap-2.5 md:gap-3.5 border border-[#edf0ef] rounded-[15px] bg-white shadow-[0_8px_25px_rgba(23,44,64,0.035)] text-[#172c40] text-[12px] md:text-[13px] font-extrabold hover:-translate-y-[3px] hover:border-[#8ddbaa] hover:shadow-[0_10px_26px_rgba(0,142,73,0.1)] transition-all duration-200 px-2"
              >
                <span
                  className={`w-[46px] h-[46px] md:w-[55px] md:h-[55px] rounded-[15px] grid place-items-center ${tint}`}
                >
                  <Icon className="w-5 h-5 md:w-6 md:h-6" aria-hidden="true" />
                </span>
                <span>{name}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Properties */}
      <section id="featured" className="bg-[#f6f8f7] py-11 md:py-[55px]">
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-[#172c40] text-[21px] md:text-[25px] font-extrabold tracking-[-0.035em] m-0 mb-1">
                Featured Properties
              </h2>
              <p className="m-0 text-[#64748b] text-[12px]">Hand-picked listings for you</p>
            </div>
            <a
              href="#properties"
              className="text-[#00783d] text-[12px] font-extrabold whitespace-nowrap hover:underline shrink-0"
            >
              View all properties →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {allListings.slice(0, 9).map((item) => (
              <PropertyCard
                key={item.id}
                item={item}
                isSaved={savedIds.includes(item.id)}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Locations Section */}
      <section className="py-11 md:py-[55px] bg-white">
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <span className="inline-block text-[#00783d] text-[11px] font-bold uppercase tracking-[0.1em] mb-1">
                Explore Pakistan
              </span>
              <h2 className="text-[#172c40] text-[21px] md:text-[25px] font-extrabold tracking-[-0.035em] m-0 mb-1">
                Find a place in your city
              </h2>
              <p className="m-0 text-[#64748b] text-[12px]">
                Browse available listings by location.
              </p>
            </div>
            <a
              href="#properties"
              className="text-[#00783d] text-[12px] font-extrabold whitespace-nowrap hover:underline shrink-0"
            >
              Browse all →
            </a>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 gap-3 md:gap-[14px]">
            {CITY_HIGHLIGHTS.map((city) => {
              const count = allListings.filter((l) => l.city === city.name).length;
              return (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => {
                    window.location.hash = `#properties?city=${encodeURIComponent(city.name)}`;
                  }}
                  className="group relative min-h-[125px] md:min-h-[150px] p-4 md:p-[18px] flex flex-col items-start justify-end gap-1 text-left rounded-[11px] text-white overflow-hidden shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
                >
                  <img
                    src={city.image}
                    alt={city.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#07100dd9] via-[#07100e55] to-transparent"
                  />
                  <strong className="relative z-10 text-[17px] md:text-[19px] font-extrabold">
                    {city.name}
                  </strong>
                  <small className="relative z-10 inline-flex items-center gap-1 text-[11px] text-white/90 tabular-nums">
                    {count > 0
                      ? `${count} ${count === 1 ? 'listing' : 'listings'} · Explore`
                      : 'Explore listings'}{' '}
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* New Projects Section */}
      <section id="projects" className="py-11 md:py-[55px] bg-[#f8faf9]">
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-[#172c40] text-[21px] md:text-[25px] font-extrabold tracking-[-0.035em] m-0 mb-1">
                New Projects
              </h2>
              <p className="m-0 text-[#64748b] text-[12px]">
                Latest real estate developments in Pakistan
              </p>
            </div>
            <a
              href="#properties?purpose=projects"
              className="text-[#00783d] text-[12px] font-extrabold whitespace-nowrap hover:underline shrink-0"
            >
              All projects →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {PROJECTS.map((project) => (
              <article
                key={project.slug}
                className="group relative min-w-0 overflow-hidden bg-white border border-[#e5eae6] rounded-[11px] shadow-[0_5px_18px_rgba(24,44,63,0.05)] hover:-translate-y-[3px] hover:shadow-[0_12px_25px_rgba(24,44,63,0.09)] transition-all duration-200 flex flex-col"
              >
                <a
                  href={`#project/${encodeURIComponent(project.slug)}`}
                  className="relative block overflow-hidden bg-[#e8ede9] h-[185px] md:h-[195px]"
                >
                  <img
                    src={project.image}
                    alt={project.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full block object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <span className="absolute left-[11px] top-[11px] bg-[#008e49] text-white rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                    Booking Open
                  </span>
                </a>
                <div className="p-3.5 md:p-[15px] flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="m-0 mb-1.5 text-[#172c40] text-[14px] md:text-[15px] font-extrabold">
                      <a
                        href={`#project/${encodeURIComponent(project.slug)}`}
                        className="hover:text-[#008e49] transition-colors"
                      >
                        {project.name}
                      </a>
                    </h3>
                    <p className="m-0 mb-1 text-[#64748b] text-[11px]">by {project.developer}</p>
                    <p className="flex items-center gap-1.5 m-0 text-[#64748b] text-[11px]">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{project.city}</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#edf0ed] pt-3 mt-3">
                    <span>
                      <small className="block text-[#64748b] text-[10px] mb-0.5">
                        Starting from
                      </small>
                      <strong className="text-[#008e49] text-[13px] font-extrabold tabular-nums">
                        {project.price}
                      </strong>
                    </span>
                    <a
                      href={`#project/${encodeURIComponent(project.slug)}`}
                      className="border border-[#b8dfc5] hover:bg-[#eaf8ef] rounded-[6px] px-3 py-1.5 text-[#00783d] text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0"
                    >
                      Details
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose ArzePak */}
      <section
        id="why-us"
        className="py-11 md:py-[55px] bg-gradient-to-br from-[#effcf4] to-[#fbfffc]"
      >
        <div className="w-[min(1180px,92%)] mx-auto">
          <div className="text-center">
            <span className="inline-block text-[#00783d] text-[11px] font-bold uppercase tracking-[0.1em]">
              Why us
            </span>
            <h2 className="text-[#172c40] text-[24px] md:text-[29px] font-extrabold tracking-[-0.035em] mt-2 mb-2">
              Why Choose ArzePak?
            </h2>
            <p className="text-[#526478] text-[13px] m-0">
              We make finding your dream property simple, transparent, and trustworthy.
            </p>
          </div>

          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mt-8">
            <article className="px-4 py-5 text-center border border-[#edf0ed] rounded-[12px] bg-white shadow-[0_4px_12px_rgba(16,43,26,0.05)]">
              <span className="w-12 h-12 grid place-items-center mx-auto mb-3 rounded-[14px] bg-[#eaf8ef] text-[#008e49]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="text-[#172c40] text-[13px] font-bold m-0 mb-2">
                Informed Property Search
              </h3>
              <p className="text-[#64748b] text-[11px] leading-[1.7] m-0">
                Review listing details and contact advertisers to confirm information before
                making a decision.
              </p>
            </article>

            <article className="px-4 py-5 text-center border border-[#edf0ed] rounded-[12px] bg-white shadow-[0_4px_12px_rgba(16,43,26,0.05)]">
              <span className="w-12 h-12 grid place-items-center mx-auto mb-3 rounded-[14px] bg-[#eaf8ef] text-[#008e49]">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="text-[#172c40] text-[13px] font-bold m-0 mb-2">
                Local Market Insights
              </h3>
              <p className="text-[#64748b] text-[11px] leading-[1.7] m-0">
                Explore properties across localities and compare the details that matter to your
                search.
              </p>
            </article>

            <article className="px-4 py-5 text-center border border-[#edf0ed] rounded-[12px] bg-white shadow-[0_4px_12px_rgba(16,43,26,0.05)]">
              <span className="w-12 h-12 grid place-items-center mx-auto mb-3 rounded-[14px] bg-[#eaf8ef] text-[#008e49] text-[16px] font-extrabold">
                ₨
              </span>
              <h3 className="text-[#172c40] text-[13px] font-bold m-0 mb-2">
                Clear Listing Details
              </h3>
              <p className="text-[#64748b] text-[11px] leading-[1.7] m-0">
                See advertised prices, locations, and property features together while you
                browse.
              </p>
            </article>

            <article className="px-4 py-5 text-center border border-[#edf0ed] rounded-[12px] bg-white shadow-[0_4px_12px_rgba(16,43,26,0.05)]">
              <span className="w-12 h-12 grid place-items-center mx-auto mb-3 rounded-[14px] bg-[#eaf8ef] text-[#008e49]">
                <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="text-[#172c40] text-[13px] font-bold m-0 mb-2">
                Search on Your Terms
              </h3>
              <p className="text-[#64748b] text-[11px] leading-[1.7] m-0">
                Use location, property type, budget, and bedroom filters to narrow your search.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Subscribe / Property Alerts */}
      <section id="subscribe" className="py-10 md:py-[65px] px-[4%]">
        <div className="w-[min(1180px,100%)] mx-auto grid grid-cols-1 md:grid-cols-2 gap-7 md:gap-10 lg:gap-[55px] p-5 sm:p-8 lg:p-11 border border-[#e5eae6] border-t-[5px] border-t-[#008e49] rounded-[15px] bg-gradient-to-br from-white to-[#f8fcf9] shadow-[0_12px_30px_rgba(21,32,51,0.07)]">
          <div>
            <span className="inline-block text-[#00783d] text-[11px] font-bold uppercase tracking-[0.1em]">
              Property alerts
            </span>
            <h2 className="text-[24px] sm:text-[27px] md:text-[31px] font-extrabold leading-[1.2] text-[#172c40] my-3.5 text-balance">
              Never Miss Your
              <br />
              <span className="text-[#008e49]">Dream Property</span>
            </h2>
            <p className="max-w-[430px] text-[#5c6d80] text-[13px] leading-[1.7] mb-5">
              Join Pakistanis discovering new listings and market updates for their preferred
              areas.
            </p>
            <ul className="list-none p-0 grid gap-2.5 text-[#34475c] text-[12px] mb-6">
              {[
                'New listings in your preferred area',
                'Price drops and market trends',
                'Instant alerts for matching properties',
                'No spam — unsubscribe anytime',
              ].map((benefit) => (
                <li key={benefit} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#008e49] shrink-0" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-[#e5eae6] flex flex-wrap items-center gap-3 text-[12px]">
              <span className="text-[#526478] font-medium">Are you a real estate dealer?</span>
              <a
                href="#join-dealer"
                className="text-[#00783d] font-extrabold hover:underline whitespace-nowrap"
              >
                Join as dealer →
              </a>
            </div>
          </div>

          <form onSubmit={handleSubscribeSubmit}>
            <h3 className="text-[18px] font-extrabold text-[#172c40] m-0 mb-1">
              Subscribe for Free
            </h3>
            <p className="text-[#64748b] text-[12px] m-0 mb-4">
              Get alerts tailored to your search.
            </p>

            <label
              htmlFor="alertName"
              className="block mt-3 mb-1 text-[11px] font-bold text-[#526478]"
            >
              Your name
            </label>
            <input
              id="alertName"
              name="name"
              required
              minLength={2}
              maxLength={80}
              value={alertName}
              onChange={(e) => setAlertName(e.target.value)}
              placeholder="Ali Hassan"
              autoComplete="name"
              className="h-10 w-full px-3 border border-[#dce2e8] rounded-[7px] bg-white text-[13px] text-[#172c40]"
            />

            <label
              htmlFor="alertEmail"
              className="block mt-3 mb-1 text-[11px] font-bold text-[#526478]"
            >
              Email address
            </label>
            <input
              id="alertEmail"
              name="email"
              type="email"
              required
              maxLength={120}
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="h-10 w-full px-3 border border-[#dce2e8] rounded-[7px] bg-white text-[13px] text-[#172c40]"
            />

            <label
              htmlFor="alertCity"
              className="block mt-3 mb-1 text-[11px] font-bold text-[#526478]"
            >
              Preferred city
            </label>
            <select
              id="alertCity"
              value={alertCity}
              onChange={(e) => setAlertCity(e.target.value)}
              className="h-10 w-full px-3 border border-[#dce2e8] rounded-[7px] bg-white text-[13px] text-[#172c40]"
            >
              {ALERT_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={submittingAlert}
              className="w-full mt-4 bg-[#008e49] hover:bg-[#00783d] disabled:opacity-60 text-white border-0 rounded-[7px] py-3 px-4 text-[12px] font-extrabold transition-colors"
            >
              {submittingAlert ? 'Saving alert…' : 'Get Free Alerts →'}
            </button>

            {formError && (
              <p role="alert" className="mt-2.5 text-[#bf3f4e] text-[12px] leading-[1.5]">
                {formError}
              </p>
            )}
            <p
              role="status"
              aria-live="polite"
              className="min-h-[20px] mt-2.5 text-[#00783d] text-[12px] leading-[1.5]"
            >
              {formMessage}
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}

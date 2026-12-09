import { FormEvent, useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import {
  PROPERTY_TYPES,
  SEARCH_CITIES,
  filterListings,
  normalizePropertyTypeParam,
  type PropertyListing,
} from '../data/portalData';
import { PropertyCard } from './PropertyCard';

interface PropertiesViewProps {
  allListings: PropertyListing[];
  params: URLSearchParams;
  savedIds: string[];
  onToggleSave: (id: string) => void;
}

export function PropertiesView({
  allListings,
  params,
  savedIds,
  onToggleSave,
}: PropertiesViewProps) {
  const paramKey = params.toString();
  const cityParam = params.get('city') || '';
  const purposeParam = params.get('purpose') || '';
  const queryParam = params.get('query') || '';
  const rawTypeParam = params.get('type') || '';
  const typeParam = rawTypeParam ? normalizePropertyTypeParam(rawTypeParam) : '';
  const maxParam = params.get('max') || '';
  const bedsParam = params.get('beds') || '';

  const [filterQuery, setFilterQuery] = useState(queryParam);
  const [filterCity, setFilterCity] = useState(cityParam);
  const [filterType, setFilterType] = useState(typeParam);
  const [filterMax, setFilterMax] = useState(maxParam);
  const [filterBeds, setFilterBeds] = useState(bedsParam);
  const [sortBy, setSortBy] = useState<'latest' | 'price-asc' | 'price-desc'>('latest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setFilterQuery(queryParam);
    setFilterCity(cityParam);
    setFilterType(typeParam);
    setFilterMax(maxParam);
    setFilterBeds(bedsParam);
  }, [paramKey, queryParam, cityParam, typeParam, maxParam, bedsParam]);

  const found = useMemo(() => {
    const matched = filterListings(allListings, new URLSearchParams(paramKey));
    if (sortBy === 'price-asc') {
      return [...matched].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...matched].sort((a, b) => b.price - a.price);
    }
    return matched;
  }, [allListings, paramKey, sortBy]);

  const heading = cityParam
    ? `Properties in ${cityParam}`
    : purposeParam === 'rent'
      ? 'Properties for rent'
      : purposeParam === 'projects'
        ? 'Properties and projects'
        : 'Find properties in Pakistan';

  const activeFilters = [
    purposeParam === 'sale' ? { key: 'purpose', label: 'Purpose: Buy' } : null,
    purposeParam === 'rent' ? { key: 'purpose', label: 'Purpose: Rent' } : null,
    cityParam ? { key: 'city', label: `City: ${cityParam}` } : null,
    typeParam ? { key: 'type', label: `Type: ${typeParam}` } : null,
    queryParam ? { key: 'query', label: `Search: ${queryParam}` } : null,
    maxParam
      ? { key: 'max', label: `Max: PKR ${Number(maxParam).toLocaleString()}` }
      : null,
    bedsParam ? { key: 'beds', label: `${bedsParam}+ bedrooms` } : null,
  ].filter((item): item is { key: string; label: string } => item !== null);

  const removeFilter = (key: string) => {
    const next = new URLSearchParams(paramKey);
    next.delete(key);
    const qs = next.toString();
    window.location.hash = '#properties' + (qs ? `?${qs}` : '');
  };

  const handlePurposeTab = (nextPurpose: string) => {
    const next = new URLSearchParams(paramKey);
    if (nextPurpose) {
      next.set('purpose', nextPurpose);
    } else {
      next.delete('purpose');
    }
    const qs = next.toString();
    window.location.hash = '#properties' + (qs ? `?${qs}` : '');
  };

  const handlePropertyTypeSelect = (selectedType: string) => {
    const nextType = filterType === selectedType ? '' : selectedType;
    setFilterType(nextType);
    const next = new URLSearchParams(paramKey);
    if (nextType) {
      next.set('type', nextType);
    } else {
      next.delete('type');
    }
    const qs = next.toString();
    window.location.hash = '#properties' + (qs ? `?${qs}` : '');
  };

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (purposeParam === 'sale' || purposeParam === 'rent') {
      next.set('purpose', purposeParam);
    }
    if (filterQuery.trim()) next.set('query', filterQuery.trim());
    if (filterCity) next.set('city', filterCity);
    if (filterType) next.set('type', filterType);
    if (filterMax) next.set('max', filterMax);
    if (filterBeds) next.set('beds', filterBeds);
    const qs = next.toString();
    setMobileFiltersOpen(false);
    window.location.hash = '#properties' + (qs ? `?${qs}` : '');
  };

  const handleClear = () => {
    setMobileFiltersOpen(false);
    window.location.hash = '#properties';
  };

  return (
    <section className="min-h-[65vh] bg-[#f7f9f8] py-7 md:py-[38px] pb-12 md:pb-16">
      <div className="w-[min(1180px,92%)] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-[24px] md:text-[30px] font-extrabold tracking-[-0.04em] text-[#172c40] m-0 mb-1.5">
              {heading}
            </h1>
            <p className="m-0 text-[#64748b] text-[13px]">
              Explore listings currently available on ArzePak.
            </p>
          </div>
          <a
            href="#home"
            className="text-[#00783d] text-[12px] font-extrabold whitespace-nowrap hover:underline"
          >
            ← Back to home
          </a>
        </div>

        <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
          {mobileFiltersOpen && (
            <div
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 z-40 bg-black/45 md:hidden"
              aria-hidden="true"
            />
          )}

          <aside
            id="filterPanel"
            className={`${
              mobileFiltersOpen
                ? 'block fixed z-50 inset-y-0 right-0 w-[min(360px,92vw)] h-dvh overflow-auto rounded-none'
                : 'hidden md:block md:sticky md:top-[91px] rounded-[10px]'
            } p-[17px] bg-white border border-[#e5eae6] shadow-[0_4px_16px_rgba(24,44,63,0.03)]`}
          >
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-[15px] font-extrabold m-0 text-[#172c40]">
                Refine your search
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClear}
                  className="border-0 bg-transparent text-[#00783d] text-[11px] font-extrabold hover:underline"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="md:hidden p-1 text-[#526478]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-[7px] bg-[#f0f4f1] mb-3.5"
              role="group"
              aria-label="Listing purpose"
            >
              {[
                { key: '', label: 'All' },
                { key: 'sale', label: 'Buy' },
                { key: 'rent', label: 'Rent' },
              ].map((tab) => {
                const pressed =
                  tab.key === ''
                    ? !purposeParam || purposeParam === 'projects'
                    : purposeParam === tab.key;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => handlePurposeTab(tab.key)}
                    className={`border-0 rounded-[5px] py-2 px-1 text-[11px] font-extrabold transition-colors ${
                      pressed
                        ? 'bg-white text-[#00783d] shadow-[0_1px_5px_rgba(21,32,51,0.07)]'
                        : 'bg-transparent text-[#647487] hover:text-[#172c40]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleApplyFilters}>
              <label className="block my-3">
                <span className="block mb-1.5 text-[11px] font-bold text-[#526478]">
                  Search area or keyword
                </span>
                <input
                  type="search"
                  placeholder="City, area, property…"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  className="w-full h-[38px] border border-[#dce3de] rounded-[6px] bg-white px-2.5 text-[#293c50] text-[12px]"
                />
              </label>

              <label className="block my-3">
                <span className="block mb-1.5 text-[11px] font-bold text-[#526478]">City</span>
                <select
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  className="w-full h-[38px] border border-[#dce3de] rounded-[6px] bg-white px-2.5 text-[#293c50] text-[12px]"
                >
                  <option value="">All cities</option>
                  {SEARCH_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <div className="my-3.5" role="radiogroup" aria-label="Property type">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#7d8a99]">
                    Property type
                  </span>
                  {filterType && (
                    <button
                      type="button"
                      onClick={() => handlePropertyTypeSelect(filterType)}
                      className="border-0 bg-transparent p-0 text-[11px] font-bold text-[#00783d] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid gap-2">
                  {PROPERTY_TYPES.map((t) => {
                    const checked = filterType === t;
                    return (
                      <label
                        key={t}
                        className="flex items-center gap-2.5 cursor-pointer select-none group"
                      >
                        <input
                          type="radio"
                          name="propertyTypeFilter"
                          value={t}
                          checked={checked}
                          onChange={() => handlePropertyTypeSelect(t)}
                          onClick={() => {
                            if (checked) handlePropertyTypeSelect(t);
                          }}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'border-[#00a854]'
                              : 'border-[#94a3b8] group-hover:border-[#64748b]'
                          }`}
                        >
                          {checked && (
                            <span className="w-2 h-2 rounded-full bg-[#00a854]" />
                          )}
                        </span>
                        <span
                          className={`text-[13px] leading-tight transition-colors ${
                            checked
                              ? 'font-semibold text-[#172c40]'
                              : 'text-[#334155] group-hover:text-[#172c40]'
                          }`}
                        >
                          {t}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block my-3">
                <span className="block mb-1.5 text-[11px] font-bold text-[#526478]">
                  Maximum price · PKR
                </span>
                <input
                  type="number"
                  min={0}
                  placeholder="Any price"
                  value={filterMax}
                  onChange={(e) => setFilterMax(e.target.value)}
                  className="w-full h-[38px] border border-[#dce3de] rounded-[6px] bg-white px-2.5 text-[#293c50] text-[12px] tabular-nums"
                />
              </label>

              <label className="block my-3">
                <span className="block mb-1.5 text-[11px] font-bold text-[#526478]">
                  Bedrooms (minimum)
                </span>
                <select
                  value={filterBeds}
                  onChange={(e) => setFilterBeds(e.target.value)}
                  className="w-full h-[38px] border border-[#dce3de] rounded-[6px] bg-white px-2.5 text-[#293c50] text-[12px]"
                >
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}+
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className="w-full mt-2 py-2.5 px-3 border-0 rounded-[6px] bg-[#008e49] hover:bg-[#00783d] text-white text-[12px] font-extrabold transition-colors"
              >
                Show properties
              </button>
            </form>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 md:p-[17px] bg-white border border-[#e5eae6] rounded-[10px] shadow-[0_4px_16px_rgba(24,44,63,0.03)] mb-3.5">
              <p className="m-0 text-[#627287] text-[12px] tabular-nums">
                <strong className="text-[#172c40] text-[14px]">{found.length}</strong>{' '}
                {found.length === 1 ? 'property' : 'properties'} found
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 h-[38px] px-3 border border-[#dce3de] rounded-[6px] bg-white text-[#172c40] text-[12px] font-bold"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Filters</span>
                </button>

                <label htmlFor="sortProperties" className="sr-only">
                  Sort properties
                </label>
                <select
                  id="sortProperties"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'latest' | 'price-asc' | 'price-desc')
                  }
                  className="h-[38px] min-w-[125px] md:min-w-[145px] border border-[#dce3de] rounded-[6px] bg-white px-2.5 text-[#293c50] text-[12px]"
                >
                  <option value="latest">Latest listings</option>
                  <option value="price-asc">Lowest price</option>
                  <option value="price-desc">Highest price</option>
                </select>
              </div>
            </div>

            {/* Active Filter Removal Controls */}
            {activeFilters.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-3.5">
                {activeFilters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => removeFilter(f.key)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[#cfe3d5] bg-[#f3faf5] hover:bg-[#e4f3e9] text-[#00783d] text-[11px] font-bold transition-colors"
                  >
                    <span>{f.label}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            {found.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {found.map((item) => (
                  <PropertyCard
                    key={item.id}
                    item={item}
                    isSaved={savedIds.includes(item.id)}
                    onToggleSave={onToggleSave}
                    variant="results"
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white text-center py-10 px-5 border border-dashed border-[#cfd9d1] rounded-[10px] text-[#647487]">
                <h2 className="text-[18px] font-extrabold text-[#172c40] m-0 mb-2">
                  No matching properties
                </h2>
                <p className="text-[13px] m-0 mb-4">
                  Try broadening your search or clearing one or more filters.
                </p>
                <button
                  type="button"
                  onClick={handleClear}
                  className="bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] py-2.5 px-4 text-[12px] font-extrabold transition-colors"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

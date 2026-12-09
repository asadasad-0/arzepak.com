import type { PropertyListing } from '../data/portalData';
import { PropertyCard } from './PropertyCard';

interface SavedViewProps {
  allListings: PropertyListing[];
  savedIds: string[];
  isSignedIn: boolean;
  onToggleSave: (id: string) => void;
}

export function SavedView({
  allListings,
  savedIds,
  isSignedIn,
  onToggleSave,
}: SavedViewProps) {
  const records = allListings.filter((item) => savedIds.includes(item.id));

  return (
    <section className="min-h-[65vh] bg-[#f7f9f8] py-7 md:py-[38px] pb-16">
      <div className="w-[min(1180px,92%)] mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-[24px] md:text-[30px] font-extrabold tracking-[-0.04em] text-[#172c40] m-0 mb-1.5">
              Saved Properties
            </h1>
            <p className="m-0 text-[#64748b] text-[13px]">
              {isSignedIn
                ? 'Saved properties are synced to your signed-in account.'
                : 'Saved listings are stored in this browser; sign in to sync across devices.'}
            </p>
          </div>
          <a
            href="#properties"
            className="text-[#00783d] text-[12px] font-extrabold whitespace-nowrap hover:underline"
          >
            Browse properties →
          </a>
        </div>

        {records.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {records.map((item) => (
              <PropertyCard
                key={item.id}
                item={item}
                isSaved={true}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        ) : (
          <div className="text-center bg-white border border-[#e5eae6] rounded-[10px] py-11 px-5 text-[#65758b]">
            <h2 className="text-[#172c40] text-[20px] font-extrabold m-0 mb-2">
              No saved properties yet
            </h2>
            <p className="text-[13px] m-0 mb-5">
              Save a listing from property results or its details page to keep it here.
            </p>
            <a
              href="#properties"
              className="inline-block bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] py-3 px-4 text-[12px] font-extrabold transition-colors"
            >
              Browse properties
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

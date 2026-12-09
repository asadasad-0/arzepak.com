import { useState } from 'react';
import { Bath, BedDouble, Heart, ImageOff, MapPin, Maximize2, Play } from 'lucide-react';
import {
  extractYouTubeId,
  getYouTubeThumbnail,
  type PropertyListing,
} from '../data/portalData';

interface PropertyCardProps {
  item: PropertyListing;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  variant?: 'default' | 'results';
}

export function PropertyCard({
  item,
  isSaved,
  onToggleSave,
  variant = 'default',
}: PropertyCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const firstVideoId = (item.youtubeLinks || [])
    .map(extractYouTubeId)
    .find((v): v is string => Boolean(v));
  const displaySrc = item.image || (firstVideoId ? getYouTubeThumbnail(firstVideoId) : '');
  const showImage = Boolean(displaySrc) && !imgFailed;

  return (
    <article className="group relative min-w-0 overflow-hidden bg-white border border-[#e5eae6] rounded-[11px] shadow-[0_5px_18px_rgba(24,44,63,0.05)] hover:-translate-y-[3px] hover:shadow-[0_12px_25px_rgba(24,44,63,0.09)] transition-all duration-200 flex flex-col">
      <a
        href={`#property/${encodeURIComponent(item.id)}`}
        className={`relative block overflow-hidden bg-[#e8ede9] ${
          variant === 'results' ? 'h-[175px] sm:h-[185px]' : 'h-[185px] md:h-[195px]'
        }`}
      >
        {showImage ? (
          <img
            src={displaySrc}
            alt={item.alt || item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full block object-cover group-hover:scale-[1.04] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#eef2ef] to-[#e1e8e3] text-[#6d7c72] text-[11px] font-medium px-3 text-center">
            {firstVideoId ? (
              <>
                <Play className="w-5 h-5 text-[#dc2626]" aria-hidden="true" />
                <span>Video walkthrough available</span>
              </>
            ) : (
              <>
                <ImageOff className="w-5 h-5 opacity-70" aria-hidden="true" />
                <span>Image not provided</span>
              </>
            )}
          </div>
        )}
        <span
          className={`absolute left-[11px] top-[11px] text-white rounded-md px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase ${
            item.purpose === 'rent' ? 'bg-[#315eaa]' : 'bg-[#008e49]'
          }`}
        >
          {item.purpose === 'rent' ? 'For Rent' : 'For Sale'}
        </span>
        {firstVideoId && (
          <span className="absolute left-[11px] bottom-[11px] inline-flex items-center gap-1 bg-black/75 text-white rounded-md px-2 py-1 text-[10px] font-bold">
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>Video</span>
          </span>
        )}
      </a>

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          onToggleSave(item.id);
        }}
        aria-label={isSaved ? 'Remove saved property' : 'Save property'}
        aria-pressed={isSaved}
        className={`absolute z-10 right-[11px] top-[11px] w-[36px] h-[36px] rounded-full bg-white flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.14)] transition-colors ${
          isSaved ? 'text-[#bf3f4e]' : 'text-[#455465] hover:text-[#bf3f4e]'
        }`}
      >
        <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
      </button>

      <div className="p-3.5 md:px-[15px] md:py-[14px] flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <strong className="text-[#008e49] text-[13px] md:text-[15px] font-extrabold tabular-nums truncate">
              {item.priceLabel}
            </strong>
            <span className="text-[10px] font-semibold text-[#64748b] shrink-0">
              {item.category}
            </span>
          </div>
          <h3 className="text-[12px] md:text-[13px] font-bold leading-[1.45] text-[#172c40] mb-1.5">
            <a
              href={`#property/${encodeURIComponent(item.id)}`}
              className="hover:text-[#008e49] transition-colors"
            >
              {item.title}
            </a>
          </h3>
          <p className="flex items-center gap-1.5 m-0 mb-3 text-[#64748b] text-[11px]">
            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {item.locality}, {item.city}
              {item.agencyName ? ` · ${item.agencyName}` : ''}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#edf0ed] pt-2.5 text-[#526478] text-[11px] tabular-nums">
          {item.beds > 0 && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="w-3.5 h-3.5 text-[#718096]" aria-hidden="true" />
              {item.beds} beds
            </span>
          )}
          {item.baths > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bath className="w-3.5 h-3.5 text-[#718096]" aria-hidden="true" />
              {item.baths} baths
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="w-3 h-3 text-[#718096]" aria-hidden="true" />
            {item.area}
          </span>
        </div>
      </div>
    </article>
  );
}

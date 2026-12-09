import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Bath,
  BedDouble,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Home,
  Landmark,
  Map,
  MapPin,
  Maximize2,
  Phone,
  Plus,
  Store,
  Trash2,
  Trees,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  SEARCH_CITIES,
  extractYouTubeId,
  getYouTubeThumbnail,
  type PropertyListing,
} from '../data/portalData';
import { publishDealerListing, type DealerProfile } from '../lib/firebase';

interface AddListingFormProps {
  dealerProfile: DealerProfile;
  onCancel: () => void;
  onSuccess: (created: PropertyListing) => void;
}

type MainPropertyTab = 'Home' | 'Plots' | 'Commercial';

const SUBTYPES: Record<
  MainPropertyTab,
  { label: string; category: 'Houses' | 'Apartments' | 'Plots' | 'Commercial' | 'Farmhouse' | 'Rooms'; icon: typeof Home }[]
> = {
  Home: [
    { label: 'House', category: 'Houses', icon: Home },
    { label: 'Apartment', category: 'Apartments', icon: Building2 },
    { label: 'Townhouse', category: 'Houses', icon: Home },
    { label: 'Upper Portion', category: 'Houses', icon: Landmark },
    { label: 'Lower Portion', category: 'Houses', icon: Landmark },
    { label: 'Room', category: 'Rooms', icon: BedDouble },
    { label: 'Farm House', category: 'Farmhouse', icon: Trees },
    { label: 'Penthouse', category: 'Apartments', icon: Building2 },
  ],
  Plots: [
    { label: 'Residential Plot', category: 'Plots', icon: Map },
    { label: 'Commercial Plot', category: 'Plots', icon: Map },
    { label: 'Agricultural Land', category: 'Plots', icon: Trees },
    { label: 'Industrial Land', category: 'Plots', icon: Store },
    { label: 'Plot File', category: 'Plots', icon: Map },
  ],
  Commercial: [
    { label: 'Office', category: 'Commercial', icon: Building2 },
    { label: 'Shop', category: 'Commercial', icon: Store },
    { label: 'Warehouse', category: 'Commercial', icon: Landmark },
    { label: 'Factory', category: 'Commercial', icon: Store },
    { label: 'Building', category: 'Commercial', icon: Building2 },
  ],
};

const AREA_UNITS = ['Marla', 'Kanal', 'Sq. Ft.', 'Sq. Yds.', 'Acre'] as const;

const BED_OPTIONS = ['Studio', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '10+'] as const;
const BATH_OPTIONS = ['1', '2', '3', '4', '5', '6', '6+'] as const;

const AMENITY_OPTIONS = [
  'Parking Spaces',
  'Central Air Conditioning',
  'Electricity Backup',
  'Waste Disposal',
  'Internet / Broadband',
  'Lawn / Garden',
  '24/7 Security',
  'Servant Quarters',
  'Swimming Pool',
  'Elevator',
] as const;

function formatPkrLabel(priceNum: number, purpose: 'sale' | 'rent'): string {
  if (!Number.isFinite(priceNum) || priceNum <= 0) return '';
  if (purpose === 'rent') {
    return `PKR ${Math.round(priceNum).toLocaleString()} / month`;
  }
  if (priceNum >= 10_000_000) {
    const crore = priceNum / 10_000_000;
    return `PKR ${Number.isInteger(crore) ? crore.toFixed(1) : crore.toFixed(2).replace(/0$/, '')} Crore`;
  }
  if (priceNum >= 100_000) {
    const lac = priceNum / 100_000;
    return `PKR ${Number.isInteger(lac) ? lac : lac.toFixed(1)} Lac`;
  }
  return `PKR ${Math.round(priceNum).toLocaleString()}`;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxWidth = 820;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AddListingForm({
  dealerProfile,
  onCancel,
  onSuccess,
}: AddListingFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Location and purpose
  const [purpose, setPurpose] = useState<'sale' | 'rent'>('sale');
  const [mainTab, setMainTab] = useState<MainPropertyTab>('Home');
  const [subType, setSubType] = useState<string>('House');
  const [city, setCity] = useState<string>(dealerProfile.city || '');
  const [locality, setLocality] = useState<string>('');
  const [fullAddress, setFullAddress] = useState<string>('');

  // Price and area
  const [areaValue, setAreaValue] = useState<string>('');
  const [areaUnit, setAreaUnit] = useState<(typeof AREA_UNITS)[number]>('Marla');
  const [priceInput, setPriceInput] = useState<string>('');
  const [installmentAvailable, setInstallmentAvailable] = useState<boolean>(false);

  // Feature and amenities
  const [bedsOption, setBedsOption] = useState<string>('3');
  const [bathsOption, setBathsOption] = useState<string>('3');
  const [furnishing, setFurnishing] = useState<'Unfurnished' | 'Semi-Furnished' | 'Furnished'>(
    'Unfurnished'
  );
  const [showAmenitiesPicker, setShowAmenitiesPicker] = useState<boolean>(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  // Ad information
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  // Media
  const [images, setImages] = useState<string[]>([]);
  const [youtubeLinks, setYoutubeLinks] = useState<string[]>([]);
  const [youtubeDraft, setYoutubeDraft] = useState<string>('');
  const [youtubeError, setYoutubeError] = useState<string>('');
  const [showYoutubeInput, setShowYoutubeInput] = useState<boolean>(false);

  // Contact info
  const [contactEmail, setContactEmail] = useState<string>(dealerProfile.email || '');
  const [contactMobile, setContactMobile] = useState<string>(
    dealerProfile.phone.replace(/^\+?92\s*/, '') || ''
  );
  const [secondaryMobile, setSecondaryMobile] = useState<string>('');
  const [showSecondaryMobile, setShowSecondaryMobile] = useState<boolean>(false);
  const [contactLandline, setContactLandline] = useState<string>(
    dealerProfile.landline?.replace(/^\+?92\s*/, '') || ''
  );

  // Submission state
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleMainTabSwitch = (nextTab: MainPropertyTab) => {
    setMainTab(nextTab);
    setSubType(SUBTYPES[nextTab][0].label);
  };

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = Math.max(0, 4 - images.length);
    const chosen = files.slice(0, remaining);
    try {
      const compressed = await Promise.all(chosen.map(compressImageFile));
      setImages((prev) => [...prev, ...compressed].slice(0, 4));
    } catch {
      setError('One or more selected files could not be processed as images.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddYoutube = () => {
    const trimmed = youtubeDraft.trim();
    if (!trimmed) {
      setYoutubeError('Please paste a YouTube video link.');
      return;
    }
    const videoId = extractYouTubeId(trimmed);
    if (!videoId) {
      setYoutubeError('Please enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).');
      return;
    }
    if (youtubeLinks.length >= 5) {
      setYoutubeError('You can attach up to 5 YouTube videos per listing.');
      return;
    }
    if (youtubeLinks.some((existing) => extractYouTubeId(existing) === videoId)) {
      setYoutubeError('This YouTube video has already been added.');
      return;
    }
    setYoutubeLinks((prev) => [...prev, trimmed]);
    setYoutubeDraft('');
    setYoutubeError('');
    setShowYoutubeInput(false);
  };

  const qualityPct = Math.min(100, Math.round((selectedAmenities.length / 5) * 100));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (city.trim().length < 2) {
      setError('Please enter the property city.');
      return;
    }
    if (locality.trim().length < 2) {
      setError('Please enter the location or area.');
      return;
    }
    if (!areaValue.trim()) {
      setError('Please enter the property area size.');
      return;
    }
    const numericPrice = Number(priceInput);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('Please enter a valid positive price in PKR.');
      return;
    }
    if (title.trim().length < 4) {
      setError('Please enter a property title (at least 4 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please add a brief property description (at least 10 characters).');
      return;
    }

    const activeSubObj =
      SUBTYPES[mainTab].find((s) => s.label === subType) || SUBTYPES[mainTab][0];
    const parsedBeds =
      mainTab === 'Plots'
        ? 0
        : bedsOption === 'Studio'
          ? 0
          : bedsOption === '10+'
            ? 10
            : Number(bedsOption) || 0;
    const parsedBaths =
      mainTab === 'Plots' ? 0 : bathsOption === '6+' ? 6 : Number(bathsOption) || 0;

    setSubmitting(true);
    try {
      const created = await publishDealerListing(dealerProfile.uid, {
        agencyName: dealerProfile.agencyName,
        purpose,
        city: city.trim(),
        locality: locality.trim(),
        fullAddress: fullAddress.trim() || undefined,
        category: activeSubObj.category,
        subType: activeSubObj.label,
        title: title.trim(),
        price: numericPrice,
        priceLabel: formatPkrLabel(numericPrice, purpose),
        area: `${areaValue.trim()} ${areaUnit}`,
        installmentAvailable,
        beds: parsedBeds,
        baths: parsedBaths,
        furnishing,
        amenities: selectedAmenities,
        youtubeLinks,
        images,
        description: description.trim(),
      });
      onSuccess(created);
    } catch {
      setError('Could not submit listing. Please check your inputs and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto pb-8">
      <div className="mb-5">
        <h1 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1">
          Add New Listing
        </h1>
        <p className="text-[12px] text-[#64748b] m-0">
          Fill in the details below to post your property
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-5">
        {/* 1. LOCATION AND PURPOSE */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Location and Purpose
            </h2>
          </div>

          <div className="mb-5">
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#64748b] mb-2">
              Select Purpose
            </span>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setPurpose('sale')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-bold border transition-colors ${
                  purpose === 'sale'
                    ? 'bg-[#00a854] border-[#00a854] text-white'
                    : 'bg-white border-[#dce2e8] text-[#475569] hover:border-[#00a854]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sell</span>
              </button>
              <button
                type="button"
                onClick={() => setPurpose('rent')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-bold border transition-colors ${
                  purpose === 'rent'
                    ? 'bg-[#00a854] border-[#00a854] text-white'
                    : 'bg-white border-[#dce2e8] text-[#475569] hover:border-[#00a854]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rent</span>
              </button>
            </div>
          </div>

          <div className="mb-5">
            <span className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#64748b] mb-2">
              Select Property Type
            </span>
            <div className="flex items-center gap-5 sm:gap-6 border-b border-[#edf0ed] mb-3.5 overflow-x-auto">
              {(['Home', 'Plots', 'Commercial'] as const).map((tab) => {
                const active = mainTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => handleMainTabSwitch(tab)}
                    className={`pb-2.5 text-[12px] font-bold border-b-2 transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#00a854] text-[#008e49]'
                        : 'border-transparent text-[#64748b] hover:text-[#172c40]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {SUBTYPES[mainTab].map(({ label, icon: Icon }) => {
                const selected = subType === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSubType(label)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#ecfaf1] border-[#00a854] text-[#008e49]'
                        : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4">
            <div>
              <label
                htmlFor="addCity"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                City *
              </label>
              <input
                id="addCity"
                list="arzepak-cities"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore"
                className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
              />
              <datalist id="arzepak-cities">
                {SEARCH_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="addLocality"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Location / Area *
              </label>
              <input
                id="addLocality"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g. DHA Phase 5, Bahria Town, Gulberg"
                className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
              />
            </div>

            <div>
              <label
                htmlFor="addAddress"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Full Address <span className="text-[#94a3b8] font-semibold">(Optional)</span>
              </label>
              <input
                id="addAddress"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="House no, street, block..."
                className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
              />
            </div>
          </div>
        </section>

        {/* 2. PRICE AND AREA */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <DollarSign className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Price and Area
            </h2>
          </div>

          <div className="grid gap-4">
            <div>
              <label
                htmlFor="addArea"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Area Size *
              </label>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-[1fr_115px] gap-2.5">
                <input
                  id="addArea"
                  required
                  value={areaValue}
                  onChange={(e) => setAreaValue(e.target.value)}
                  placeholder="Enter Unit"
                  className="w-full min-w-0 h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
                />
                <select
                  aria-label="Area unit"
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as (typeof AREA_UNITS)[number])}
                  className="h-10 px-2.5 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] bg-white"
                >
                  {AREA_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="addPrice"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Price *
              </label>
              <div className="grid grid-cols-[1fr_64px] gap-2.5 items-center">
                <input
                  id="addPrice"
                  type="number"
                  required
                  min={1}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="Enter Price"
                  className="h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] tabular-nums"
                />
                <span className="h-10 grid place-items-center border border-[#e2e8f0] bg-[#f8fafc] rounded-[7px] text-[11px] font-bold text-[#475569]">
                  PKR
                </span>
              </div>
              {Number(priceInput) > 0 && (
                <p className="m-0 mt-1.5 text-[11px] font-semibold text-[#008e49] tabular-nums">
                  Formatted display: {formatPkrLabel(Number(priceInput), purpose)}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#f1f5f9]">
              <div>
                <p className="m-0 text-[12px] font-bold text-[#172c40]">
                  Installment available
                </p>
                <p className="m-0 text-[11px] text-[#94a3b8]">
                  Enable if listing is available on installments
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={installmentAvailable}
                aria-label="Installment available"
                onClick={() => setInstallmentAvailable((v) => !v)}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  installmentAvailable ? 'bg-[#00a854] justify-end' : 'bg-[#cbd5e1] justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
              </button>
            </div>
          </div>
        </section>

        {/* 3. FEATURE AND AMENITIES */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Feature and Amenities
            </h2>
          </div>

          {mainTab !== 'Plots' && (
            <>
              <div className="mb-4">
                <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#64748b] mb-2">
                  <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bedrooms</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {BED_OPTIONS.map((opt) => {
                    const active = bedsOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setBedsOption(opt)}
                        className={`min-w-[34px] h-8 px-2.5 rounded-full text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-[#ecfaf1] border-[#00a854] text-[#008e49]'
                            : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-4">
                <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#64748b] mb-2">
                  <Bath className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bathrooms</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {BATH_OPTIONS.map((opt) => {
                    const active = bathsOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setBathsOption(opt)}
                        className={`min-w-[34px] h-8 px-2.5 rounded-full text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-[#ecfaf1] border-[#00a854] text-[#008e49]'
                            : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-5">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#64748b] mb-2">
                  Furnishing
                </span>
                <div className="flex flex-wrap gap-2">
                  {(['Unfurnished', 'Semi-Furnished', 'Furnished'] as const).map((opt) => {
                    const active = furnishing === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFurnishing(opt)}
                        className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-[#ecfaf1] border-[#00a854] text-[#008e49]'
                            : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Amenities Trigger + Quality Tip */}
          <div className="border-t border-[#f1f5f9] pt-4 grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-[6px] bg-[#f8fafc] border border-[#e2e8f0] grid place-items-center text-[#64748b]">
                  <Home className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="m-0 text-[12px] font-bold text-[#172c40]">
                    Feature and Amenities
                  </p>
                  <p className="m-0 text-[11px] text-[#94a3b8]">
                    Add additional features e.g. parking spaces, waste disposal, internet etc.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAmenitiesPicker((v) => !v)}
                className="bg-[#00a854] hover:bg-[#008e49] text-white rounded-[6px] px-3.5 py-2 text-[11px] font-extrabold transition-colors whitespace-nowrap"
              >
                {showAmenitiesPicker ? 'Done' : 'Add Amenities'}
              </button>
            </div>

            {showAmenitiesPicker && (
              <div className="p-3.5 bg-[#f8faf9] border border-[#e5eae6] rounded-[8px] grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2">
                {AMENITY_OPTIONS.map((amenity) => {
                  const checked = selectedAmenities.includes(amenity);
                  return (
                    <button
                      key={amenity}
                      type="button"
                      onClick={() => toggleAmenity(amenity)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-[6px] border text-left text-[11px] font-semibold transition-colors ${
                        checked
                          ? 'bg-[#ecfaf1] border-[#00a854] text-[#008e49]'
                          : 'bg-white border-[#e2e8f0] text-[#475569]'
                      }`}
                    >
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${checked ? 'opacity-100' : 'opacity-20'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{amenity}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[8px] bg-[#f8fafc] border border-[#edf0ed]">
              <div>
                <p className="m-0 text-[11px] font-bold text-[#475569]">Quality Tip</p>
                <p className="m-0 text-[10px] text-[#94a3b8]">
                  Add at least 5 amenities ({selectedAmenities.length}/5 selected)
                </p>
              </div>
              <strong
                className={`text-[12px] font-extrabold tabular-nums ${
                  qualityPct >= 100 ? 'text-[#008e49]' : 'text-[#ef4444]'
                }`}
              >
                {qualityPct}%
              </strong>
            </div>
          </div>
        </section>

        {/* 4. AD INFORMATION */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Ad Information
            </h2>
          </div>

          <div className="grid gap-4">
            <div>
              <label
                htmlFor="addTitle"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Property Title *
              </label>
              <input
                id="addTitle"
                required
                minLength={4}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Beautiful House in DHA Phase 5"
                className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
              />
              <span className="block text-right text-[10px] text-[#94a3b8] mt-1 tabular-nums">
                {title.length}/100
              </span>
            </div>

            <div>
              <label
                htmlFor="addDesc"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Description *
              </label>
              <textarea
                id="addDesc"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your property — location, features, nearby places, condition etc."
                className="w-full p-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] resize-y"
              />
              <span className="block text-right text-[10px] text-[#94a3b8] mt-1 tabular-nums">
                {description.length}/2000
              </span>
            </div>
          </div>
        </section>

        {/* 5. PROPERTY IMAGES AND VIDEOS */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Property Images and Videos
            </h2>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleImageSelect}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full border border-dashed border-[#cbd5e1] hover:border-[#00a854] rounded-[10px] p-5 flex items-center gap-4 text-left bg-[#fcfdfd] transition-colors mb-4"
          >
            <span className="w-11 h-11 rounded-[10px] bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 text-[12px] font-bold text-[#172c40]">
                Upload Images of your Property
              </p>
              <p className="m-0 mt-0.5 text-[11px] text-[#94a3b8]">
                JPG, PNG — max 5MB each · Up to 4 photos ({images.length}/4 added)
              </p>
              <p className="m-0 mt-1 text-[11px] font-bold text-[#008e49]">
                Ads with pictures get 5× more inquiries
              </p>
            </div>
          </button>

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {images.map((src, idx) => (
                <div
                  key={idx}
                  className="relative h-24 rounded-[8px] overflow-hidden border border-[#e2e8f0]"
                >
                  <img
                    src={src}
                    alt={`Uploaded preview ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={`Remove image ${idx + 1}`}
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white grid place-items-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#f1f5f9] pt-4">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#475569]">
                <Video className="w-3.5 h-3.5 text-[#ef4444]" aria-hidden="true" />
                <span>Videos (YouTube)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowYoutubeInput(true)}
                className="border border-[#f2c4cb] text-[#dc2626] hover:bg-[#fff5f6] rounded-[6px] px-2.5 py-1 text-[11px] font-bold transition-colors"
              >
                + Add Video
              </button>
            </div>
            <p className="m-0 mb-2.5 text-[11px] text-[#94a3b8]">
              Upload videos to YouTube and paste links here.
            </p>

            {showYoutubeInput ? (
              <div className="mb-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={youtubeDraft}
                    onChange={(e) => {
                      setYoutubeDraft(e.target.value);
                      if (youtubeError) setYoutubeError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddYoutube();
                      }
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full min-w-0 flex-1 h-9 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleAddYoutube}
                      className="flex-1 sm:flex-initial h-9 bg-[#00a854] text-white rounded-[7px] px-3.5 text-[11px] font-bold"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowYoutubeInput(false);
                        setYoutubeError('');
                      }}
                      className="flex-1 sm:flex-initial h-9 border border-[#e2e8f0] rounded-[7px] px-3 text-[11px] font-bold text-[#64748b]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                {youtubeError && (
                  <p className="m-0 mt-1.5 text-[11px] font-semibold text-[#bf3f4e]">
                    {youtubeError}
                  </p>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowYoutubeInput(true)}
                className="w-full h-10 border border-dashed border-[#cbd5e1] rounded-[8px] text-[12px] font-semibold text-[#64748b] hover:border-[#94a3b8] transition-colors"
              >
                + Add YouTube Video Link
              </button>
            )}

            {youtubeLinks.length > 0 && (
              <ul className="list-none p-0 m-0 mt-2.5 grid gap-2">
                {youtubeLinks.map((link, idx) => {
                  const vidId = extractYouTubeId(link);
                  return (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2.5 p-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-[7px] text-[11px] text-[#334155]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {vidId && (
                          <img
                            src={getYouTubeThumbnail(vidId)}
                            alt="YouTube thumbnail"
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 rounded object-cover shrink-0 bg-[#172c40]"
                          />
                        )}
                        <span className="truncate">{link}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setYoutubeLinks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove video link"
                        className="text-[#bf3f4e] p-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* 6. CONTACT INFORMATION */}
        <section className="bg-white border border-[#e5eae6] rounded-[12px] p-4 sm:p-5 md:p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
          <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#edf0ed]">
            <span className="w-7 h-7 rounded-full bg-[#ecfaf1] text-[#008e49] grid place-items-center shrink-0">
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[#172c40] m-0">
              Contact Information
            </h2>
          </div>

          <div className="grid gap-4">
            <div>
              <label
                htmlFor="contactEmail"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Email
              </label>
              <input
                id="contactEmail"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full min-w-0 h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40]"
              />
            </div>

            <div>
              <label
                htmlFor="contactMobile"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Mobile
              </label>
              <div className="flex items-center gap-2 w-full max-w-[360px]">
                <span className="h-10 px-2.5 sm:px-3 flex items-center border border-[#e2e8f0] rounded-[7px] bg-[#f8fafc] text-[12px] font-semibold text-[#475569] whitespace-nowrap shrink-0">
                  PK +92
                </span>
                <input
                  id="contactMobile"
                  type="tel"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  placeholder="3xx xxxxxxx"
                  className="min-w-0 flex-1 h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowSecondaryMobile((v) => !v)}
                  aria-label="Add secondary mobile number"
                  className="w-9 h-10 rounded-[7px] border border-[#00a854] text-[#008e49] grid place-items-center hover:bg-[#ecfaf1] shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {showSecondaryMobile && (
                <div className="flex items-center gap-2 w-full max-w-[360px] mt-2">
                  <span className="h-10 px-2.5 sm:px-3 flex items-center border border-[#e2e8f0] rounded-[7px] bg-[#f8fafc] text-[12px] font-semibold text-[#475569] whitespace-nowrap shrink-0">
                    PK +92
                  </span>
                  <input
                    type="tel"
                    value={secondaryMobile}
                    onChange={(e) => setSecondaryMobile(e.target.value)}
                    placeholder="Secondary 3xx xxxxxxx"
                    className="min-w-0 flex-1 h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] tabular-nums"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="contactLandline"
                className="block text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#475569] mb-1.5"
              >
                Landline
              </label>
              <div className="flex items-center gap-2 w-full max-w-[310px]">
                <span className="h-10 px-2.5 sm:px-3 flex items-center border border-[#e2e8f0] rounded-[7px] bg-[#f8fafc] text-[12px] font-semibold text-[#475569] whitespace-nowrap shrink-0">
                  PK +92
                </span>
                <input
                  id="contactLandline"
                  type="tel"
                  value={contactLandline}
                  onChange={(e) => setContactLandline(e.target.value)}
                  placeholder="xx xxxxxxx"
                  className="min-w-0 flex-1 h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[12px] text-[#172c40] tabular-nums"
                />
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-[8px] bg-[#fff2f3] border border-[#f5c2c7] text-[#a52834] text-[12px] font-semibold"
          >
            {error}
          </div>
        )}

        {/* Bottom Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 bg-white hover:bg-[#f8fafc] border border-[#e2e8f0] rounded-[8px] text-[12px] font-extrabold text-[#334155] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 bg-[#00a854] hover:bg-[#008e49] disabled:opacity-60 text-white border-0 rounded-[8px] text-[12px] font-extrabold transition-colors"
          >
            {submitting ? 'Submitting Listing…' : 'Submit Listing'}
          </button>
        </div>
      </form>
    </div>
  );
}

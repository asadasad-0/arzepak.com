import { Home, Mail, MapPin } from 'lucide-react';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="pt-10 md:pt-11 bg-gradient-to-br from-[#008f48] to-[#00a974] text-white">
      <div className="w-[min(1180px,92%)] mx-auto grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-[2fr_1fr_1fr] gap-6 md:gap-11">
        <div className="min-[420px]:col-span-2 md:col-span-1 max-w-[360px]">
          <a
            href="#home"
            className="inline-flex items-center gap-1.5 text-[22px] font-extrabold mb-3"
          >
            <Home className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
            <span>arzepak.com</span>
          </a>
          <p className="text-[12px] leading-[1.7] text-[#effff5] mb-3">
            Pakistan&apos;s real estate marketplace. Browse property listings for buying and
            renting, with information provided by advertisers.
          </p>
          <a
            href="mailto:support@arzepak.com"
            className="inline-flex items-center gap-2 text-[11px] text-[#effff5] hover:underline mb-2"
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>support@arzepak.com</span>
          </a>
          <p className="flex items-center gap-2 text-[11px] text-[#effff5] m-0">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>DHA Phase 6, Lahore</span>
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-[13px] font-bold m-0 mb-1">Properties</h2>
          <a href="#properties" className="text-[11px] text-[#effff5] hover:underline">
            Browse listings
          </a>
          <a href="#categories" className="text-[11px] text-[#effff5] hover:underline">
            Property categories
          </a>
          <a href="#projects" className="text-[11px] text-[#effff5] hover:underline">
            New projects
          </a>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-[13px] font-bold m-0 mb-1">Dealers &amp; Links</h2>
          <a href="#dealer-login" className="text-[11px] text-[#effff5] hover:underline">
            Dealer login
          </a>
          <a href="#join-dealer" className="text-[11px] text-[#effff5] hover:underline">
            Join as dealer
          </a>
          <a href="#saved" className="text-[11px] text-[#effff5] hover:underline">
            Saved properties
          </a>
          <a href="#subscribe" className="text-[11px] text-[#effff5] hover:underline">
            Property alerts
          </a>
        </div>

        <div className="min-[420px]:col-span-2 md:col-span-3 border-t border-white/30 py-4 mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-[#effff5]">
          <span>© {year} ArzePak. Listing information is provided as available.</span>
          <a href="#home" aria-label="Back to top" className="hover:underline">
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  );
}

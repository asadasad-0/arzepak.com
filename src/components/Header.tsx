import { useState } from 'react';
import { Home, Menu, X } from 'lucide-react';
import type { DealerProfile } from '../lib/firebase';

interface HeaderProps {
  savedCount: number;
  currentRoute: string;
  currentPurpose: string;
  dealerProfile: DealerProfile | null;
  isSignedIn: boolean;
}

export function Header({
  savedCount,
  currentRoute,
  currentPurpose,
  dealerProfile,
  isSignedIn,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const isBuyActive = currentRoute === 'properties' && currentPurpose !== 'rent';
  const isRentActive = currentRoute === 'properties' && currentPurpose === 'rent';
  const isProjectsActive = currentRoute === 'projects' || currentRoute.startsWith('project/');
  const isWhyActive = currentRoute === 'why-us';
  const isSavedActive = currentRoute === 'saved';
  const isMessagesActive = currentRoute === 'messages';

  const navLinkClass = (active: boolean) =>
    `min-h-[44px] md:min-h-0 flex items-center py-2.5 md:py-1 border-b md:border-b-2 md:border-transparent border-[#eef1ef] text-[13px] md:text-[12px] font-bold transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'text-[#008e49] md:border-b-[#008e49]'
        : 'text-[#26394c] hover:text-[#008e49]'
    }`;

  return (
    <header className="sticky top-0 z-40 h-[64px] md:h-[76px] px-[4%] md:px-[max(24px,calc((100%-1180px)/2))] flex items-center gap-2 sm:gap-4 md:gap-6 lg:gap-8 bg-white border-b border-[#eef1ef] shadow-[0_4px_18px_rgba(21,32,51,0.05)]">
      <a
        href="#home"
        onClick={closeMenu}
        aria-label="ArzePak home"
        className="inline-flex items-center gap-1.5 text-[19px] sm:text-[21px] md:text-[23px] font-extrabold tracking-[-0.04em] text-[#008e49] whitespace-nowrap shrink-0"
      >
        <Home className="w-5 h-5 stroke-[2.4]" aria-hidden="true" />
        <span>
          <span className="text-[#172c40]">arzepak</span>.com
        </span>
      </a>

      <nav
        id="mainNav"
        aria-label="Main navigation"
        className={`${
          menuOpen
            ? 'flex fixed top-[64px] left-0 right-0 max-h-[calc(100dvh-64px)] overflow-y-auto flex-col items-stretch gap-0 px-[5%] pt-2 pb-5 bg-white shadow-[0_14px_24px_rgba(16,32,51,0.12)] border-b border-[#eef1ef] z-40'
            : 'hidden md:flex md:items-center md:gap-4 lg:gap-7 md:ml-auto'
        }`}
      >
        <a href="#properties" onClick={closeMenu} className={navLinkClass(isBuyActive)}>
          Buy
        </a>
        <a
          href="#properties?purpose=rent"
          onClick={closeMenu}
          className={navLinkClass(isRentActive)}
        >
          Rent
        </a>
        <a href="#projects" onClick={closeMenu} className={navLinkClass(isProjectsActive)}>
          New projects
        </a>
        <a href="#why-us" onClick={closeMenu} className={navLinkClass(isWhyActive)}>
          Why ArzePak
        </a>
        <a href="#saved" onClick={closeMenu} className={navLinkClass(isSavedActive)}>
          Saved{savedCount > 0 ? ` (${savedCount})` : ''}
        </a>
        {isSignedIn && (
          <a
            href={dealerProfile ? '#dealer-messages' : '#messages'}
            onClick={closeMenu}
            className={navLinkClass(isMessagesActive)}
          >
            Messages
          </a>
        )}
        {!dealerProfile && (
          <a
            href="#dealer-login"
            onClick={closeMenu}
            className={`md:hidden ${navLinkClass(currentRoute === 'dealer-login')}`}
          >
            Dealer login
          </a>
        )}
      </nav>

      <div className="ml-auto md:ml-0 flex items-center gap-2 sm:gap-3 md:gap-4 whitespace-nowrap shrink-0">
        {isSignedIn && dealerProfile ? (
          <a
            href="#dealer-dashboard"
            onClick={closeMenu}
            className="bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] px-3 py-2 md:px-[17px] md:py-[11px] text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 max-w-[140px] sm:max-w-[180px] truncate"
          >
            {dealerProfile.agencyName}
          </a>
        ) : (
          <>
            <a
              href="#dealer-login"
              onClick={closeMenu}
              className="hidden sm:inline-block text-[11px] font-bold text-[#26394c] hover:text-[#008e49] transition-colors whitespace-nowrap shrink-0"
            >
              Dealer login
            </a>
            <a
              href="#join-dealer"
              onClick={closeMenu}
              className="bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] px-3 py-2 md:px-[17px] md:py-[11px] text-[10px] md:text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0"
            >
              Join as dealer
            </a>
          </>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          className="md:hidden w-10 h-10 flex items-center justify-center border border-[#e2e8e3] rounded-[7px] bg-white text-[#254233]"
        >
          {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}

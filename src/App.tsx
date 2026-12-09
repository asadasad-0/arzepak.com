/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DealerPortalView } from './components/DealerPortalView';
import { EncryptedInboxView } from './components/EncryptedInboxView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { PropertiesView } from './components/PropertiesView';
import { PropertyDetailView } from './components/PropertyDetailView';
import { SavedView } from './components/SavedView';
import {
  LISTINGS,
  getSavedPropertyIds,
  parseHashRoute,
  persistSavedPropertyIds,
  type PropertyListing,
} from './data/portalData';
import {
  auth,
  fetchDealerProfile,
  fetchFirestoreListings,
  fetchUserSavedIds,
  removeUserProperty,
  saveUserProperty,
  signInDealerWithGoogle,
  type DealerProfile,
} from './lib/firebase';

const HOME_ANCHOR_ROUTES = new Set([
  '',
  'home',
  'projects',
  'why-us',
  'categories',
  'subscribe',
  'featured',
]);

const DEALER_ROUTES = new Set([
  'dealer-login',
  'join-dealer',
  'dealer-dashboard',
  'dealer-listings',
  'dealer-messages',
  'dealer-add-listing',
  'dealer-profile',
]);

export default function App() {
  const [hash, setHash] = useState<string>(() => window.location.hash || '#home');
  const [savedIds, setSavedIds] = useState<string[]>(() => getSavedPropertyIds());
  const [dealerListings, setDealerListings] = useState<PropertyListing[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dealerProfile, setDealerProfile] = useState<DealerProfile | null>(null);
  const [dealerProfileLoading, setDealerProfileLoading] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash || '#home');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const refreshListings = useCallback(async () => {
    try {
      const items = await fetchFirestoreListings();
      setDealerListings(items);
    } catch (err) {
      console.error('Could not load dealer listings:', err);
    }
  }, []);

  useEffect(() => {
    void refreshListings();
  }, [refreshListings]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setDealerProfile(null);
        setDealerProfileLoading(false);
        return;
      }

      setDealerProfileLoading(true);
      try {
        const [profile, cloudSaved] = await Promise.all([
          fetchDealerProfile(nextUser.uid),
          fetchUserSavedIds(nextUser.uid),
        ]);
        setDealerProfile(profile);
        if (cloudSaved.length > 0) {
          setSavedIds((prev) => {
            const merged = Array.from(new Set([...prev, ...cloudSaved]));
            persistSavedPropertyIds(merged);
            return merged;
          });
        }
      } catch (err) {
        console.error('Failed to hydrate user data:', err);
      } finally {
        setDealerProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const allListings = useMemo(() => {
    const seen = new Set<string>();
    const combined: PropertyListing[] = [];
    for (const item of [...dealerListings, ...LISTINGS]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }, [dealerListings]);

  const { route, params } = parseHashRoute(hash);
  const isHomeRoute = HOME_ANCHOR_ROUTES.has(route);
  const isDealerRoute = DEALER_ROUTES.has(route);

  const inAuthenticatedDashboard =
    isDealerRoute && Boolean(user && dealerProfile);

  useEffect(() => {
    if (isHomeRoute) {
      if (route && route !== 'home') {
        const timer = window.setTimeout(() => {
          document.getElementById(route)?.scrollIntoView({ behavior: 'smooth' });
        }, 25);
        return () => window.clearTimeout(timer);
      }
      if (route === 'home') {
        window.scrollTo(0, 0);
      }
      return;
    }

    if (
      route === 'properties' ||
      route === 'saved' ||
      route === 'messages' ||
      route.startsWith('property/') ||
      route.startsWith('project/') ||
      isDealerRoute
    ) {
      window.scrollTo(0, 0);
    } else {
      window.location.hash = '#home';
    }
  }, [route, hash, isHomeRoute, isDealerRoute]);

  const handleToggleSave = (id: string) => {
    const willSave = !savedIds.includes(id);
    setSavedIds((prev) => {
      const next = willSave ? [...prev, id] : prev.filter((item) => item !== id);
      persistSavedPropertyIds(next);
      return next;
    });

    if (user) {
      const op = willSave
        ? saveUserProperty(user.uid, id)
        : removeUserProperty(user.uid, id);
      op.catch((err) => console.error('Failed to sync saved property:', err));
    }
  };

  let content = (
    <HomeView
      allListings={allListings}
      savedIds={savedIds}
      onToggleSave={handleToggleSave}
    />
  );

  if (!isHomeRoute) {
    if (route === 'properties') {
      content = (
        <PropertiesView
          allListings={allListings}
          params={params}
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
        />
      );
    } else if (route === 'saved') {
      content = (
        <SavedView
          allListings={allListings}
          savedIds={savedIds}
          isSignedIn={Boolean(user)}
          onToggleSave={handleToggleSave}
        />
      );
    } else if (route === 'messages') {
      content = user ? (
        <section className="min-h-[70vh] bg-[#f7f9f8] py-6 md:py-8 pb-14 md:pb-16">
          <div className="w-[min(1180px,92%)] mx-auto">
            <EncryptedInboxView uid={user.uid} role="buyer" />
          </div>
        </section>
      ) : (
        <section className="min-h-[70vh] bg-[#f7f9f8] py-10 px-4 flex items-center justify-center">
          <div className="w-full max-w-[420px] bg-white border border-[#e5eae6] rounded-[12px] p-6 sm:p-8 text-center shadow-sm">
            <h1 className="text-[20px] font-extrabold text-[#172c40] m-0 mb-2">
              Sign in to view encrypted messages
            </h1>
            <p className="text-[13px] text-[#64748b] m-0 mb-5">
              Use your Google account to unlock your end-to-end encrypted conversations with dealers.
            </p>
            <button
              type="button"
              onClick={() => void signInDealerWithGoogle()}
              className="bg-[#008e49] hover:bg-[#00783d] text-white rounded-[8px] px-5 py-2.5 text-[12px] font-extrabold"
            >
              Sign in with Google
            </button>
          </div>
        </section>
      );
    } else if (route.startsWith('property/')) {
      content = (
        <PropertyDetailView
          allListings={allListings}
          id={route.slice('property/'.length)}
          mode="property"
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
          user={user}
        />
      );
    } else if (route.startsWith('project/')) {
      content = (
        <PropertyDetailView
          allListings={allListings}
          id={route.slice('project/'.length)}
          mode="project"
          savedIds={savedIds}
          onToggleSave={handleToggleSave}
          user={user}
        />
      );
    } else if (isDealerRoute) {
      const initialMode =
        route === 'join-dealer'
          ? 'signup'
          : route === 'dealer-listings'
            ? 'listings'
            : route === 'dealer-messages'
              ? 'messages'
              : route === 'dealer-add-listing'
                ? 'add'
                : route === 'dealer-profile'
                  ? 'profile'
                  : route === 'dealer-dashboard'
                    ? 'dashboard'
                    : 'login';
      content = (
        <DealerPortalView
          initialMode={initialMode}
          user={user}
          authReady={authReady}
          dealerProfile={dealerProfile}
          dealerProfileLoading={dealerProfileLoading}
          dealerListings={dealerListings}
          onProfileChange={setDealerProfile}
          onListingAdded={(created) =>
            setDealerListings((prev) => [created, ...prev])
          }
          onListingDeleted={(deletedId) =>
            setDealerListings((prev) => prev.filter((l) => l.id !== deletedId))
          }
          onRefreshData={refreshListings}
        />
      );
    }
  }

  if (inAuthenticatedDashboard) {
    return <>{content}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#26394c] overflow-x-hidden">
      <Header
        savedCount={savedIds.length}
        currentRoute={route}
        currentPurpose={params.get('purpose') || ''}
        dealerProfile={dealerProfile}
        isSignedIn={Boolean(user)}
      />
      <main className="flex-1 min-w-0">{content}</main>
      <Footer />
    </div>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Building2,
  Check,
  ExternalLink,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { SEARCH_CITIES, type PropertyListing } from '../data/portalData';
import {
  createDealerProfile,
  deleteDealerListing,
  ensureDealerPublishedPublicKey,
  fetchDealerLeads,
  fetchDealerProfile,
  markLeadAsRead,
  signInDealerWithGoogle,
  signOutDealer,
  subscribeConversationsForRole,
  updateDealerProfile,
  type DealerLead,
  type DealerProfile,
} from '../lib/firebase';
import { AddListingForm } from './AddListingForm';
import { EncryptedInboxView } from './EncryptedInboxView';

export type DealerTab = 'dashboard' | 'listings' | 'messages' | 'add' | 'profile';

interface DealerPortalViewProps {
  initialMode:
    | 'login'
    | 'signup'
    | 'dashboard'
    | 'listings'
    | 'messages'
    | 'add'
    | 'profile';
  user: User | null;
  authReady: boolean;
  dealerProfile: DealerProfile | null;
  dealerProfileLoading: boolean;
  dealerListings: PropertyListing[];
  onProfileChange: (profile: DealerProfile | null) => void;
  onListingAdded: (listing: PropertyListing) => void;
  onListingDeleted: (listingId: string) => void;
  onRefreshData: () => Promise<void>;
}

const SPECIALIZATIONS = [
  'Residential & Plots',
  'Commercial & Industrial',
  'Rentals & Apartments',
  'Full-Service Agency',
] as const;

export function DealerPortalView({
  initialMode,
  user,
  authReady,
  dealerProfile,
  dealerProfileLoading,
  dealerListings,
  onProfileChange,
  onListingAdded,
  onListingDeleted,
  onRefreshData,
}: DealerPortalViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(
    initialMode === 'signup' ? 'signup' : 'login'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeTab: DealerTab =
    initialMode === 'listings'
      ? 'listings'
      : initialMode === 'messages'
        ? 'messages'
        : initialMode === 'add'
          ? 'add'
          : initialMode === 'profile'
            ? 'profile'
            : 'dashboard';

  // Auth / Signup state
  const [agencyName, setAgencyName] = useState('');
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [city, setCity] = useState('Lahore');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState<string>(SPECIALIZATIONS[0]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  // Leads, Encrypted Threads & Refresh state
  const [leads, setLeads] = useState<DealerLead[]>([]);
  const [encryptedThreadsCount, setEncryptedThreadsCount] = useState(0);
  const [unreadChatsCount, setUnreadChatsCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [listingFilter, setListingFilter] = useState<'all' | 'sale' | 'rent'>('all');

  // Profile edit state
  const [editAgency, setEditAgency] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLandline, setEditLandline] = useState('');
  const [editCity, setEditCity] = useState('Lahore');
  const [editSpec, setEditSpec] = useState<string>(SPECIALIZATIONS[0]);
  const [profileSaveMsg, setProfileSaveMsg] = useState('');

  useEffect(() => {
    if (initialMode === 'signup') setAuthMode('signup');
    if (initialMode === 'login') setAuthMode('login');
  }, [initialMode]);

  useEffect(() => {
    if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
  }, [user, fullName]);

  useEffect(() => {
    if (dealerProfile) {
      setEditAgency(dealerProfile.agencyName);
      setEditFullName(dealerProfile.fullName);
      setEditPhone(dealerProfile.phone);
      setEditLandline(dealerProfile.landline || '');
      setEditCity(dealerProfile.city || 'Lahore');
      setEditSpec(dealerProfile.specialization || SPECIALIZATIONS[0]);
    }
  }, [dealerProfile]);

  useEffect(() => {
    if (!user || !dealerProfile) {
      setLeads([]);
      setEncryptedThreadsCount(0);
      setUnreadChatsCount(0);
      return;
    }
    let active = true;
    fetchDealerLeads(user.uid)
      .then((items) => {
        if (active) setLeads(items);
      })
      .catch((err) => console.error('Failed to load leads:', err));

    void ensureDealerPublishedPublicKey(user.uid).catch((err) =>
      console.error('Failed to sync dealer E2EE public key:', err)
    );

    const unsubConversations = subscribeConversationsForRole(
      user.uid,
      'dealer',
      (convs) => {
        if (!active) return;
        setEncryptedThreadsCount(convs.length);
        setUnreadChatsCount(
          convs.reduce((acc, c) => acc + (c.unreadByDealer || 0), 0)
        );
      },
      (err) => console.error('Failed to subscribe dealer conversations:', err)
    );

    return () => {
      active = false;
      unsubConversations();
    };
  }, [user, dealerProfile]);

  const handleRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const [freshProfile, freshLeads] = await Promise.all([
        fetchDealerProfile(user.uid),
        fetchDealerLeads(user.uid),
        onRefreshData(),
      ]);
      if (freshProfile) onProfileChange(freshProfile);
      setLeads(freshLeads);
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoginWithGoogle = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);
    try {
      const signedInUser = await signInDealerWithGoogle();
      const existingProfile = await fetchDealerProfile(signedInUser.uid);
      if (existingProfile) {
        onProfileChange(existingProfile);
        window.location.hash = '#dealer-dashboard';
      } else {
        setFullName(signedInUser.displayName || '');
        setAuthMode('signup');
        setAuthNotice(
          'Google account verified. Complete your agency details below to finish joining as a dealer.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');

    if (agencyName.trim().length < 2) {
      setAuthError('Please enter your agency or estate name (at least 2 characters).');
      return;
    }
    if (fullName.trim().length < 2) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (phone.trim().length < 7) {
      setAuthError('Please enter a valid contact phone or WhatsApp number.');
      return;
    }

    setAuthBusy(true);
    try {
      const activeUser = user || (await signInDealerWithGoogle());
      const existingProfile = await fetchDealerProfile(activeUser.uid);
      if (existingProfile) {
        onProfileChange(existingProfile);
        window.location.hash = '#dealer-dashboard';
        return;
      }

      const created = await createDealerProfile(activeUser.uid, {
        agencyName: agencyName.trim(),
        fullName: fullName.trim(),
        email: activeUser.email || '',
        phone: phone.trim(),
        city,
        specialization,
      });
      onProfileChange(created);
      window.location.hash = '#dealer-dashboard';
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create dealer account.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          'Could not complete dealer registration. Please verify your details and try again.'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await deleteDealerListing(listingId);
      onListingDeleted(listingId);
    } catch (err) {
      console.error('Could not delete listing:', err);
    }
  };

  const handleMarkLeadRead = async (leadId: string) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: 'read' } : l))
    );
    try {
      await markLeadAsRead(leadId);
    } catch (err) {
      console.error('Could not mark lead read:', err);
    }
  };

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !dealerProfile) return;
    setProfileSaveMsg('');
    try {
      await updateDealerProfile(user.uid, {
        agencyName: editAgency,
        fullName: editFullName,
        phone: editPhone,
        landline: editLandline,
        city: editCity,
        specialization: editSpec,
      });
      onProfileChange({
        ...dealerProfile,
        agencyName: editAgency.trim(),
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        landline: editLandline.trim() || undefined,
        city: editCity,
        specialization: editSpec,
      });
      setProfileSaveMsg('Profile changes saved.');
    } catch {
      setProfileSaveMsg('Unable to update profile.');
    }
  };

  const handleSignOut = async () => {
    await signOutDealer();
    onProfileChange(null);
    window.location.hash = '#dealer-login';
  };

  if (!authReady || dealerProfileLoading) {
    return (
      <section className="min-h-[75vh] bg-[#f7f9f8] py-12 flex items-center justify-center">
        <div className="bg-white border border-[#e5eae6] rounded-[12px] px-7 py-6 text-center shadow-sm">
          <p className="text-[13px] font-bold text-[#172c40] m-0">
            Loading dealer workspace…
          </p>
        </div>
      </section>
    );
  }

  // Authenticated Dealer Workspace Shell (matches screenshots)
  if (user && dealerProfile) {
    const myListings = dealerListings.filter((item) => item.ownerId === user.uid);
    const filteredListings =
      listingFilter === 'all'
        ? myListings
        : myListings.filter((item) => item.purpose === listingFilter);
    const unreadLeadsCount = leads.filter((l) => l.status === 'unread').length;
    const totalUnreadMessages = unreadLeadsCount + unreadChatsCount;
    const totalInquiriesCount = leads.length + encryptedThreadsCount;
    const initialLetter = (dealerProfile.fullName || dealerProfile.agencyName || 'D')
      .charAt(0)
      .toUpperCase();

    const navigateTab = (hashTarget: string) => {
      setSidebarOpen(false);
      window.location.hash = hashTarget;
    };

    const navItems = [
      { id: 'dashboard', label: 'Dashboard', hash: '#dealer-dashboard', icon: LayoutGrid, badge: 0 },
      { id: 'listings', label: 'My Listings', hash: '#dealer-listings', icon: Home, badge: 0 },
      {
        id: 'messages',
        label: 'Messages',
        hash: '#dealer-messages',
        icon: MessageSquare,
        badge: totalUnreadMessages,
      },
      { id: 'add', label: 'Add Listing', hash: '#dealer-add-listing', icon: PlusCircle, badge: 0 },
      { id: 'profile', label: 'Profile', hash: '#dealer-profile', icon: UserIcon, badge: 0 },
    ] as const;

    // Group leads by month for Monthly Leads chart
    const monthlyCounts = leads.reduce<Record<string, number>>((acc, lead) => {
      const label = new Date(lead.createdAtMs).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {});
    const monthEntries = Object.entries(monthlyCounts);
    const maxMonthCount = Math.max(1, ...monthEntries.map(([, c]) => c));

    return (
      <div className="min-h-screen bg-[#f8faf9] flex flex-col lg:flex-row">
        {/* Mobile Top Bar */}
        <div className="lg:hidden h-14 px-4 bg-white border-b border-[#eef1ef] flex items-center justify-between sticky top-0 z-30">
          <a href="#home" className="inline-flex items-center gap-2">
            <span className="w-7 h-7 rounded-[7px] bg-[#00a854] text-white grid place-items-center">
              <Home className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-extrabold text-[#172c40]">
              Arze<span className="text-[#008e49]">Pak</span>
            </span>
          </a>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle dashboard menu"
            className="p-2 border border-[#e2e8f0] rounded-[7px] text-[#172c40]"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            aria-hidden="true"
          />
        )}

        {/* Fixed / Sticky Left Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } fixed lg:sticky top-0 left-0 z-50 lg:z-20 w-[244px] h-dvh overflow-y-auto bg-white border-r border-[#eef1ef] flex flex-col justify-between transition-transform duration-200 shrink-0`}
        >
          <div>
            {/* Brand Header */}
            <div className="px-4 py-4 border-b border-[#eef1ef]">
              <a href="#home" className="inline-flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[8px] bg-[#00a854] text-white grid place-items-center shrink-0">
                  <Home className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-[15px] font-extrabold leading-tight text-[#172c40]">
                    Arze<span className="text-[#008e49]">Pak</span>
                  </span>
                  <span className="block text-[10px] font-medium text-[#64748b]">
                    Dealer Dashboard
                  </span>
                </div>
              </a>
            </div>

            {/* Dealer User Block */}
            <div className="px-4 py-4 border-b border-[#eef1ef]">
              <div className="flex items-center gap-2.5 mb-2.5">
                <span className="w-9 h-9 rounded-full bg-[#00a854] text-white text-[14px] font-extrabold grid place-items-center shrink-0">
                  {initialLetter}
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-[12px] font-extrabold text-[#172c40] truncate">
                    {dealerProfile.fullName}
                  </p>
                  <p className="m-0 text-[11px] text-[#64748b] truncate">
                    {dealerProfile.agencyName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block px-2 py-0.5 rounded-[5px] bg-[#fef7e6] border border-[#f3dfa8] text-[#b7791f] text-[9px] font-extrabold tracking-wide uppercase">
                  {dealerProfile.status || 'PENDING · BASIC'}
                </span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  aria-label="Refresh dealer dashboard"
                  className="p-1 text-[#64748b] hover:text-[#172c40] transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {/* Sidebar Links */}
            <nav aria-label="Dealer dashboard navigation" className="p-3 grid gap-1">
              {navItems.map(({ id, label, hash, icon: Icon, badge }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTab(hash)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[8px] text-[12px] text-left transition-colors ${
                      active
                        ? 'bg-[#ecfaf1] text-[#008e49] font-extrabold'
                        : 'text-[#475569] font-semibold hover:bg-[#f8faf9] hover:text-[#172c40]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>
                    {badge > 0 && (
                      <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#00a854] text-white text-[10px] font-extrabold grid place-items-center tabular-nums shrink-0">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Actions */}
          <div className="p-3 border-t border-[#eef1ef] grid gap-1">
            <a
              href="#home"
              className="flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[12px] font-semibold text-[#64748b] hover:bg-[#f8faf9] hover:text-[#172c40] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Public Portal</span>
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[12px] font-semibold text-[#64748b] hover:bg-[#fff5f6] hover:text-[#bf3f4e] transition-colors text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 xl:px-10">
          {activeTab === 'dashboard' && (
            <div className="max-w-[1060px] mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-[20px] sm:text-[22px] font-extrabold text-[#172c40] m-0 mb-1">
                    Dashboard
                  </h1>
                  <p className="text-[12px] text-[#64748b] m-0">
                    Welcome back! Here&apos;s your overview.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTab('#dealer-add-listing')}
                  className="inline-flex items-center gap-1.5 bg-[#00a854] hover:bg-[#008e49] text-white rounded-[8px] px-4 py-2.5 text-[12px] font-extrabold shadow-sm transition-colors whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Add Listing</span>
                </button>
              </div>

              {/* 3 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5 mb-6">
                <div className="bg-white border border-[#edf0ed] rounded-[12px] p-5 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
                  <span className="w-9 h-9 rounded-[9px] bg-[#ecfaf1] text-[#00a854] grid place-items-center mb-4">
                    <Home className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <strong className="block text-[26px] font-extrabold text-[#172c40] tabular-nums leading-none mb-1.5">
                    {myListings.length}
                  </strong>
                  <span className="block text-[12px] text-[#64748b] mb-1">
                    Total Listings
                  </span>
                  <span className="block text-[11px] font-semibold text-[#00a854] tabular-nums">
                    {myListings.length} active
                  </span>
                </div>

                <div className="bg-white border border-[#edf0ed] rounded-[12px] p-5 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
                  <span className="w-9 h-9 rounded-[9px] bg-[#eef5ff] text-[#2563eb] grid place-items-center mb-4">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <strong className="block text-[26px] font-extrabold text-[#172c40] tabular-nums leading-none mb-1.5">
                    {totalInquiriesCount}
                  </strong>
                  <span className="block text-[12px] text-[#64748b] mb-1">
                    Total Inquiries
                  </span>
                  <span className="block text-[11px] font-semibold text-[#00a854] tabular-nums">
                    {totalUnreadMessages} unread
                  </span>
                </div>

                <div className="bg-white border border-[#edf0ed] rounded-[12px] p-5 shadow-[0_2px_10px_rgba(21,32,51,0.025)]">
                  <span className="w-9 h-9 rounded-[9px] bg-[#f6efff] text-[#9333ea] grid place-items-center mb-4">
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <strong className="block text-[26px] font-extrabold text-[#172c40] tabular-nums leading-none mb-1.5">
                    {encryptedThreadsCount}
                  </strong>
                  <span className="block text-[12px] text-[#64748b] mb-1">
                    Encrypted Chats
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateTab('#dealer-messages')}
                    className="border-0 bg-transparent p-0 text-[11px] font-bold text-[#008e49] hover:underline"
                  >
                    Open inbox →
                  </button>
                </div>
              </div>

              {/* Monthly Leads & Recent Listings */}
              <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-5 items-stretch">
                <div className="bg-white border border-[#edf0ed] rounded-[12px] p-5 shadow-[0_2px_10px_rgba(21,32,51,0.025)] flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#00a854]" aria-hidden="true" />
                      <h2 className="text-[14px] font-extrabold text-[#172c40] m-0">
                        Monthly Leads
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTab('#dealer-messages')}
                      className="text-[11px] font-bold text-[#008e49] hover:underline bg-transparent border-0 p-0"
                    >
                      View all inquiries
                    </button>
                  </div>

                  {leads.length === 0 ? (
                    <div className="flex-1 min-h-[240px] flex items-center justify-center text-[12px] text-[#94a3b8]">
                      No lead data yet
                    </div>
                  ) : (
                    <div className="grid gap-5">
                      <div className="flex items-end gap-4 h-36 pt-4 border-b border-[#edf0ed] pb-2 overflow-x-auto">
                        {monthEntries.map(([month, count]) => (
                          <div key={month} className="flex flex-col items-center gap-1.5 shrink-0">
                            <span className="text-[11px] font-bold text-[#172c40] tabular-nums">
                              {count}
                            </span>
                            <div
                              style={{
                                height: `${Math.max(16, Math.round((count / maxMonthCount) * 90))}px`,
                              }}
                              className="w-9 rounded-t-[6px] bg-[#00a854]"
                            />
                            <span className="text-[10px] text-[#64748b] whitespace-nowrap">{month}</span>
                          </div>
                        ))}
                      </div>

                      <ul className="list-none p-0 m-0 grid gap-2.5">
                        {leads.slice(0, 4).map((lead) => (
                          <li
                            key={lead.id}
                            className="p-3 rounded-[8px] border border-[#edf0ed] flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="m-0 text-[12px] font-bold text-[#172c40]">
                                {lead.buyerName} ·{' '}
                                <span className="font-medium text-[#64748b]">
                                  {lead.buyerContact}
                                </span>
                              </p>
                              <p className="m-0 mt-0.5 text-[11px] text-[#008e49] font-semibold truncate">
                                {lead.listingTitle}
                              </p>
                              {lead.message && (
                                <p className="m-0 mt-1 text-[11px] text-[#64748b] line-clamp-2">
                                  {lead.message}
                                </p>
                              )}
                            </div>
                            {lead.status === 'unread' ? (
                              <button
                                type="button"
                                onClick={() => handleMarkLeadRead(lead.id)}
                                className="shrink-0 px-2.5 py-1 rounded-[6px] bg-[#ecfaf1] text-[#008e49] text-[10px] font-bold hover:bg-[#d8f5e3]"
                              >
                                Mark read
                              </button>
                            ) : (
                              <span className="shrink-0 text-[10px] font-semibold text-[#94a3b8]">
                                Read
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#edf0ed] rounded-[12px] p-5 shadow-[0_2px_10px_rgba(21,32,51,0.025)] flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <Home className="w-4 h-4 text-[#00a854]" aria-hidden="true" />
                      <h2 className="text-[14px] font-extrabold text-[#172c40] m-0">
                        Recent Listings
                      </h2>
                    </div>
                    {myListings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => navigateTab('#dealer-listings')}
                        className="text-[11px] font-bold text-[#008e49] hover:underline bg-transparent border-0 p-0"
                      >
                        View all
                      </button>
                    )}
                  </div>

                  {myListings.length === 0 ? (
                    <div className="flex-1 min-h-[240px] flex items-center justify-center text-[12px] text-[#94a3b8]">
                      No listings yet
                    </div>
                  ) : (
                    <ul className="list-none p-0 m-0 grid gap-3">
                      {myListings.slice(0, 4).map((item) => (
                        <li
                          key={item.id}
                          className="p-3 rounded-[8px] border border-[#edf0ed] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <a
                              href={`#property/${encodeURIComponent(item.id)}`}
                              className="block text-[12px] font-bold text-[#172c40] hover:text-[#008e49] truncate"
                            >
                              {item.title}
                            </a>
                            <span className="block text-[11px] font-bold text-[#008e49] tabular-nums">
                              {item.priceLabel}
                            </span>
                            <span className="block text-[10px] text-[#64748b] truncate">
                              {item.locality}, {item.city}
                            </span>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold uppercase text-[#64748b]">
                            {item.purpose === 'rent' ? 'Rent' : 'Sale'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'listings' && (
            <div className="max-w-[1060px] mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1">
                    My Listings
                  </h1>
                  <p className="text-[12px] text-[#64748b] m-0">
                    Manage properties published under {dealerProfile.agencyName}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTab('#dealer-add-listing')}
                  className="inline-flex items-center gap-1.5 bg-[#00a854] hover:bg-[#008e49] text-white rounded-[8px] px-4 py-2.5 text-[12px] font-extrabold transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Listing</span>
                </button>
              </div>

              <div className="flex items-center gap-2 mb-5">
                {(['all', 'sale', 'rent'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setListingFilter(f)}
                    className={`px-3.5 py-1.5 rounded-[7px] text-[12px] font-bold border transition-colors ${
                      listingFilter === f
                        ? 'bg-[#00a854] border-[#00a854] text-white'
                        : 'bg-white border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1]'
                    }`}
                  >
                    {f === 'all' ? 'All' : f === 'sale' ? 'For Sale' : 'For Rent'}
                  </button>
                ))}
              </div>

              {filteredListings.length === 0 ? (
                <div className="bg-white border border-[#edf0ed] rounded-[12px] py-14 px-6 text-center">
                  <p className="text-[14px] font-bold text-[#172c40] m-0 mb-1.5">
                    No listings found
                  </p>
                  <p className="text-[12px] text-[#64748b] m-0 mb-4">
                    Create your first property listing to reach buyers and renters on ArzePak.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTab('#dealer-add-listing')}
                    className="bg-[#00a854] hover:bg-[#008e49] text-white rounded-[8px] px-4 py-2.5 text-[12px] font-extrabold"
                  >
                    + Add Listing
                  </button>
                </div>
              ) : (
                <div className="grid gap-3.5">
                  {filteredListings.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-[#edf0ed] rounded-[11px] p-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_2px_8px_rgba(21,32,51,0.02)]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-16 h-14 rounded-[8px] overflow-hidden bg-[#eef2ef] shrink-0 grid place-items-center text-[#94a3b8]">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Home className="w-5 h-5" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h2 className="m-0 text-[14px] font-extrabold text-[#172c40] truncate">
                            {item.title}
                          </h2>
                          <p className="m-0 mt-0.5 text-[12px] font-bold text-[#008e49] tabular-nums">
                            {item.priceLabel} ·{' '}
                            <span className="text-[#475569] font-semibold">
                              {item.subType || item.category} · {item.area}
                            </span>
                          </p>
                          <p className="m-0 mt-0.5 text-[11px] text-[#64748b] flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {item.locality}, {item.city}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`#property/${encodeURIComponent(item.id)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#e2e8f0] rounded-[7px] text-[11px] font-bold text-[#172c40] hover:bg-[#f8fafc]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteListing(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#f2d6da] rounded-[7px] text-[11px] font-bold text-[#bf3f4e] hover:bg-[#fff5f6]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'messages' && (
            <EncryptedInboxView
              uid={user.uid}
              role="dealer"
              leads={leads}
              onMarkLeadRead={handleMarkLeadRead}
            />
          )}

          {activeTab === 'add' && (
            <AddListingForm
              dealerProfile={dealerProfile}
              onCancel={() => navigateTab('#dealer-dashboard')}
              onSuccess={(created) => {
                onListingAdded(created);
                navigateTab('#dealer-listings');
              }}
            />
          )}

          {activeTab === 'profile' && (
            <div className="max-w-[720px] mx-auto">
              <div className="mb-5">
                <h1 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1">
                  Dealer Profile
                </h1>
                <p className="text-[12px] text-[#64748b] m-0">
                  Update your agency details and contact information.
                </p>
              </div>

              <form
                onSubmit={handleUpdateProfile}
                className="bg-white border border-[#edf0ed] rounded-[12px] p-6 shadow-[0_2px_10px_rgba(21,32,51,0.025)] grid gap-4"
              >
                <div>
                  <label
                    htmlFor="profEmail"
                    className="block text-[11px] font-bold text-[#526478] mb-1"
                  >
                    Verified Account Email
                  </label>
                  <input
                    id="profEmail"
                    disabled
                    value={dealerProfile.email}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] bg-[#f8fafc] text-[#64748b]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profAgency"
                    className="block text-[11px] font-bold text-[#526478] mb-1"
                  >
                    Agency / Estate Name
                  </label>
                  <input
                    id="profAgency"
                    required
                    minLength={2}
                    maxLength={100}
                    value={editAgency}
                    onChange={(e) => setEditAgency(e.target.value)}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="profName"
                      className="block text-[11px] font-bold text-[#526478] mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="profName"
                      required
                      minLength={2}
                      maxLength={80}
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profCity"
                      className="block text-[11px] font-bold text-[#526478] mb-1"
                    >
                      City
                    </label>
                    <select
                      id="profCity"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40] bg-white"
                    >
                      {SEARCH_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="profPhone"
                      className="block text-[11px] font-bold text-[#526478] mb-1"
                    >
                      Mobile / WhatsApp
                    </label>
                    <input
                      id="profPhone"
                      required
                      minLength={7}
                      maxLength={24}
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profLandline"
                      className="block text-[11px] font-bold text-[#526478] mb-1"
                    >
                      Landline (Optional)
                    </label>
                    <input
                      id="profLandline"
                      maxLength={24}
                      value={editLandline}
                      onChange={(e) => setEditLandline(e.target.value)}
                      className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profSpec"
                    className="block text-[11px] font-bold text-[#526478] mb-1"
                  >
                    Specialization
                  </label>
                  <select
                    id="profSpec"
                    value={editSpec}
                    onChange={(e) => setEditSpec(e.target.value)}
                    className="w-full h-10 px-3 border border-[#e2e8f0] rounded-[7px] text-[13px] text-[#172c40] bg-white"
                  >
                    {SPECIALIZATIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {profileSaveMsg && (
                  <p role="status" className="m-0 text-[12px] font-bold text-[#008e49]">
                    {profileSaveMsg}
                  </p>
                )}

                <button
                  type="submit"
                  className="bg-[#00a854] hover:bg-[#008e49] text-white rounded-[8px] py-2.5 px-5 text-[12px] font-extrabold transition-colors justify-self-start"
                >
                  Save Profile Changes
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    );
  }

  // Unauthenticated / Onboarding: Dealer Login & Join as Dealer (Signup) Split Page
  return (
    <section className="min-h-[75vh] bg-[#f7f9f8] py-8 md:py-12 pb-16">
      <div className="w-[min(1080px,92%)] mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <a
            href="#home"
            className="text-[#00783d] text-[12px] font-extrabold hover:underline whitespace-nowrap"
          >
            ← Back to ArzePak
          </a>
          <span className="text-[12px] text-[#64748b] font-medium">
            Dealer &amp; Agency Portal
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.15fr] items-stretch overflow-hidden bg-white border border-[#e5eae6] rounded-[16px] shadow-[0_14px_36px_rgba(21,32,51,0.07)]">
          <div className="bg-gradient-to-br from-[#0b3d26] via-[#075c35] to-[#00783d] text-white p-5 sm:p-7 md:p-10 flex flex-col justify-between min-w-0">
            <div>
              <div className="inline-flex items-center gap-2 text-[#b4f0c9] text-[11px] font-bold uppercase tracking-[0.1em] mb-4">
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>ArzePak Partner Network</span>
              </div>
              <h1 className="text-[24px] sm:text-[26px] md:text-[32px] font-extrabold leading-[1.18] tracking-[-0.03em] m-0 mb-4 text-balance">
                Reach serious buyers and renters across Pakistan.
              </h1>
              <p className="text-[#e2f5ea] text-[13px] leading-[1.7] m-0 mb-7 max-w-[40ch]">
                Create your agency account to publish residential homes, plots, apartments, and
                commercial listings directly onto ArzePak.
              </p>

              <ul className="list-none p-0 m-0 grid gap-3.5 text-[13px] text-[#f2fbf6]">
                {[
                  'Publish residential and commercial properties in minutes',
                  'Track buyer leads and monthly inquiries in one dashboard',
                  'Manage active inventory from one unified dealer workspace',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <Check
                      className="w-4 h-4 text-[#8be3ad] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 flex items-start gap-2.5 text-[11px] text-[#d5efe0]">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Dealer accounts use verified Google authentication for fast, passwordless
                sign-in and secure listing management.
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-7 md:p-10 flex flex-col justify-center min-w-0">
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-[9px] bg-[#f0f4f1] mb-6"
              role="tablist"
              aria-label="Dealer authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  window.location.hash = '#dealer-login';
                }}
                className={`py-2.5 px-3 rounded-[7px] text-[12px] font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  authMode === 'login'
                    ? 'bg-white text-[#172c40] shadow-[0_1px_5px_rgba(21,32,51,0.08)]'
                    : 'text-[#647487] hover:text-[#172c40]'
                }`}
              >
                Dealer Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                  window.location.hash = '#join-dealer';
                }}
                className={`py-2.5 px-3 rounded-[7px] text-[12px] font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  authMode === 'signup'
                    ? 'bg-white text-[#00783d] shadow-[0_1px_5px_rgba(21,32,51,0.08)]'
                    : 'text-[#647487] hover:text-[#172c40]'
                }`}
              >
                Join as Dealer
              </button>
            </div>

            {authNotice && (
              <div
                role="status"
                className="mb-4 p-3 rounded-[8px] bg-[#eaf8ef] border border-[#bde6cb] text-[#00783d] text-[12px] font-medium"
              >
                {authNotice}
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-[8px] bg-[#fff2f3] border border-[#f5c2c7] text-[#a52834] text-[12px] font-medium"
              >
                {authError}
              </div>
            )}

            {authMode === 'login' ? (
              <div>
                <h2 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1.5">
                  Dealer Sign In
                </h2>
                <p className="text-[13px] text-[#64748b] m-0 mb-6 leading-relaxed">
                  Sign in with your registered Google account to open your dealer dashboard and
                  manage property listings.
                </p>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleLoginWithGoogle}
                  className="w-full h-11 flex items-center justify-center gap-2.5 bg-white hover:bg-[#f8faf9] border border-[#cfd8d2] rounded-[8px] text-[13px] font-extrabold text-[#172c40] shadow-[0_2px_6px_rgba(0,0,0,0.04)] transition-colors disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                  <span>{authBusy ? 'Signing in…' : 'Continue with Google'}</span>
                </button>

                <div className="mt-6 pt-5 border-t border-[#edf0ed] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#64748b]">New agency or independent dealer?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError('');
                      window.location.hash = '#join-dealer';
                    }}
                    className="text-[#00783d] font-extrabold hover:underline bg-transparent border-0 p-0"
                  >
                    Join as a dealer →
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSignupSubmit}>
                <h2 className="text-[22px] font-extrabold text-[#172c40] m-0 mb-1.5">
                  Create Dealer Account
                </h2>
                <p className="text-[13px] text-[#64748b] m-0 mb-5 leading-relaxed">
                  Register your estate agency to list properties for sale and rent on ArzePak.
                </p>

                <div className="grid gap-3.5">
                  <div>
                    <label
                      htmlFor="signupAgency"
                      className="block text-[11px] font-bold text-[#526478] mb-1"
                    >
                      Agency / Estate Name
                    </label>
                    <input
                      id="signupAgency"
                      required
                      minLength={2}
                      maxLength={100}
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder="e.g. Al-Noor Associates"
                      className="w-full h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[13px] text-[#172c40]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="signupName"
                        className="block text-[11px] font-bold text-[#526478] mb-1"
                      >
                        Your Full Name
                      </label>
                      <input
                        id="signupName"
                        required
                        minLength={2}
                        maxLength={80}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Usman Tariq"
                        className="w-full h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[13px] text-[#172c40]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="signupPhone"
                        className="block text-[11px] font-bold text-[#526478] mb-1"
                      >
                        Phone / WhatsApp
                      </label>
                      <input
                        id="signupPhone"
                        required
                        minLength={7}
                        maxLength={24}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+92 300 1234567"
                        className="w-full h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[13px] text-[#172c40]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="signupCity"
                        className="block text-[11px] font-bold text-[#526478] mb-1"
                      >
                        Primary City
                      </label>
                      <select
                        id="signupCity"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[13px] text-[#172c40] bg-white"
                      >
                        {SEARCH_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="signupSpec"
                        className="block text-[11px] font-bold text-[#526478] mb-1"
                      >
                        Specialization
                      </label>
                      <select
                        id="signupSpec"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        className="w-full h-10 px-3 border border-[#dce2e8] rounded-[7px] text-[13px] text-[#172c40] bg-white"
                      >
                        {SPECIALIZATIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="mt-1 w-full h-11 bg-[#008e49] hover:bg-[#00783d] disabled:opacity-60 text-white rounded-[8px] text-[13px] font-extrabold transition-colors"
                  >
                    {authBusy
                      ? 'Creating dealer account…'
                      : user
                        ? 'Complete Dealer Registration'
                        : 'Sign Up with Google & Create Account'}
                  </button>
                </div>

                <div className="mt-5 pt-4 border-t border-[#edf0ed] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#64748b]">Already have a dealer account?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      window.location.hash = '#dealer-login';
                    }}
                    className="text-[#00783d] font-extrabold hover:underline bg-transparent border-0 p-0"
                  >
                    Dealer login →
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

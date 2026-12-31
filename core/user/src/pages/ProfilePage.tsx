import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { usePageGuide } from '@inventory-platform/routing';
import { PROFILE_GUIDE_ID, PROFILE_MARKS, profileGuideSteps } from '../lib/pageGuides';
import { useLocation, useNavigationType, useSearchParams } from 'react-router';
import { isHrShop } from '@inventory-platform/contracts';
import { Store } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  Inline,
  PageHeader,
  Stack,
  Text,
  cn,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { shopsApi } from '../api/shops.api';
import {
  ShopProfileForm,
  InvoiceSettingsSection,
  InvoiceSeriesSection,
  ShopBrandingSection,
  orderProfileTabs,
  ProfileTabPanel,
  ProfileTabs,
  useProfileTabExtensions,
  type ProfileTabKey,
} from '../ui';
import type { Location as LocationType, ShopDetailResponse, ShopType } from '../model/shop.types';

export function meta() {
  return [
    { title: 'Shop Profile - StockKart' },
    { name: 'description', content: 'View and edit your shop information' },
  ];
}

const emptyLocation: LocationType = {
  primaryAddress: '',
  secondaryAddress: '',
  state: '',
  city: '',
  pin: '',
  country: 'IND',
};

function formatAddress(location: LocationType) {
  return [
    location.primaryAddress,
    location.secondaryAddress,
    [location.city, location.state, location.pin].filter(Boolean).join(', '),
    location.country === 'IND' ? 'India' : location.country,
  ]
    .filter(Boolean)
    .join(' · ');
}

function displayValue(value?: string | null): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : '—';
}

function formatShopType(shopType?: ShopType | null): string {
  if (!shopType) return '—';
  return shopType.charAt(0) + shopType.slice(1).toLowerCase();
}

function formatVertical(verticalId?: string | null): string {
  const id = verticalId?.trim();
  if (!id) return '—';
  if (isHrShop(id)) return 'HR only';
  return id.replace(/[-_]/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatStatus(status?: string | null): string {
  const value = status?.trim();
  if (!value) return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatOpenedOn(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function ProfileField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <Box className={cn(surfaceChrome.profileField, wide && surfaceChrome.profileFieldWide)}>
      <Text as="p" className={surfaceChrome.profileFieldLabel}>
        {label}
      </Text>
      <Text as="p" className={surfaceChrome.profileFieldValue}>
        {value}
      </Text>
    </Box>
  );
}

export function ProfilePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const extensions = useProfileTabExtensions();
  // Deep-link support: `?tab=<id>` selects a built-in or registered tab on mount.
  const tabParam = searchParams.get('tab')?.trim();
  const [activeTab, setActiveTab] = useState<ProfileTabKey>(() => tabParam || 'shop');
  // A link to another tab followed while this page is open. A replaced URL is a tab saving its
  // own state (HR's section), which must not move the page.
  const { key: locationKey } = useLocation();
  const navigationType = useNavigationType();
  const followLink = useEffectEvent(() => {
    if (navigationType !== 'REPLACE') setActiveTab(tabParam || 'shop');
  });
  useEffect(() => followLink(), [locationKey]);
  // A deep link to a tab hidden for this shop (rate rules on a cafe) falls back to Shop.
  const showShopTab = useCallback(() => setActiveTab('shop'), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shop, setShop] = useState<ShopDetailResponse | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTagline, setEditTagline] = useState('');
  const [editLocation, setEditLocation] = useState<LocationType>(emptyLocation);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadShop = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await shopsApi.getActiveShop();
      setShop(data);
      setEditTagline(data.tagline ?? '');
      setEditLocation(
        data.location
          ? {
              primaryAddress: data.location.primaryAddress ?? '',
              secondaryAddress: data.location.secondaryAddress ?? '',
              state: data.location.state ?? '',
              city: data.location.city ?? '',
              pin: data.location.pin ?? '',
              country: data.location.country ?? 'IND',
            }
          : { ...emptyLocation },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shop');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  const handleTabChange = (id: ProfileTabKey) => {
    setActiveTab(id);
    // In the address so Back returns to this tab. Others stay: HR keeps its open section.
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.set('tab', id);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
    if (id !== 'shop') {
      setEditing(false);
      setSaveError(null);
    }
  };

  const handleStartEdit = () => {
    if (shop) {
      setEditTagline(shop.tagline ?? '');
      setEditLocation(
        shop.location
          ? {
              primaryAddress: shop.location.primaryAddress ?? '',
              secondaryAddress: shop.location.secondaryAddress ?? '',
              state: shop.location.state ?? '',
              city: shop.location.city ?? '',
              pin: shop.location.pin ?? '',
              country: shop.location.country ?? 'IND',
            }
          : { ...emptyLocation },
      );
    }
    setSaveError(null);
    setEditing(true);
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await shopsApi.updateActiveShop({
        tagline: editTagline.trim() || undefined,
        location: {
          primaryAddress: editLocation.primaryAddress.trim(),
          secondaryAddress: editLocation.secondaryAddress?.trim() || undefined,
          state: editLocation.state.trim(),
          city: editLocation.city.trim(),
          pin: editLocation.pin.trim(),
          country: editLocation.country.trim() || 'IND',
        },
      });
      setShop(updated);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update shop');
    } finally {
      setSaving(false);
    }
  };

  const hrShop = isHrShop(shop?.verticalId);
  // A tab an HR-only shop does not have (a deep link, an old bookmark) shows Shop instead.
  const shownTab =
    hrShop && !orderProfileTabs(extensions, true).some((tab) => tab.id === activeTab)
      ? 'shop'
      : activeTab;
  const activeExtension = extensions.find((ext) => ext.id === shownTab);

  // Tour (spec guided-tour): one step per tab, each opened in turn, then back to the tab the user
  // was on. Switching straight with setActiveTab keeps an edit in progress; the tour never starts
  // by itself during one.
  const tabBeforeTour = useRef<ProfileTabKey | null>(null);
  usePageGuide({
    id: PROFILE_GUIDE_ID,
    ready: !loading && shop !== null,
    steps: profileGuideSteps({
      hrShop,
      showTab: (tab) => {
        if (tabBeforeTour.current === null) tabBeforeTour.current = activeTab;
        setActiveTab(tab);
      },
    }),
    canAutoStart: () => !editing,
    onClose: () => {
      if (tabBeforeTour.current !== null) setActiveTab(tabBeforeTour.current);
      tabBeforeTour.current = null;
    },
  });

  if (loading) {
    return (
      <Stack gap="md" className={surfaceChrome.profileShellWide}>
        <CenteredLoader label="Loading profile…" />
      </Stack>
    );
  }

  if (error || !shop) {
    return (
      <Stack gap="md" className={surfaceChrome.profileShellWide}>
        <Alert variant="danger">{error ?? 'Shop not found'}</Alert>
      </Stack>
    );
  }

  // An HR-only shop sells nothing: no shop type, drug licence or food licence.
  const aboutFields = [
    ...(hrShop ? [] : [{ label: 'Type', value: formatShopType(shop.shopType) }]),
    { label: 'Vertical', value: formatVertical(shop.verticalId) },
    { label: 'Status', value: formatStatus(shop.status) },
    { label: 'Opened', value: formatOpenedOn(shop.createdAt) },
  ];

  const contactFields = [
    { label: 'Email', value: displayValue(shop.contactEmail) },
    { label: 'Phone', value: displayValue(shop.contactPhone) },
  ];

  const businessFields = [
    { label: 'GSTIN', value: displayValue(shop.gstinNo) },
    { label: 'PAN', value: displayValue(shop.panNo) },
    ...(hrShop
      ? []
      : [
          { label: 'DL No', value: displayValue(shop.dlNo) },
          { label: 'FSSAI', value: displayValue(shop.fssai) },
        ]),
  ];

  return (
    <Stack gap="md" className={surfaceChrome.profileShellWide}>
      <PageHeader description="View and edit your active shop information" />
      <Box data-guide={PROFILE_MARKS.tabs}>
        <ProfileTabs activeTab={shownTab} onTabChange={handleTabChange} hrShop={hrShop} />
      </Box>

      {shownTab === 'shop' ? (
        !editing ? (
          <Box className={surfaceChrome.profileCard}>
            <Box className={surfaceChrome.profileHero}>
              <Box className={surfaceChrome.profileHeroMain}>
                <Box as="span" className={surfaceChrome.profileHeroIcon} aria-hidden>
                  <Store size={20} strokeWidth={2.1} />
                </Box>
                <Box className={surfaceChrome.profileHeroText}>
                  <Text as="h2" className={surfaceChrome.profileHeroTitle}>
                    {shop.name}
                  </Text>
                  <Text as="p" className={surfaceChrome.profileHeroTagline}>
                    {shop.tagline?.trim() || 'No tagline yet'}
                  </Text>
                </Box>
              </Box>
              <Button type="button" variant="solid" size="sm" onClick={handleStartEdit}>
                Edit profile
              </Button>
            </Box>

            <Box className={surfaceChrome.profileBody} data-guide={PROFILE_MARKS.details}>
              <Box className={surfaceChrome.profileSection}>
                <Text as="p" className={surfaceChrome.profileSectionLabel}>
                  Shop
                </Text>
                <Box className={surfaceChrome.profileFieldGrid}>
                  {aboutFields.map((field) => (
                    <ProfileField key={field.label} label={field.label} value={field.value} />
                  ))}
                </Box>
              </Box>

              <Box className={surfaceChrome.profileSection}>
                <Text as="p" className={surfaceChrome.profileSectionLabel}>
                  Contact
                </Text>
                <Box className={surfaceChrome.profileFieldGrid}>
                  {contactFields.map((field) => (
                    <ProfileField key={field.label} label={field.label} value={field.value} />
                  ))}
                </Box>
              </Box>

              <Box className={surfaceChrome.profileSection}>
                <Text as="p" className={surfaceChrome.profileSectionLabel}>
                  Business details
                </Text>
                <Box className={surfaceChrome.profileFieldGrid}>
                  {businessFields.map((field) => (
                    <ProfileField key={field.label} label={field.label} value={field.value} />
                  ))}
                </Box>
              </Box>

              {shop.location ? (
                <Box className={surfaceChrome.profileSection}>
                  <Text as="p" className={surfaceChrome.profileSectionLabel}>
                    Address
                  </Text>
                  <Box className={surfaceChrome.profileFieldGrid}>
                    <ProfileField label="Location" value={formatAddress(shop.location)} wide />
                  </Box>
                </Box>
              ) : null}
            </Box>
          </Box>
        ) : (
          <Box className={surfaceChrome.profileCard}>
            <Box className={surfaceChrome.profileEditHeader}>
              <Box>
                <Text as="h2" className={surfaceChrome.profileEditTitle}>
                  Edit shop
                </Text>
                <Text variant="caption" color="secondary">
                  {shop.name} · Name, contact, and tax IDs are read-only
                </Text>
              </Box>
            </Box>
            <Box className={surfaceChrome.profileEditBody}>
              <Stack gap="md">
                {saveError ? <Alert variant="danger">{saveError}</Alert> : null}
                <ShopProfileForm
                  tagline={editTagline}
                  onTaglineChange={setEditTagline}
                  location={editLocation}
                  onLocationChange={setEditLocation}
                  disabled={saving}
                />
                <Inline gap="sm" className={surfaceChrome.profileEditActions}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button type="button" variant="solid" onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                </Inline>
              </Stack>
            </Box>
          </Box>
        )
      ) : null}

      {hrShop && shownTab === 'shop' ? <ShopBrandingSection /> : null}

      {shownTab === 'numbering' ? (
        <Box data-guide={PROFILE_MARKS.numbering}>
          <InvoiceSeriesSection />
        </Box>
      ) : null}
      {shownTab === 'invoice' ? (
        <Box data-guide={PROFILE_MARKS.invoice}>
          <InvoiceSettingsSection />
        </Box>
      ) : null}
      {activeExtension ? (
        <Box data-guide={PROFILE_MARKS.panel} data-profile-tab={activeExtension.id}>
          <ProfileTabPanel extension={activeExtension} onHidden={showShopTab} />
        </Box>
      ) : null}
    </Stack>
  );
}

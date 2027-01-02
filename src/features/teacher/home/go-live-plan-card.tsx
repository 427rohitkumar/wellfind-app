import type { ParentPopulationPin, PlanOrderResponse, TeacherKycState } from '../onboarding/api';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Animated, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { WebView } from 'react-native-webview';

import { ArrowRight, ClipboardList, ShieldCheck } from '@/components/ui/icons';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getErrorMessage } from '@/lib/api/client';
import { createTeacherPlanOrder, uploadTeacherKycDoc, verifyTeacherPlanPayment } from '../onboarding/api';
import { isWebViewSafeUri, UNVERIFY_TICK_ICON, useInlinedAssetUri, useInlinedDefaultTeacherAvatar, VERIFY_TICK_ICON } from '../teacher-avatar';
import { RazorpayCheckoutModal } from './razorpay-checkout-modal';

function buildPreviewMapHtml(opts: {
  lat: number;
  lng: number;
  radiusKm: number;
  initials: string;
  avatarUrl?: string | null;
  defaultAvatarSrc: string;
  tickSrc: string;
  isLive?: boolean;
  isKycVerified?: boolean;
  parentPins?: ParentPopulationPin[];
}) {
  const radiusMeters = Math.max(120, Math.round((opts.radiusKm / 1.4) * 1000));
  const rawSafeAvatar = (opts.avatarUrl ?? '').replace(/[<>&'"]/g, '');
  const imgSrc = isWebViewSafeUri(rawSafeAvatar) ? rawSafeAvatar : (isWebViewSafeUri(opts.defaultAvatarSrc) ? opts.defaultAvatarSrc : '');
  const fallbackPinSvg = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0F172A;color:#35D0BA;font-family:sans-serif;font-size:13px;font-weight:800;">${opts.initials || 'T'}</div>`;
  const innerHtml = imgSrc
    ? `<img src="${imgSrc}" alt="" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display=&#39;none&#39;;if(this.nextElementSibling)this.nextElementSibling.style.display=&#39;flex&#39;;" /><div style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:#0F172A;color:#35D0BA;font-family:sans-serif;font-size:13px;font-weight:800;">${opts.initials || 'T'}</div>`
    : fallbackPinSvg;

  const liveDots = opts.isLive
    ? (opts.parentPins && opts.parentPins.length > 0
        ? opts.parentPins.slice(0, 8).map(p => ({ lat: p.latitude, lng: p.longitude, color: p.dotColor }))
        : [
            { lat: opts.lat + 0.0018, lng: opts.lng - 0.0021, color: 'green' },
            { lat: opts.lat - 0.0015, lng: opts.lng + 0.0019, color: 'green' },
            { lat: opts.lat + 0.0011, lng: opts.lng + 0.0024, color: 'orange' },
            { lat: opts.lat - 0.0021, lng: opts.lng - 0.0013, color: 'green' },
          ])
    : [];
  const dotsJson = JSON.stringify(liveDots);

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F1F5F9; }
    .pin-scene { position: relative; width: 240px; height: 80px; }
    .pin-wrap { position: relative; left: 16px; top: 8px; width: 48px; height: 64px; display: flex; flex-direction: column; align-items: center; }
    .pin-verified-tick {
      position: absolute; right: -4px; top: -4px; width: 19px; height: 19px; border-radius: 999px;
      background: ${opts.isKycVerified ? '#FFFFFF' : '#334155'}; padding: 2px; object-fit: contain;
      box-shadow: 0 2px 5px rgba(15, 23, 42, 0.35); z-index: 5;
    }
    .pin-drop {
      width: 44px; height: 44px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg); background: #00B894;
      box-shadow: 0 4px 10px rgba(15, 23, 42, 0.28);
      display: flex; align-items: center; justify-content: center;
    }
    .pin-avatar {
      width: 34px; height: 34px; border-radius: 999px; transform: rotate(45deg);
      background: #0F172A; border: 2px solid #FFFFFF; color: #FFFFFF;
      overflow: hidden; display: flex; align-items: center; justify-content: center;
    }
    .pin-dot { width: 9px; height: 9px; border-radius: 999px; background: #00B894; margin-top: 6px; }
    .s-dot { width: 10px; height: 10px; border-radius: 999px; box-shadow: 0 1px 4px rgba(15, 23, 42, 0.35); }
    .red-shield {
      position: absolute; left: 50px; top: 4px; width: 22px; height: 22px;
      border-radius: 999px; background: #EF4444; border: 2px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(239, 68, 68, 0.45);
      display: flex; align-items: center; justify-content: center;
    }
    .rays { position: absolute; left: 56px; top: -10px; }
    .arrow { position: absolute; left: 74px; top: 14px; }
    .gv-pill {
      position: absolute; left: 100px; top: 8px;
      display: flex; align-items: center; gap: 5px;
      background: #FFFFFF; border: 1.5px solid #059669; border-radius: 999px;
      padding: 4px 10px; box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
      font-family: sans-serif; font-size: 11px; font-weight: 800; color: #059669; white-space: nowrap;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', {
      zoomControl: false, attributionControl: false, dragging: false,
      touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false
    }).setView([${opts.lat}, ${opts.lng}], 15.2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    L.circle([${opts.lat}, ${opts.lng}], {
      radius: ${radiusMeters}, color: '#00B894', weight: 1.8, dashArray: '5, 5',
      fillColor: '#00B894', fillOpacity: 0.16
    }).addTo(map);
    const dotColors = { green: '#16A34A', orange: '#F97316', red: '#DC2626' };
    (${dotsJson}).forEach(function(pt) {
      const c = dotColors[pt.color] || '#16A34A';
      const dIcon = L.divIcon({ className: '', html: '<div class="s-dot" style="background:' + c + '"></div>', iconSize: [10, 10], iconAnchor: [5, 5] });
      L.marker([pt.lat, pt.lng], { icon: dIcon, zIndexOffset: 600 }).addTo(map);
    });
    const shieldSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';
    const gvShield = '<svg width="13" height="13" viewBox="0 0 24 24" fill="#059669"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4" stroke="#FFF" stroke-width="2.2" fill="none"/></svg>';
    const raysSvg = '<svg class="rays" width="22" height="16" viewBox="0 0 22 16"><line x1="5" y1="12" x2="2" y2="2" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/><line x1="11" y1="12" x2="14" y2="3" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/><line x1="14" y1="14" x2="20" y2="9" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/></svg>';
    const arrowSvg = '<svg class="arrow" width="26" height="16" viewBox="0 0 26 16" fill="none"><path d="M24 6 C17 11, 10 11, 3 6" stroke="#059669" stroke-width="2.2" stroke-linecap="round"/><path d="M7 3 L2 6 L6 10" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const pinHtml = ${opts.isLive
      ? `'<div class="pin-wrap" style="left:0;top:0;"><div class="pin-drop"><div class="pin-avatar">${innerHtml}</div></div>${opts.tickSrc ? `<img class="pin-verified-tick" alt="" src="${opts.tickSrc}" onerror="this.style.display=&#39;none&#39;;" />` : ''}</div>'`
      : `'<div class="pin-scene"><div class="pin-wrap" style="position:absolute;"><div class="pin-drop"><div class="pin-avatar">${innerHtml}</div></div><div class="pin-dot"></div></div><div class="red-shield">' + shieldSvg + '</div>' + raysSvg + arrowSvg + '<div class="gv-pill">' + gvShield + '<span>Get Verified</span></div></div>'`};
    const icon = L.divIcon({
      className: '',
      html: pinHtml,
      iconSize: ${opts.isLive ? '[48, 56]' : '[240, 80]'},
      iconAnchor: ${opts.isLive ? '[24, 52]' : '[40, 67]'}
    });
    L.marker([${opts.lat}, ${opts.lng}], { icon, zIndexOffset: 900 }).addTo(map);
  </script>
</body>
</html>`;
}

function MiniMapStatusBadge({
  isLive,
  isKycVerified,
  blinkAnim,
}: {
  isLive: boolean;
  isKycVerified: boolean;
  blinkAnim: Animated.Value;
}) {
  if (!isLive) {
    return (
      <View style={styles.notVerifiedBadge}>
        <ShieldCheck size={12} color="#DC2626" />
        <Text style={styles.notVerifiedText}>Not Verified</Text>
      </View>
    );
  }
  return (
    <View style={isKycVerified ? styles.verifiedLiveBadge : styles.liveNotVerifiedBadge}>
      {isKycVerified
        ? <Image source={VERIFY_TICK_ICON} style={{ width: 14, height: 14 }} />
        : (
            <View style={styles.unverifyIconCircle}>
              <Image source={UNVERIFY_TICK_ICON} style={{ width: 11, height: 11 }} />
            </View>
          )}
      <Text style={isKycVerified ? styles.verifiedLiveText : styles.notVerifiedRedText}>
        {isKycVerified ? 'Verified ·' : 'Not Verified ·'}
      </Text>
      <View style={styles.liveDotWrap}>
        <Animated.View style={[styles.liveBlinkDot, { opacity: blinkAnim }]} />
        <Animated.Text style={[styles.liveGreenBlinkText, { opacity: blinkAnim }]}>Live</Animated.Text>
      </View>
    </View>
  );
}

function MiniMapBanner({
  locality,
  initials,
  avatarUrl,
  gender,
  latitude,
  longitude,
  radiusKm,
  isLive = false,
  isKycVerified = false,
  parentPins,
}: {
  locality: string;
  initials: string;
  avatarUrl?: string | null;
  gender?: string | null;
  latitude: number;
  longitude: number;
  radiusKm: number;
  isLive?: boolean;
  isKycVerified?: boolean;
  parentPins?: ParentPopulationPin[];
}) {
  const defaultAvatarSrc = useInlinedDefaultTeacherAvatar(gender);
  const tickSrc = useInlinedAssetUri(isKycVerified ? VERIFY_TICK_ICON : UNVERIFY_TICK_ICON);
  const blinkAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!isLive)
      return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0.2, duration: 650, useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isLive, blinkAnim]);

  const html = React.useMemo(
    () => buildPreviewMapHtml({ lat: latitude, lng: longitude, radiusKm, initials, avatarUrl, defaultAvatarSrc, tickSrc, isLive, isKycVerified, parentPins }),
    [latitude, longitude, radiusKm, initials, avatarUrl, defaultAvatarSrc, tickSrc, isLive, isKycVerified, parentPins],
  );

  return (
    <View style={styles.mapBanner}>
      {Platform.OS === 'web'
        ? (
            <View style={styles.webMapFallback}>
              <Text style={styles.webMapText}>
                {locality || 'Patna'}
                {' · '}
                {radiusKm}
                {' '}
                km
              </Text>
            </View>
          )
        : (
            <View pointerEvents="none" style={styles.webviewWrap}>
              <WebView source={{ html }} style={styles.webview} javaScriptEnabled domStorageEnabled />
            </View>
          )}

      <MiniMapStatusBadge isLive={isLive} isKycVerified={isKycVerified} blinkAnim={blinkAnim} />

      {!isLive
        ? (
            <View style={styles.mapLocalityPill}>
              <View style={styles.mapLocalityDot} />
              <Text style={styles.mapLocalityText} numberOfLines={1}>
                {locality || 'Patna'}
              </Text>
            </View>
          )
        : null}
    </View>
  );
}

function PlanOptionRow({
  active,
  price,
  label,
  badge,
  onPress,
}: {
  active: boolean;
  price: string;
  label: string;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.planRow, active && styles.planRowActive]} onPress={onPress}>
      <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
        {active ? <View style={styles.radioInner} /> : null}
      </View>
      <View style={styles.planTextCol}>
        <Text style={styles.planPrice}>{price}</Text>
        <Text style={styles.planLabel}>{label}</Text>
      </View>
      {badge
        ? (
            <View style={styles.bestBadge}>
              <Text style={styles.bestBadgeText}>{badge}</Text>
            </View>
          )
        : null}
    </Pressable>
  );
}

async function activateTeacherPlan(
  planType: '6_months' | '1_year',
  onActivated: () => void,
  onOpenRazorpay: (order: PlanOrderResponse) => void,
) {
  const order = await createTeacherPlanOrder(planType);
  if (order.mode === 'test_bypass') {
    const res = await verifyTeacherPlanPayment({
      planType,
      orderId: order.orderId,
      paymentId: `test_pay_${Date.now()}`,
    });
    showMessage({ message: res.message, type: 'success' });
    onActivated();
    return;
  }
  onOpenRazorpay(order);
}

async function verifyRazorpayOrder(
  planType: '6_months' | '1_year',
  res: { paymentId: string; orderId: string; signature: string },
  onActivated: () => void,
) {
  const out = await verifyTeacherPlanPayment({
    planType,
    orderId: res.orderId,
    paymentId: res.paymentId,
    signature: res.signature,
  });
  showMessage({ message: out.message, type: 'success' });
  onActivated();
}

const MAX_KYC_BYTES = 5 * 1024 * 1024;
const ALLOWED_KYC_MIME = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_KYC_EXT = /\.(pdf|jpe?g|png|webp)$/i;

function validateKycFile(asset: { name?: string | null; mimeType?: string | null; size?: number | null }): string | null {
  const mime = (asset.mimeType || '').toLowerCase().trim();
  const name = (asset.name || '').trim();
  const typeOk = (mime && ALLOWED_KYC_MIME.has(mime)) || ALLOWED_KYC_EXT.test(name);
  if (!typeOk)
    return 'Only PDF, JPG, PNG, or WEBP files are allowed.';
  if (typeof asset.size === 'number' && asset.size > MAX_KYC_BYTES) {
    const mb = (asset.size / (1024 * 1024)).toFixed(1);
    return `File too large (${mb} MB). Maximum allowed size is 5 MB.`;
  }
  return null;
}

export function KycUploadSection({
  kyc,
  onUploaded,
}: {
  kyc?: TeacherKycState;
  onUploaded: () => void;
}) {
  const [uploading, setUploading] = React.useState<'aadhaarDocument' | 'qualificationDocument' | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [uploadingName, setUploadingName] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const aadhaarDone = kyc?.aadhaarStatus === 'uploaded' || kyc?.aadhaarStatus === 'verified';
  const qualDone = kyc?.qualificationStatus === 'uploaded' || kyc?.qualificationStatus === 'verified';

  const pickAndUpload = async (field: 'aadhaarDocument' | 'qualificationDocument') => {
    setErrorMsg(null);
    let res: DocumentPicker.DocumentPickerResult;
    try {
      res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
    }
    catch (err) {
      const msg = getErrorMessage(err) || 'Could not open file picker.';
      setErrorMsg(msg);
      showMessage({ message: msg, type: 'danger' });
      return;
    }

    const asset = res.assets?.[0];
    if (res.canceled || !asset?.uri)
      return;

    const validationError = validateKycFile(asset);
    if (validationError) {
      setErrorMsg(validationError);
      showMessage({ message: validationError, type: 'warning' });
      return;
    }

    setUploading(field);
    setUploadingName(asset.name || (field === 'aadhaarDocument' ? 'Aadhaar document' : 'Degree document'));
    setProgress(5);
    try {
      const out = await uploadTeacherKycDoc(
        field,
        { uri: asset.uri, name: asset.name, mimeType: asset.mimeType },
        pct => setProgress(Math.max(5, pct)),
      );
      setProgress(100);
      showMessage({ message: out.message, type: 'success' });
      onUploaded();
    }
    catch (err) {
      const msg = getErrorMessage(err) || 'Upload failed. Please try again.';
      setErrorMsg(msg);
      showMessage({ message: msg, type: 'danger' });
    }
    finally {
      setUploading(null);
      setProgress(0);
      setUploadingName('');
    }
  };

  return (
    <View style={styles.kycBox}>
      <View style={styles.kycHead}>
        <Text style={styles.kycTitle}>KYC Documents (PDF or Image, max 5 MB)</Text>
        <Text style={styles.kycStatusPill}>
          {aadhaarDone && qualDone && kyc?.status === 'verified'
            ? 'Verified ✓'
            : aadhaarDone && qualDone
              ? 'Pending Review'
              : 'Required'}
        </Text>
      </View>

      <View style={styles.kycRow}>
        <Pressable
          style={[styles.kycBtn, aadhaarDone && styles.kycBtnDone, Boolean(uploading) && styles.kycBtnDisabled]}
          disabled={Boolean(uploading)}
          onPress={() => void pickAndUpload('aadhaarDocument')}
        >
          {uploading === 'aadhaarDocument'
            ? <ActivityIndicator size="small" color="#0D9488" />
            : <ClipboardList size={14} color={aadhaarDone ? '#059669' : '#0D9488'} />}
          <Text style={[styles.kycBtnText, aadhaarDone && styles.kycBtnTextDone]}>
            {aadhaarDone ? 'Aadhaar ✓' : 'Aadhaar File'}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.kycBtn, qualDone && styles.kycBtnDone, Boolean(uploading) && styles.kycBtnDisabled]}
          disabled={Boolean(uploading)}
          onPress={() => void pickAndUpload('qualificationDocument')}
        >
          {uploading === 'qualificationDocument'
            ? <ActivityIndicator size="small" color="#0D9488" />
            : <ClipboardList size={14} color={qualDone ? '#059669' : '#0D9488'} />}
          <Text style={[styles.kycBtnText, qualDone && styles.kycBtnTextDone]}>
            {qualDone ? 'Degree ✓' : 'Degree File'}
          </Text>
        </Pressable>
      </View>

      {uploading
        ? (
            <View style={styles.kycProgressWrap}>
              <View style={styles.kycProgressHead}>
                <Text style={styles.kycProgressName} numberOfLines={1}>{`Uploading ${uploadingName}...`}</Text>
                <Text style={styles.kycProgressPct}>{`${progress}%`}</Text>
              </View>
              <View style={styles.kycProgressTrack}>
                <View style={[styles.kycProgressFill, { width: `${progress}%` }]} />
              </View>
            </View>
          )
        : null}

      {errorMsg
        ? (
            <View style={styles.kycErrorBox}>
              <Text style={styles.kycErrorText}>{errorMsg}</Text>
            </View>
          )
        : null}
    </View>
  );
}

function closeCheckoutWithToast(
  setRzOrder: (o: PlanOrderResponse | null) => void,
  message: string,
  type: 'info' | 'danger',
) {
  setRzOrder(null);
  showMessage({ message, type });
}

function computeInitials(name?: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2)
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  return parts[0]?.charAt(0).toUpperCase() || 'T';
}

function PlanPricingSplit({
  planType,
  onSelect,
}: {
  planType: '6_months' | '1_year';
  onSelect: (next: '6_months' | '1_year') => void;
}) {
  return (
    <View style={styles.middleSplit}>
      <View style={styles.infoCol}>
        <Text style={styles.title}>Go Live &amp; Get Verified</Text>
        <Text style={styles.subtitle}>
          Pay plan fee to appear on the Parent Map immediately; upload KYC docs for the Verified ✓ badge.
        </Text>
      </View>
      <View style={styles.priceCol}>
        <PlanOptionRow active={planType === '1_year'} price="₹499" label="6 Months" badge="Best" onPress={() => onSelect('1_year')} />
        <PlanOptionRow active={planType === '6_months'} price="₹299" label="3 Months" onPress={() => onSelect('6_months')} />
      </View>
    </View>
  );
}

function PayNowButton({
  paying,
  amountText,
  onPress,
}: {
  paying: boolean;
  amountText: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.payBtn, paying && styles.payBtnDisabled]} onPress={onPress} disabled={paying}>
      {paying
        ? <ActivityIndicator color="#FFFFFF" />
        : (
            <View style={styles.payBtnInner}>
              <ShieldCheck size={17} color="#FFFFFF" />
              <Text style={styles.payBtnText}>
                Pay
                {' '}
                {amountText}
                {' '}
                &amp; Get Verified
              </Text>
              <ArrowRight width={10} height={14} color="#FFFFFF" />
            </View>
          )}
    </Pressable>
  );
}

export function LiveVisibilityCard({
  locality,
  name,
  gender,
  avatarUrl,
  latitude,
  longitude,
  radiusKm,
  planType,
  kyc,
  parentPins,
  onUploaded: _onUploaded,
}: {
  locality?: string;
  name?: string;
  gender?: string | null;
  avatarUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number | null;
  planType?: '6_months' | '1_year';
  kyc?: TeacherKycState;
  parentPins?: ParentPopulationPin[];
  onUploaded: () => void;
}) {
  const router = useRouter();
  const initials = computeInitials(name);
  const lat = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : 25.5941;
  const lng = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : 85.1376;
  const rad = typeof radiusKm === 'number' && radiusKm > 0 ? radiusKm : 1;
  const hasUploadedDocs = Boolean(
    (kyc?.aadhaarStatus === 'uploaded' || kyc?.aadhaarStatus === 'verified')
    && (kyc?.qualificationStatus === 'uploaded' || kyc?.qualificationStatus === 'verified'),
  );
  const isKycVerified = Boolean(kyc?.status === 'verified' && hasUploadedDocs);

  return (
    <View style={styles.card}>
      <MiniMapBanner
        locality={locality || 'Patna'}
        initials={initials}
        avatarUrl={avatarUrl}
        gender={gender}
        latitude={lat}
        longitude={lng}
        radiusKm={rad}
        isLive
        isKycVerified={isKycVerified}
        parentPins={parentPins}
      />
      <View style={styles.cardBody}>
        <View style={styles.liveSummaryRow}>
          <View style={styles.infoCol}>
            <Text style={styles.title}>You Are Live on Parent Map</Text>
            <Text style={styles.subtitle}>
              {isKycVerified
                ? `Parents within ${rad} km of ${locality || 'Patna'} see your verified pin.`
                : `Parents within ${rad} km of ${locality || 'Patna'} see your live pin. Verify docs to earn the Verified tick.`}
            </Text>
          </View>
          <View style={styles.planTagPill}>
            <Text style={styles.planTagText}>
              {planType === '1_year' ? '6 Mo Plan' : '3 Mo Plan'}
            </Text>
          </View>
        </View>
        {!isKycVerified
          ? (
              <View style={styles.verifyAlertBox}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.verifyAlertTitle}>
                    {hasUploadedDocs ? 'Verification Pending Review' : 'Why Not Verified? Documents Missing'}
                  </Text>
                  <Text style={styles.verifyAlertSub}>
                    {hasUploadedDocs
                      ? 'Your Aadhaar & Degree are uploaded and awaiting admin approval.'
                      : 'Upload your Aadhaar & Qualification docs to earn the green Verified tick on parent maps.'}
                  </Text>
                </View>
                <Pressable
                  style={styles.verifyAlertBtn}
                  onPress={() => router.push({ pathname: '/(app)/profile', params: { tab: 'kyc' } } as any)}
                >
                  <Text style={styles.verifyAlertBtnText}>
                    {hasUploadedDocs ? 'View Status →' : 'Verify Now →'}
                  </Text>
                </Pressable>
              </View>
            )
          : null}
      </View>
    </View>
  );
}

export function GoLivePlanCard({
  locality,
  name,
  gender,
  phone,
  email,
  avatarUrl,
  latitude,
  longitude,
  radiusKm,
  kyc,
  onActivated,
}: {
  locality?: string;
  name?: string;
  gender?: string | null;
  phone?: string;
  email?: string;
  avatarUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number | null;
  kyc?: TeacherKycState;
  onActivated: () => void;
}) {
  const authUser = useAuthStore.use.user();
  const [planType, setPlanType] = React.useState<'6_months' | '1_year'>('1_year');
  const [paying, setPaying] = React.useState(false);
  const [rzOrder, setRzOrder] = React.useState<PlanOrderResponse | null>(null);

  const initials = computeInitials(name);

  const lat = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude : 25.5941;
  const lng = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude : 85.1376;
  const rad = typeof radiusKm === 'number' && radiusKm > 0 ? radiusKm : 1;

  const handlePay = async () => {
    setPaying(true);
    try {
      await activateTeacherPlan(planType, onActivated, setRzOrder);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setPaying(false);
    }
  };

  const handleRazorpaySuccess = async (res: { paymentId: string; orderId: string; signature: string }) => {
    const activePlan = rzOrder?.planType || planType;
    setRzOrder(null);
    setPaying(true);
    try {
      await verifyRazorpayOrder(activePlan, res, onActivated);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setPaying(false);
    }
  };

  const amountText = planType === '1_year' ? '₹499' : '₹299';

  return (
    <View style={styles.card}>
      <MiniMapBanner
        locality={locality || 'Patna'}
        initials={initials}
        avatarUrl={avatarUrl}
        gender={gender}
        latitude={lat}
        longitude={lng}
        radiusKm={rad}
      />

      <View style={styles.cardBody}>
        <PlanPricingSplit planType={planType} onSelect={setPlanType} />

        <KycUploadSection kyc={kyc} onUploaded={onActivated} />

        <PayNowButton paying={paying} amountText={amountText} onPress={() => void handlePay()} />
      </View>

      <RazorpayCheckoutModal
        order={rzOrder}
        prefillName={name}
        prefillContact={phone || authUser?.phone || undefined}
        prefillEmail={email || authUser?.email || undefined}
        onSuccess={res => void handleRazorpaySuccess(res)}
        onCancel={() => closeCheckoutWithToast(setRzOrder, 'Payment cancelled.', 'info')}
        onError={reason => closeCheckoutWithToast(setRzOrder, reason, 'danger')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  mapBanner: {
    height: 220,
    backgroundColor: '#F1F5F9',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  webviewWrap: { flex: 1 },
  webview: { flex: 1, backgroundColor: '#F1F5F9' },
  webMapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  webMapText: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  notVerifiedBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    elevation: 2,
  },
  notVerifiedText: { color: '#DC2626', fontSize: 11, fontWeight: '700' },
  mapLocalityPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    maxWidth: 165,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    elevation: 2,
  },
  mapLocalityDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: '#0D9488' },
  mapLocalityText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  cardBody: { padding: 14, gap: 12 },
  middleSplit: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  infoCol: { flex: 1, gap: 4 },
  title: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', lineHeight: 19 },
  subtitle: { fontSize: 11, color: '#64748B', lineHeight: 15.5 },
  priceCol: { flex: 1, gap: 7 },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  planRowActive: { borderColor: '#0D9488', borderWidth: 1.5, backgroundColor: '#F0FDFA' },
  radioOuter: {
    width: 15,
    height: 15,
    borderRadius: 999,
    borderWidth: 1.8,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: '#0D9488' },
  radioInner: { width: 7, height: 7, borderRadius: 999, backgroundColor: '#0D9488' },
  planTextCol: { flex: 1 },
  planPrice: { fontSize: 12.5, fontWeight: '800', color: '#0F172A', lineHeight: 15 },
  planLabel: { fontSize: 10, fontWeight: '500', color: '#64748B' },
  bestBadge: { backgroundColor: '#CCFBF1', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  bestBadgeText: { color: '#0F766E', fontSize: 9, fontWeight: '700' },
  payBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnDisabled: { opacity: 0.6 },
  payBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  payBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  kycBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  kycHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kycTitle: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  kycStatusPill: { fontSize: 10.5, fontWeight: '800', color: '#0F766E' },
  kycRow: { flexDirection: 'row', gap: 8 },
  kycBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#0D9488',
    backgroundColor: '#FFFFFF',
  },
  kycBtnDone: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  kycBtnDisabled: { opacity: 0.6 },
  kycBtnText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  kycBtnTextDone: { color: '#15803D' },
  kycProgressWrap: { gap: 5, paddingTop: 2 },
  kycProgressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  kycProgressName: { flex: 1, fontSize: 11, fontWeight: '600', color: '#475569' },
  kycProgressPct: { fontSize: 11, fontWeight: '800', color: '#0D9488' },
  kycProgressTrack: { height: 7, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  kycProgressFill: { height: '100%', borderRadius: 999, backgroundColor: '#0D9488' },
  kycErrorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  kycErrorText: { fontSize: 11.5, fontWeight: '600', color: '#B91C1C', lineHeight: 16 },
  verifiedLiveBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  verifiedLiveText: { color: '#059669', fontSize: 10.5, fontWeight: '800' },
  liveNotVerifiedBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  liveNotVerifiedText: { color: '#DC2626', fontSize: 10.5, fontWeight: '800' },
  notVerifiedRedText: { color: '#DC2626', fontSize: 10.5, fontWeight: '800' },
  liveGreenBlinkText: { color: '#059669', fontSize: 10.5, fontWeight: '900' },
  unverifyIconCircle: {
    width: 17,
    height: 17,
    borderRadius: 999,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDotWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveBlinkDot: { width: 6, height: 6, borderRadius: 999, backgroundColor: '#16A34A' },
  liveSummaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  planTagPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  planTagText: { color: '#15803D', fontSize: 11, fontWeight: '800' },
  verifyAlertBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  verifyAlertTitle: { color: '#B91C1C', fontSize: 12.5, fontWeight: '800' },
  verifyAlertSub: { color: '#7F1D1D', fontSize: 11.5, lineHeight: 16 },
  verifyAlertBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#DC2626',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  verifyAlertBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
});

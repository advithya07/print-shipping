import type { CartItem } from '../types';

/**
 * Optional 6-digit dispatch PIN for Print Shipping studio origin.
 * Leave null until the studio confirms its primary dispatch hub; when set,
 * same-city and same-zone PIN codes automatically tighten transit estimates.
 */
export const STUDIO_ORIGIN_PIN: string | null = null;

/** Daily print queue cutoff in IST (2:00 PM). Orders after this begin next working day. */
const CUTOFF_HOUR_IST = 14;

export type LocationTier = 'local' | 'metro' | 'regional' | 'extended' | 'default';

export interface DeliveryEstimate {
  prepMinDays: number;
  prepMaxDays: number;
  transitMinDays: number;
  transitMaxDays: number;
  minDays: number;
  maxDays: number;
  totalPrintHours: number;
  totalWeightGrams: number;
  totalUnits: number;
  orderReason: string;
  locationTier: LocationTier;
  locationLabel: string;
  locationSource: 'pincode' | 'city' | 'state' | 'default';
  codExtraDay: boolean;
  afterCutoff: boolean;
  dispatchMinDate: string;
  dispatchMaxDate: string;
  arrivalMinDate: string;
  arrivalMaxDate: string;
  dateRangeLabel: string;
  dayRangeLabel: string;
  dispatchWindowLabel: string;
  transitWindowLabel: string;
  cutoffNote: string | null;
  prepSharePct: number;
  transitSharePct: number;
}

const METRO_PIN_PREFIX_3: Record<string, string> = {
  '110': 'Delhi NCR',
  '121': 'Delhi NCR',
  '122': 'Delhi NCR',
  '201': 'Delhi NCR',
  '140': 'Chandigarh Tricity',
  '160': 'Chandigarh',
  '208': 'Kanpur',
  '226': 'Lucknow',
  '302': 'Jaipur',
  '380': 'Ahmedabad',
  '382': 'Gandhinagar',
  '390': 'Vadodara',
  '395': 'Surat',
  '400': 'Mumbai',
  '401': 'Mumbai MMR',
  '410': 'Navi Mumbai',
  '411': 'Pune',
  '440': 'Nagpur',
  '452': 'Indore',
  '462': 'Bhopal',
  '500': 'Hyderabad',
  '530': 'Visakhapatnam',
  '560': 'Bengaluru',
  '600': 'Chennai',
  '641': 'Coimbatore',
  '682': 'Kochi',
  '695': 'Thiruvananthapuram',
  '700': 'Kolkata',
  '711': 'Howrah',
  '751': 'Bhubaneswar',
  '800': 'Patna',
};

const EXTENDED_PIN_PREFIX_5: Record<string, string> = {
  '68255': 'Lakshadweep',
};

const EXTENDED_PIN_PREFIX_3: Record<string, string> = {
  '171': 'Himachal Pradesh',
  '172': 'Himachal Pradesh',
  '173': 'Himachal Pradesh',
  '174': 'Himachal Pradesh',
  '175': 'Himachal Pradesh',
  '176': 'Himachal Pradesh',
  '177': 'Himachal Pradesh',
  '180': 'Jammu & Kashmir',
  '181': 'Jammu & Kashmir',
  '182': 'Jammu & Kashmir',
  '183': 'Jammu & Kashmir',
  '184': 'Jammu & Kashmir',
  '185': 'Jammu & Kashmir',
  '190': 'Jammu & Kashmir',
  '191': 'Jammu & Kashmir',
  '192': 'Jammu & Kashmir',
  '193': 'Jammu & Kashmir',
  '194': 'Ladakh',
  '246': 'Uttarakhand Hills',
  '249': 'Uttarakhand Hills',
  '262': 'Uttarakhand Hills',
  '263': 'Uttarakhand Hills',
  '370': 'Kutch region',
  '737': 'Sikkim',
  '744': 'Andaman & Nicobar',
};

const PIN_ZONE_NAMES: Record<string, string> = {
  '1': 'North India',
  '2': 'North India',
  '3': 'West India',
  '4': 'West & Central India',
  '5': 'South India',
  '6': 'South India',
  '7': 'East India',
  '8': 'East India',
  '9': 'Army Postal Service',
};

const METRO_CITY_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(new delhi|delhi|gurugram|gurgaon|noida|greater noida|ghaziabad|faridabad)\b/i, label: 'Delhi NCR' },
  { pattern: /\b(mumbai|navi mumbai|thane|kalyan|mira bhayandar)\b/i, label: 'Mumbai' },
  { pattern: /\b(bengaluru|bangalore)\b/i, label: 'Bengaluru' },
  { pattern: /\b(hyderabad|secunderabad)\b/i, label: 'Hyderabad' },
  { pattern: /\b(chennai|madras)\b/i, label: 'Chennai' },
  { pattern: /\b(kolkata|calcutta|howrah)\b/i, label: 'Kolkata' },
  { pattern: /\b(pune|pimpri|chinchwad)\b/i, label: 'Pune' },
  { pattern: /\b(ahmedabad|gandhinagar)\b/i, label: 'Ahmedabad' },
  { pattern: /\b(jaipur)\b/i, label: 'Jaipur' },
  { pattern: /\b(surat)\b/i, label: 'Surat' },
  { pattern: /\b(vadodara|baroda)\b/i, label: 'Vadodara' },
  { pattern: /\b(chandigarh|mohali|panchkula)\b/i, label: 'Chandigarh' },
  { pattern: /\b(lucknow)\b/i, label: 'Lucknow' },
  { pattern: /\b(kanpur)\b/i, label: 'Kanpur' },
  { pattern: /\b(indore)\b/i, label: 'Indore' },
  { pattern: /\b(bhopal)\b/i, label: 'Bhopal' },
  { pattern: /\b(nagpur)\b/i, label: 'Nagpur' },
  { pattern: /\b(kochi|cochin|ernakulam)\b/i, label: 'Kochi' },
  { pattern: /\b(coimbatore)\b/i, label: 'Coimbatore' },
  { pattern: /\b(thiruvananthapuram|trivandrum)\b/i, label: 'Thiruvananthapuram' },
  { pattern: /\b(visakhapatnam|vizag)\b/i, label: 'Visakhapatnam' },
  { pattern: /\b(bhubaneswar)\b/i, label: 'Bhubaneswar' },
  { pattern: /\b(patna)\b/i, label: 'Patna' },
];

const EXTENDED_REGION_PATTERN =
  /\b(assam|arunachal|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|ladakh|leh|kargil|jammu|kashmir|srinagar|himachal|shimla|manali|dharamshala|andaman|nicobar|port blair|lakshadweep|kavaratti|aizawl|imphal|kohima|shillong|agartala|itanagar|gangtok)\b/i;

const SHORT_DATE_FMT = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

function getIstAnchor(now: Date): { date: Date; afterCutoff: boolean; isSunday: boolean } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hourRaw = get('hour');
  const hour = hourRaw === 24 ? 0 : hourRaw;

  const anchor = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const isSunday = anchor.getUTCDay() === 0;
  const afterCutoff = hour >= CUTOFF_HOUR_IST;

  // Move start anchor to the next working day (Mon-Sat) if placed on Sunday or after cutoff
  if (isSunday || afterCutoff) {
    anchor.setUTCDate(anchor.getUTCDate() + 1);
    while (anchor.getUTCDay() === 0) {
      anchor.setUTCDate(anchor.getUTCDate() + 1);
    }
  }

  return { date: anchor, afterCutoff, isSunday };
}

/** Advances by Mon-Sat working days (matching Indian studio print & courier schedules). */
function addWorkingDays(start: Date, days: number): Date {
  const d = new Date(start.getTime());
  let remaining = Math.max(0, Math.round(days));
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) {
      remaining -= 1;
    }
  }
  return d;
}

function classifyLocation(location: {
  pincode?: string;
  city?: string;
  state?: string;
}): {
  tier: LocationTier;
  label: string;
  source: 'pincode' | 'city' | 'state' | 'default';
  minDays: number;
  maxDays: number;
} {
  const pin = (location.pincode || '').replace(/\D/g, '');
  const city = (location.city || '').trim();
  const state = (location.state || '').trim();

  if (/^[1-9]\d{5}$/.test(pin)) {
    const p1 = pin.slice(0, 1);
    const p2 = pin.slice(0, 2);
    const p3 = pin.slice(0, 3);
    const p5 = pin.slice(0, 5);

    // Same-city / same-zone refinement when studio origin PIN is configured
    if (STUDIO_ORIGIN_PIN && /^[1-9]\d{5}$/.test(STUDIO_ORIGIN_PIN)) {
      if (p3 === STUDIO_ORIGIN_PIN.slice(0, 3)) {
        return {
          tier: 'local',
          label: METRO_PIN_PREFIX_3[p3] ? `${METRO_PIN_PREFIX_3[p3]} local` : 'Local city lane',
          source: 'pincode',
          minDays: 1,
          maxDays: 2,
        };
      }
      if (p2 === STUDIO_ORIGIN_PIN.slice(0, 2)) {
        return {
          tier: 'metro',
          label: 'Same-region lane',
          source: 'pincode',
          minDays: 2,
          maxDays: 3,
        };
      }
    }

    if (p1 === '9') {
      return {
        tier: 'extended',
        label: 'Army Postal Service',
        source: 'pincode',
        minDays: 4,
        maxDays: 6,
      };
    }

    if (EXTENDED_PIN_PREFIX_5[p5]) {
      return {
        tier: 'extended',
        label: EXTENDED_PIN_PREFIX_5[p5],
        source: 'pincode',
        minDays: 4,
        maxDays: 6,
      };
    }

    if (EXTENDED_PIN_PREFIX_3[p3]) {
      return {
        tier: 'extended',
        label: EXTENDED_PIN_PREFIX_3[p3],
        source: 'pincode',
        minDays: 4,
        maxDays: 6,
      };
    }

    // Guwahati (781) is the main Northeast hub: slightly quicker than outer NE
    if (p3 === '781') {
      return {
        tier: 'regional',
        label: 'Guwahati hub',
        source: 'pincode',
        minDays: 3,
        maxDays: 5,
      };
    }

    if (p2 === '78' || p2 === '79') {
      return {
        tier: 'extended',
        label: 'Northeast India',
        source: 'pincode',
        minDays: 4,
        maxDays: 6,
      };
    }

    if (METRO_PIN_PREFIX_3[p3]) {
      return {
        tier: 'metro',
        label: `${METRO_PIN_PREFIX_3[p3]} metro`,
        source: 'pincode',
        minDays: 2,
        maxDays: 3,
      };
    }

    const zoneName = PIN_ZONE_NAMES[p1] || 'India';
    return {
      tier: 'regional',
      label: city ? `${city} (${zoneName})` : `${zoneName} (regional)`,
      source: 'pincode',
      minDays: 3,
      maxDays: 4,
    };
  }

  if (city.length >= 2) {
    if (EXTENDED_REGION_PATTERN.test(city)) {
      return {
        tier: 'extended',
        label: city,
        source: 'city',
        minDays: 4,
        maxDays: 6,
      };
    }
    const metro = METRO_CITY_PATTERNS.find((m) => m.pattern.test(city));
    if (metro) {
      return {
        tier: 'metro',
        label: `${metro.label} metro`,
        source: 'city',
        minDays: 2,
        maxDays: 3,
      };
    }
    return {
      tier: 'regional',
      label: state ? `${city}, ${state}` : city,
      source: 'city',
      minDays: 3,
      maxDays: 4,
    };
  }

  if (state.length >= 2) {
    if (EXTENDED_REGION_PATTERN.test(state)) {
      return {
        tier: 'extended',
        label: state,
        source: 'state',
        minDays: 4,
        maxDays: 6,
      };
    }
    if (/^(delhi|chandigarh|goa)$/i.test(state)) {
      return {
        tier: 'metro',
        label: `${state} hub`,
        source: 'state',
        minDays: 2,
        maxDays: 3,
      };
    }
    return {
      tier: 'regional',
      label: state,
      source: 'state',
      minDays: 3,
      maxDays: 4,
    };
  }

  return {
    tier: 'default',
    label: 'Pan-India standard',
    source: 'default',
    minDays: 2,
    maxDays: 4,
  };
}

export function estimateDelivery(
  items: CartItem[],
  location: { pincode?: string; city?: string; state?: string },
  paymentMethod: 'upi' | 'card' | 'cod',
  now: Date = new Date()
): DeliveryEstimate {
  const totalPrintHours = Number(
    items.reduce((sum, i) => sum + (Number(i.product.printHours) || 2) * i.quantity, 0).toFixed(1)
  );
  const totalWeightGrams = Math.round(
    items.reduce((sum, i) => sum + (Number(i.product.weightGrams) || 100) * i.quantity, 0)
  );
  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0);
  const hasSet = items.some((i) => i.product.category === 'Sets');
  const hasLighting = items.some((i) => i.product.category === 'Lighting');

  // Realistic made-to-order print + QC + packing window based on actual catalog printHours
  let prepMinDays = 1;
  let prepMaxDays = 1;
  let orderReason = 'quick solo print';

  if (totalPrintHours <= 2.5 && totalUnits <= 2 && !hasSet && !hasLighting) {
    prepMinDays = 1;
    prepMaxDays = 1;
    orderReason = totalUnits > 1 ? 'fast multi-item batch' : 'fast single print';
  } else if (totalPrintHours <= 8 && totalUnits <= 3) {
    prepMinDays = 1;
    prepMaxDays = 2;
    orderReason = hasLighting
      ? 'print, LED check, and boxing'
      : hasSet
        ? 'matched batch print'
        : 'standard made-to-order';
  } else if (totalPrintHours <= 14) {
    prepMinDays = 2;
    prepMaxDays = 3;
    orderReason = 'multi-hour print queue';
  } else if (totalPrintHours <= 22) {
    prepMinDays = 3;
    prepMaxDays = 4;
    orderReason = 'large multi-piece batch';
  } else {
    prepMinDays = 4;
    prepMaxDays = Math.min(7, Math.ceil(totalPrintHours / 11) + 2);
    orderReason = 'extended studio print run';
  }

  const loc = classifyLocation(location);
  const codExtraDay = paymentMethod === 'cod';
  const transitMinDays = loc.minDays;
  const transitMaxDays = loc.maxDays + (codExtraDay ? 1 : 0);

  const minDays = prepMinDays + transitMinDays;
  const maxDays = prepMaxDays + transitMaxDays;

  const { date: anchor, afterCutoff, isSunday } = getIstAnchor(now);
  const dispatchMin = addWorkingDays(anchor, prepMinDays);
  const dispatchMax = addWorkingDays(anchor, prepMaxDays);
  const arrivalMin = addWorkingDays(anchor, minDays);
  const arrivalMax = addWorkingDays(anchor, maxDays);

  const dispatchMinDate = SHORT_DATE_FMT.format(dispatchMin);
  const dispatchMaxDate = SHORT_DATE_FMT.format(dispatchMax);
  const arrivalMinDate = SHORT_DATE_FMT.format(arrivalMin);
  const arrivalMaxDate = SHORT_DATE_FMT.format(arrivalMax);

  const dateRangeLabel =
    arrivalMinDate === arrivalMaxDate ? arrivalMinDate : `${arrivalMinDate} – ${arrivalMaxDate}`;
  const dayRangeLabel =
    minDays === maxDays ? `${minDays} working days` : `${minDays}–${maxDays} working days`;
  const dispatchWindowLabel =
    prepMinDays === prepMaxDays
      ? `${prepMinDays} ${prepMinDays === 1 ? 'day' : 'days'}`
      : `${prepMinDays}–${prepMaxDays} days`;
  const transitWindowLabel =
    transitMinDays === transitMaxDays
      ? `${transitMinDays} ${transitMinDays === 1 ? 'day' : 'days'}`
      : `${transitMinDays}–${transitMaxDays} days`;
  const cutoffNote = isSunday
    ? 'Sunday order: printing begins Monday.'
    : afterCutoff
      ? 'Placed after 2 PM IST: printing begins next working day.'
      : null;

  const prepMid = (prepMinDays + prepMaxDays) / 2;
  const transitMid = (transitMinDays + transitMaxDays) / 2;
  const totalMid = Math.max(1, prepMid + transitMid);
  const prepSharePct = Math.round((prepMid / totalMid) * 100);
  const transitSharePct = Math.max(0, 100 - prepSharePct);

  return {
    prepMinDays,
    prepMaxDays,
    transitMinDays,
    transitMaxDays,
    minDays,
    maxDays,
    totalPrintHours,
    totalWeightGrams,
    totalUnits,
    orderReason,
    locationTier: loc.tier,
    locationLabel: loc.label,
    locationSource: loc.source,
    codExtraDay,
    afterCutoff: afterCutoff || isSunday,
    dispatchMinDate,
    dispatchMaxDate,
    arrivalMinDate,
    arrivalMaxDate,
    dateRangeLabel,
    dayRangeLabel,
    dispatchWindowLabel,
    transitWindowLabel,
    cutoffNote,
    prepSharePct,
    transitSharePct,
  };
}

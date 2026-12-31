import type { DeliveryMethod } from '../../types/index.ts';

export type CheckoutStepNumber = 1 | 2 | 3;
export type AddressTabMode = 'manual' | 'map' | 'skip';
export type CheckoutPaymentChoice = 'momo' | 'airtel' | 'cod';
export type MobileMoneyPayMode = 'gateway' | 'manual';

export interface CheckoutFormState {
  deliveryMethod: DeliveryMethod;
  addressTab: AddressTabMode;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  sector: string;
  customLocation: string;
  street: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  mapsLink: string | null;
  hasMapInteraction: boolean;
  isMapInKigali: boolean;
  mapOutsideReason?: string;
  geocodeMetadata?: {
    district?: string;
    province?: string;
    city?: string;
    formattedAddress?: string;
  };
  geocodeFallbackToManual: boolean;

  // Step 2: Payment Method
  paymentChoice: CheckoutPaymentChoice;
  mobilePayMode: MobileMoneyPayMode;
  useSamePhoneForMomo: boolean;
  momoPhone: string;
  transactionId: string;
  paymentMessage: string;
  paymentScreenshotDataUrl: string;
  paymentScreenshotName: string;
  gatewayReference: string | null;
  gatewayStatus: 'IDLE' | 'PENDING' | 'SUCCESSFUL' | 'FAILED';

  // Step 3: Delivery Date
  deliveryDate: string;
  notes: string;
}

export function createInitialCheckoutState(defaults?: {
  fullName?: string;
  phone?: string;
  email?: string;
  defaultSectorNyarugenge?: string;
}): CheckoutFormState {
  const defaultPhone = defaults?.phone || '';
  return {
    deliveryMethod: 'delivery',
    addressTab: 'manual',
    fullName: defaults?.fullName || '',
    phone: defaultPhone,
    email: defaults?.email || '',
    city: 'Kigali',
    district: 'Nyarugenge',
    sector: defaults?.defaultSectorNyarugenge || 'Nyarugenge',
    customLocation: '',
    street: '',
    landmark: '',
    latitude: null,
    longitude: null,
    mapsLink: null,
    hasMapInteraction: false,
    isMapInKigali: true,
    geocodeFallbackToManual: false,

    paymentChoice: 'momo',
    mobilePayMode: 'manual',
    useSamePhoneForMomo: true,
    momoPhone: defaultPhone,
    transactionId: '',
    paymentMessage: '',
    paymentScreenshotDataUrl: '',
    paymentScreenshotName: '',
    gatewayReference: null,
    gatewayStatus: 'IDLE',

    deliveryDate: '',
    notes: ''
  };
}

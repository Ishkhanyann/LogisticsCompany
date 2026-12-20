export const roleLabels = {
  customer: 'Հաճախորդ',
  manufacturer: 'Արտադրող',
  operator: 'Լոգիստիկ օպերատոր',
  supervisor: 'Վերահսկող',
  warehouse: 'Պահեստի աշխատակից',
  customs: 'Մաքսային մասնագետ',
  courier: 'Սուրհանդակ',
  admin: 'Ադմինիստրատոր',
};

export const demoEmail = (role) => role + '@trace.am';

export const sampleTracking = 'TRC-AM-10482';
export const custodyTracking = 'TRC-AM-10483';

export const places = {
  hamburg: { name: 'Համբուրգ', country: 'Գերմանիա', coords: [9.994, 53.551] },
  paris: { name: 'Փարիզ', country: 'Ֆրանսիա', coords: [2.352, 48.857] },
  amsterdam: { name: 'Ամստերդամ', country: 'Նիդերլանդներ', coords: [4.904, 52.368] },
  milan: { name: 'Միլան', country: 'Իտալիա', coords: [9.190, 45.464] },
  brussels: { name: 'Բրյուսել', country: 'Բելգիա', coords: [4.352, 50.850] },
  prague: { name: 'Պրահա', country: 'Չեխիա', coords: [14.438, 50.075] },
  vienna: { name: 'Վիեննա', country: 'Ավստրիա', coords: [16.374, 48.208] },
  frankfurt: { name: 'Ֆրանկֆուրտ', country: 'Գերմանիա', coords: [8.683, 50.110] },
  istanbul: { name: 'Ստամբուլ', country: 'Թուրքիա', coords: [28.978, 41.008] },
  yerevan: { name: 'Երևան', country: 'Հայաստան', coords: [44.515, 40.187] },
};

export const origins = [
  { code: 'DE', label: 'Գերմանիա', place: 'hamburg', base: 3800, perKg: 2100 },
  { code: 'FR', label: 'Ֆրանսիա', place: 'paris', base: 4600, perKg: 2300 },
  { code: 'NL', label: 'Նիդերլանդներ', place: 'amsterdam', base: 4200, perKg: 2200 },
  { code: 'IT', label: 'Իտալիա', place: 'milan', base: 4400, perKg: 2250 },
];

export const supportedOrigins = [
  ...origins,
  { code: 'BE', label: 'Բելգիա', place: 'brussels' },
  { code: 'CZ', label: 'Չեխիա', place: 'prague' },
  { code: 'AT', label: 'Ավստրիա', place: 'vienna' },
];

export const stages = [
  { status: 'Գրանցված է', label: 'Առաքման տվյալները գրանցվել են', place: 'origin', description: 'Առաքումը սպասում է փոխադրողին։' },
  { status: 'Ճանապարհին է', label: 'Փաթեթն ընդունվել է', place: 'origin', role: 'operator', description: 'Փոխադրողն ընդունել է փաթեթը։' },
  { status: 'Տեսակավորման փուլում է', label: 'Մշակվել է տեսակավորման կենտրոնում', place: 'frankfurt', role: 'warehouse', description: 'Փաթեթը սկանավորվել և կշռվել է։' },
  { status: 'Ճանապարհին է', label: 'Մեկնել է եվրոպական հանգույցից', place: 'frankfurt', role: 'operator', description: 'Փաթեթն ուղարկվել է տարածաշրջանային կենտրոն։' },
  { status: 'Տարածաշրջանային կենտրոնում է', label: 'Հասել է տարածաշրջանային կենտրոն', place: 'istanbul', role: 'warehouse', description: 'Փաթեթը գրանցվել է տարածաշրջանային կենտրոնում։' },
  { status: 'Ճանապարհին է', label: 'Ուղարկվել է Հայաստան', place: 'istanbul', role: 'operator', description: 'Փաթեթն ուղարկվել է դեպի Երևան։' },
  { status: 'Մաքսազերծման փուլում է', label: 'Ստացվել է մաքսային կետում', place: 'yerevan', role: 'customs', description: 'Ստուգվում են մաքսային փաստաթղթերը։' },
  { status: 'Առաքման կենտրոնում է', label: 'Հասել է տեղական առաքման կենտրոն', place: 'yerevan', role: 'warehouse', description: 'Մաքսազերծված փաթեթը գտնվում է տեղական պահեստում։' },
  { status: 'Սուրհանդակի մոտ է', label: 'Փոխանցվել է սուրհանդակին', place: 'yerevan', role: 'courier', description: 'Փաթեթն ընդունել է տեղական սուրհանդակը։' },
  { status: 'Դուրս է եկել առաքման', label: 'Դուրս է եկել առաքման', place: 'yerevan', role: 'courier', description: 'Սուրհանդակը ճանապարհին է դեպի ստացողը։' },
  { status: 'Առաքված է', label: 'Հանձնվել է ստացողին', place: 'yerevan', role: 'courier', description: 'Ստացողին հանձնումը հաստատվել է։' },
];

export const itinerary = [
  { place: 'origin', stage: 1, label: 'Փաթեթի ընդունում' },
  { place: 'frankfurt', stage: 2, label: 'Եվրոպական հանգույց' },
  { place: 'istanbul', stage: 4, label: 'Տարածաշրջանային կենտրոն' },
  { place: 'yerevan', stage: 6, label: 'Մաքսազերծում և առաքում' },
];

export const documentLabels = {
  invoice: 'Առևտրային հաշիվ-ապրանքագիր',
  waybill: 'Բեռնագիր',
  originProof: 'Ծագման հավաստագիր',
  permit: 'Թույլտվություն',
  paymentProof: 'Վճարման փաստաթուղթ',
};

export const shipmentFields = [
  { label: 'Ուղարկող', fields: [
    ['senderName', 'Անուն / ընկերություն'], ['senderEmail', 'Էլ․ հասցե', 'email'],
    ['senderAddress', 'Հասցե'], ['senderPhone', 'Հեռախոս', 'tel'],
  ] },
  { label: 'Ստացող', fields: [
    ['recipientName', 'Անուն / ընկերություն'], ['recipientEmail', 'Էլ․ հասցե', 'email'],
    ['recipientAddress', 'Առաքման հասցե'], ['recipientPhone', 'Հեռախոս', 'tel'],
  ] },
  { label: 'Ապրանք և փաթեթ', fields: [
    ['product', 'Ապրանքի անվանում'], ['description', 'Ապրանքի նկարագրություն'],
    ['quantity', 'Քանակ (հատ)', 'number'], ['value', 'Հայտարարված արժեք (֏)', 'number'],
    ['origin', 'Ծագման երկիր', 'origin'], ['weight', 'Քաշ (կգ)', 'number'],
    ['length', 'Երկարություն (սմ)', 'number'], ['width', 'Լայնություն (սմ)', 'number'],
    ['height', 'Բարձրություն (սմ)', 'number'], ['terms', 'Վճարման պայմաններ', 'terms'],
  ] },
];

export const paymentTerms = {
  prepaid: 'Կանխավճար',
  collect: 'Վճարում ստացման պահին',
};

export function stagePlace(stage, origin) {
  const key = stages[stage]?.place;
  return places[key === 'origin' ? origin : key] ?? places.hamburg;
}

export function calculateRates(tariff, parcel) {
  if (!tariff) return [];
  const billable = Math.ceil(Math.max(Number(parcel.weight), parcel.length * parcel.width * parcel.height / 5000) * 2) / 2;
  const price = Math.round(tariff.base + tariff.perKg * billable);
  return [
    { name: 'Ստանդարտ', price, time: '5–7 աշխատանքային օր', billable },
    { name: 'Արագ', price: Math.round(price * 1.48), time: '2–4 աշխատանքային օր', billable },
  ];
}

export interface DefaultServiceSeed {
  code: string;
  name: string;
  nameMr: string;
  category: string;
  defaultPrice: number;
  description: string;
  sortOrder: number;
}

export const DEFAULT_SERVICES: DefaultServiceSeed[] = [
  {
    code: 'BLOUSE_STITCHING',
    name: 'Blouse Stitching',
    nameMr: 'ब्लाऊज शिलाई',
    category: 'BLOUSE',
    defaultPrice: 400,
    description: 'Standard fitted blouse stitching',
    sortOrder: 1,
  },
  {
    code: 'SAREE_PICO',
    name: 'Saree Pico',
    nameMr: 'साडी पिको',
    category: 'SAREE',
    defaultPrice: 60,
    description: 'Saree edge pico finishing',
    sortOrder: 2,
  },
  {
    code: 'SAREE_FALL',
    name: 'Saree Fall',
    nameMr: 'साडी फॉल',
    category: 'SAREE',
    defaultPrice: 120,
    description: 'Saree fall stitching (hand or machine)',
    sortOrder: 3,
  },
  {
    code: 'PICO_FALL',
    name: 'Pico + Fall',
    nameMr: 'पिको + फॉल',
    category: 'SAREE',
    defaultPrice: 160,
    description: 'Combined saree pico and fall finishing',
    sortOrder: 4,
  },
  {
    code: 'KURTI_STITCHING',
    name: 'Kurti Stitching',
    nameMr: 'कुर्ती शिलाई',
    category: 'KURTI',
    defaultPrice: 500,
    description: 'Standard kurti / top stitching',
    sortOrder: 5,
  },
  {
    code: 'SUIT_STITCHING',
    name: 'Suit Stitching',
    nameMr: 'सूट / ड्रेस शिलाई',
    category: 'SUIT',
    defaultPrice: 850,
    description: 'Salwar kameez / Punjabi suit stitching',
    sortOrder: 6,
  },
  {
    code: 'ALTERATIONS',
    name: 'Alterations',
    nameMr: 'अल्टरेशन / दुरुस्ती',
    category: 'ALTERATION',
    defaultPrice: 150,
    description: 'Fitting, length, or repair alterations',
    sortOrder: 7,
  },
  {
    code: 'CUSTOM_SERVICE',
    name: 'Custom Service',
    nameMr: 'इतर / कस्टम काम',
    category: 'CUSTOM',
    defaultPrice: 300,
    description: 'Custom tailoring work priced per order',
    sortOrder: 8,
  },
];

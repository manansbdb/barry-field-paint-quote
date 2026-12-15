import type { BodyStyle } from '../scene/types';

export interface ModelOption {
  name: string;
  body: BodyStyle;
}

export interface MakeOption {
  name: string;
  models: ModelOption[];
}

/** Names only. Body style is a generic class, not a brand-shaped model. */
export const MAKES: MakeOption[] = [
  { name: 'Volkswagen', models: [
    { name: 'Golf', body: 'hatchback' }, { name: 'Polo', body: 'hatchback' }, { name: 'Passat', body: 'saloon' },
    { name: 'Passat Estate', body: 'estate' }, { name: 'Tiguan', body: 'suv' }, { name: 'ID.4', body: 'suv' },
    { name: 'T-Roc', body: 'suv' }, { name: 'Transporter', body: 'van' },
  ]},
  { name: 'Toyota', models: [
    { name: 'Corolla', body: 'hatchback' }, { name: 'Yaris', body: 'hatchback' }, { name: 'Camry', body: 'saloon' },
    { name: 'RAV4', body: 'suv' }, { name: 'C-HR', body: 'suv' }, { name: 'Proace', body: 'van' },
  ]},
  { name: 'Ford', models: [
    { name: 'Fiesta', body: 'hatchback' }, { name: 'Focus', body: 'hatchback' }, { name: 'Mondeo', body: 'saloon' },
    { name: 'Kuga', body: 'suv' }, { name: 'Puma', body: 'suv' }, { name: 'Transit', body: 'van' },
  ]},
  { name: 'Hyundai', models: [
    { name: 'i20', body: 'hatchback' }, { name: 'i30', body: 'hatchback' }, { name: 'Tucson', body: 'suv' }, { name: 'Santa Fe', body: 'suv' },
  ]},
  { name: 'Kia', models: [
    { name: 'Ceed', body: 'hatchback' }, { name: 'Sportage', body: 'suv' }, { name: 'Sorento', body: 'suv' }, { name: 'Niro', body: 'suv' },
  ]},
  { name: 'Nissan', models: [
    { name: 'Micra', body: 'hatchback' }, { name: 'Qashqai', body: 'suv' }, { name: 'Juke', body: 'suv' }, { name: 'X-Trail', body: 'suv' },
  ]},
  { name: 'Skoda', models: [
    { name: 'Fabia', body: 'hatchback' }, { name: 'Octavia', body: 'hatchback' }, { name: 'Octavia Estate', body: 'estate' },
    { name: 'Superb', body: 'saloon' }, { name: 'Kodiaq', body: 'suv' }, { name: 'Karoq', body: 'suv' },
  ]},
  { name: 'Audi', models: [
    { name: 'A1', body: 'hatchback' }, { name: 'A3', body: 'hatchback' }, { name: 'A4', body: 'saloon' },
    { name: 'A4 Avant', body: 'estate' }, { name: 'Q3', body: 'suv' }, { name: 'Q5', body: 'suv' },
  ]},
  { name: 'BMW', models: [
    { name: '1 Series', body: 'hatchback' }, { name: '3 Series', body: 'saloon' }, { name: '3 Series Touring', body: 'estate' },
    { name: 'X1', body: 'suv' }, { name: 'X3', body: 'suv' }, { name: 'X5', body: 'suv' },
  ]},
  { name: 'Mercedes-Benz', models: [
    { name: 'A-Class', body: 'hatchback' }, { name: 'C-Class', body: 'saloon' }, { name: 'E-Class', body: 'saloon' },
    { name: 'GLA', body: 'suv' }, { name: 'GLC', body: 'suv' }, { name: 'Vito', body: 'van' },
  ]},
  { name: 'Opel', models: [
    { name: 'Corsa', body: 'hatchback' }, { name: 'Astra', body: 'hatchback' }, { name: 'Insignia', body: 'saloon' },
    { name: 'Mokka', body: 'suv' }, { name: 'Grandland', body: 'suv' }, { name: 'Vivaro', body: 'van' },
  ]},
  { name: 'Peugeot', models: [
    { name: '208', body: 'hatchback' }, { name: '308', body: 'hatchback' }, { name: '3008', body: 'suv' },
    { name: '5008', body: 'suv' }, { name: 'Partner', body: 'van' },
  ]},
  { name: 'Renault', models: [
    { name: 'Clio', body: 'hatchback' }, { name: 'Megane', body: 'hatchback' }, { name: 'Captur', body: 'suv' },
    { name: 'Kadjar', body: 'suv' }, { name: 'Trafic', body: 'van' },
  ]},
  { name: 'SEAT', models: [
    { name: 'Ibiza', body: 'hatchback' }, { name: 'Leon', body: 'hatchback' }, { name: 'Ateca', body: 'suv' }, { name: 'Tarraco', body: 'suv' },
  ]},
  { name: 'Cupra', models: [
    { name: 'Leon', body: 'hatchback' }, { name: 'Formentor', body: 'suv' }, { name: 'Ateca', body: 'suv' },
  ]},
  { name: 'Dacia', models: [
    { name: 'Sandero', body: 'hatchback' }, { name: 'Duster', body: 'suv' }, { name: 'Jogger', body: 'estate' },
  ]},
  { name: 'Volvo', models: [
    { name: 'V40', body: 'hatchback' }, { name: 'S60', body: 'saloon' }, { name: 'V60', body: 'estate' },
    { name: 'XC40', body: 'suv' }, { name: 'XC60', body: 'suv' },
  ]},
  { name: 'Mazda', models: [
    { name: '2', body: 'hatchback' }, { name: '3', body: 'hatchback' }, { name: '6', body: 'saloon' }, { name: 'CX-5', body: 'suv' },
  ]},
  { name: 'Honda', models: [
    { name: 'Civic', body: 'hatchback' }, { name: 'Jazz', body: 'hatchback' }, { name: 'CR-V', body: 'suv' }, { name: 'HR-V', body: 'suv' },
  ]},
  { name: 'Citroën', models: [
    { name: 'C3', body: 'hatchback' }, { name: 'C4', body: 'hatchback' }, { name: 'C5 Aircross', body: 'suv' }, { name: 'Berlingo', body: 'van' },
  ]},
  { name: 'Fiat', models: [
    { name: '500', body: 'hatchback' }, { name: 'Tipo', body: 'hatchback' }, { name: 'Panda', body: 'hatchback' }, { name: 'Ducato', body: 'van' },
  ]},
  { name: 'Suzuki', models: [
    { name: 'Swift', body: 'hatchback' }, { name: 'Vitara', body: 'suv' }, { name: 'S-Cross', body: 'suv' },
  ]},
  { name: 'Tesla', models: [
    { name: 'Model 3', body: 'saloon' }, { name: 'Model Y', body: 'suv' },
  ]},
];

export function modelsFor(make: string): ModelOption[] {
  const found = MAKES.find((item) => item.name.toLowerCase() === make.trim().toLowerCase());
  return found?.models ?? [];
}

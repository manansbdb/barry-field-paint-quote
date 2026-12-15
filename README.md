![Barry Field Crash Repairs paint quote](docs/banner.svg)

[![MIT licence](https://img.shields.io/badge/licence-MIT-FFC400?style=flat-square)](LICENSE)
[![Language](https://img.shields.io/badge/site-en--IE-E31B23?style=flat-square)](#what-it-does)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-25D366?style=flat-square)](https://manansbdb.github.io/barry-field-paint-quote/)
[![Vite](https://img.shields.io/badge/stack-Vite%20%2B%20three.js-1A1F27?style=flat-square)](https://threejs.org)

# Barry Field Crash Repairs · Paint quote

A free static site for **Barry Field Crash Repairs**, Corban's Square, Cork (Eircode **T23 NV22**). Customers pick a car, mark small paint damage on a realistic 3D model, and get an itemised example quote in euro. Large damage, cracked panels and insurance claims skip the price and ask the shop to look at the car.

**Live site (after this is merged to `main`):** [https://manansbdb.github.io/barry-field-paint-quote/](https://manansbdb.github.io/barry-field-paint-quote/)

The customer site is **Irish English (`en-IE`) only**. This README is bilingual.

![Landing](docs/screenshots/01-landing-en.png)

## What it does

- Shows a clean CC0 car for each body (hatchback, saloon, estate, SUV, van) in the customer's colour and finish, with clearcoat, flake or pearl, and a studio environment map. Panels are separate meshes, so a mark still blends only the neighbour across a seam. No real-brand models.
- Lets the customer draw or pin the defect on a panel. A mark in the middle of a panel is priced on its own. A mark near a seam blends only the panel across that seam.
- Builds a live total: labour, paint and materials, alloy wheels, Aqua Blast, subtotal, Irish VAT from `src/config.json`, and a total such as **€1,809.33**.
- Sends the quote on WhatsApp (`wa.me`), downloads a PDF, or opens an email. Photos stay on the device.
- Every price is an **example** until the shop edits `public/pricing.json` and sets `"examplePrices": false`.

## O que faz

O site público é só em inglês irlandês. O cliente escolhe o carro, marca o dano num modelo 3D realista (CC0) e vê um orçamento de exemplo em euro. Dano grande, peça trincada ou sinistro não mostram preço: a oficina avalia pessoalmente. Os preços são exemplos até a oficina editar `public/pricing.json`.

## Flow

```mermaid
flowchart LR
  A[Car and reg plate] --> B[Mark the panel]
  B --> C{Near a seam?}
  C -->|Yes| D[Blend the next panel]
  C -->|No| E[Panel price only]
  D --> F{Small private job?}
  E --> F
  F -->|Yes| G[Itemised quote]
  F -->|Insurance, large, or parts| H[Workshop assessment]
  G --> I[WhatsApp, PDF or book in]
  H --> I
```

![Damage step](docs/screenshots/03-damage-en.png)

![Quote](docs/screenshots/04-quote-en.png)

![Mobile](docs/screenshots/05-landing-mobile.png)

## Install

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/barry-field-paint-quote/`.

```bash
npm test
npm run test:e2e
npm run build
```

Before going live, edit `src/config.json` (WhatsApp number, email, phone, and the VAT rate placeholder) and `public/pricing.json` (every example price). The labour rate in the price table is **€55/h**, also an example.

## Instalar

```bash
npm ci
npm run dev
```

Abra `http://127.0.0.1:5173/barry-field-paint-quote/`. Os testes são `npm test` e `npm run test:e2e`. O build é `npm run build`. Antes de publicar, troque o número de WhatsApp, o e-mail, o telefone e o IVA em `src/config.json`, e os preços de exemplo em `public/pricing.json`.

## Shop

| | |
|---|---|
| Name | Barry Field Crash Repairs |
| Address | Corban's Sq, Cork, Co. Cork, Ireland |
| Eircode | T23 NV22 |
| Hours | Mon–Fri 09:00–17:30, Sat 09:00–13:00, Sun closed |
| Instagram | https://instagram.com/barryfieldcrash |

## Deploy

GitHub Actions on `main` builds the site and publishes GitHub Pages. Pull requests upload a `site` artifact (`dist`) so the quote can be tried before merge. Serve that folder with the base path `/barry-field-paint-quote/`.

## Licence

MIT. See [LICENSE](LICENSE). three.js and jsPDF are MIT. Inter is SIL OFL 1.1.

The cars are CC0 1.0 (public domain). Attribution is not required; the sources are listed so they stay easy to find.

| Body | Model | Author | URL | Licence |
| --- | --- | --- | --- | --- |
| Hatchback | hatchback-sports | Kenney | https://kenney.nl/assets/car-kit | CC0 1.0 |
| Saloon | sedan | Kenney | https://kenney.nl/assets/car-kit | CC0 1.0 |
| SUV | suv | Kenney | https://kenney.nl/assets/car-kit | CC0 1.0 |
| Van | van | Kenney | https://kenney.nl/assets/car-kit | CC0 1.0 |
| Estate | car_stationwagon | Kay Lousberg (KayKit City Builder Bits) | https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0 | CC0 1.0 |

Each file is loaded the first time that body is shown. The body is split into panels in the browser, and normals are smoothed with a crease so the paint reads as one shell. Reflections use Poly Haven's CC0 HDRI [studio small 09](https://polyhaven.com/a/studio_small_09) (1K).

## SUPPORT

If this tool is useful, a donation is welcome:

`bc1q0qfnlnxyum9u45stzxe0a7jnhtj4j0usfkqdjw`

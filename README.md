# Sezona

Web aplikacija za planiranje: do tri cilja u sezoni od 12 nedelja, dnevni raspored, fokus tajmer i pregled napretka.
React + TypeScript + Vite. Nema servera ni naloga: podaci su u `localStorage` browsera.

```
npm install
npm run dev      # razvoj
npm test         # testovi logike
npm run build    # provera tipova i gotova verzija u dist/
npm run preview  # pokreće gotovu verziju
```

- `src/logic.ts`: datumi, brzi unos, raspored, statistika (bez React-a, pokriveno testovima)
- `src/store.ts`: čuvanje podataka i zajednički hook-ovi
- `src/Plan.tsx`, `Tasks.tsx`, `Goals.tsx`, `Focus.tsx`, `Review.tsx`: ekrani
- `public/sw.js`: rad bez interneta

Instalacija na telefon i rad bez interneta traže HTTPS adresu (ili `localhost`).

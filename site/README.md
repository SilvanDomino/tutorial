# Tutorial website

Zet de markdown lessen (`../les*/*.md`) om naar een statische website.

```bash
cd site
npm install      # eenmalig
npm run build    # bouwt naar site/dist
```

Open daarna `site/dist/index.html` in de browser (werkt ook zonder server), of zet de map `dist` op een webhost (bijv. GitHub Pages / Netlify).

- Nieuwe les: maak een map `lesN - Naam` met genummerde `.md` bestanden (`1start.md`, `2api.md`, ...). De volgorde volgt de bestandsnaam, de titel komt uit de eerste `#` kop.
- Links naar andere `.md` bestanden worden automatisch omgezet. Kapotte links worden bij het bouwen als waarschuwing getoond.
- Afbeeldingen met een relatief pad worden meegekopieerd.

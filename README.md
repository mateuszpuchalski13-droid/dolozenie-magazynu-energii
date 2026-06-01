# Rozbudowa instalacji PV o magazyn energii

Dashboard Next.js dla handlowców OZE. Analizuje klienta, który ma już fotowoltaikę w net-billingu i rozważa dołożenie magazynu energii.

## Funkcje

- model 365 dni × 24h,
- moc istniejącej PV, azymut i profil zużycia,
- autokonsumpcja bez magazynu i z magazynem,
- taryfy: G11, G12W, dynamiczna,
- ograniczenie mocy ładowania magazynu,
- żywotność magazynu: N Energia vs standard rynkowy,
- prognoza kosztów bez magazynu przez 15 lat,
- gotowy deploy na Vercel.

## Dane TGE 2025

Dashboard próbuje pobrać plik:

```txt
/public/data/tge-hourly-2025.json
```

Format:

```json
{
  "2025-01-01": [123.45, 120.10, 118.00, ... 24 wartości PLN/MWh],
  "2025-01-02": [ ... ]
}
```

Jeżeli pliku nie ma, aplikacja działa na fallbacku cenowym i pokazuje ostrzeżenie.

## Uruchomienie

```bash
npm install
npm run dev
```

## Deploy

Wrzuć zawartość folderu do repo GitHub i podłącz repo w Vercel jako projekt Next.js.

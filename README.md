# Magic-s-trail
A game where you ride and jump different horses in a forest. 

## Utveckla spelet lokalt

Spelet är byggt med HTML, CSS och JavaScript och behöver ingen paketinstallation. Klona projektet, öppna terminalen i projektmappen och kör:

```sh
python3 -m http.server 8000 --directory dist
```

Öppna sedan `http://localhost:8000` i en webbläsare.

- `dist/index.html`: spelets gränssnitt
- `dist/game.js`: spelvärld, rörelser, hinder och ljudlogik
- `dist/style.css`: utseende och mobilanpassning
- `dist/audio/`: ljudinspelningar och källhänvisningar (`credits.txt`)

Den här grenen bygger vidare på version 20 från ChatGPT Sites. GitHub och Sites synkroniseras inte automatiskt.

## Spela

Välj ett sätt att rida och sedan Maggie, Mirre eller Qimra. Du kan fortsätta en sparad tur direkt från startskärmen.

**Fri ridning.** Utforska Toarp i egen takt. Tryck på kartan för att förstora den och pausa ritten. Välj en blå diamant eller stallet. Pilen visar riktningen fågelvägen och du väljer själv vägen genom grindar och förbi vattnet. I pausmenyn finns samma val och Helenas utflyktsbok. Där ser du vilken häst du först red till varje plats med. Du kan hoppa utan att samla poäng.

**Äventyr.** Följ den gula banan, hoppa över tolv hinder och återvänd till Janne vid stallet. Du kan rida med automatisk hopphjälp eller välja själv när hästen ska hoppa. I pausmenyn ser du dina märken och nästa delmål.

**Styrning.** Välj gångart med knapparna eller 0–3. Styr med joysticken eller WASD. På pekskärm kan du styra med ena tummen och hoppa med den andra. Stighjälpen börjar på i Äventyr och av i Fri ridning. Du kan ändra den i båda lägena. Utanför leden kan hjälpen flytta hästen till närmaste stig. Om ett staket är i vägen behöver du först rida till en öppning.

Tryck Hoppa eller mellanslag inom 18 meter på leden eller 12 meter vid fri ridning. Grönt betyder att ett hopp i fart ger bonus (6–11 m). Serien ger 25, 50, 75 och därefter 100 bonuspoäng per perfekt nytt hinder. Efter 12 hinder går leden hem till stallet. Hopphjälpen i pausmenyn ger grundpoäng. Tryck C för att byta kamera och dra i landskapet i vyn utifrån för att se dig omkring.

**Spara och byt ridtur.** Välj Paus och sedan Spara och välj ridtur. Fri ridning och Äventyr har var sin sparplats på samma enhet i samma webbläsare. Upptäckter, ljudval, rekord och märken är gemensamma. En ritt från den äldre versionen ligger i Äventyr. Ett avbrutet hopp återupptas från senast sparade position på marken. Lokala filer och webbversioner kan ha olika sparningar. Flyttar eller döper du om en fristående fil kan webbläsaren behandla den som ett nytt spel.

## Bygga och testa

- `dist/forest.js` innehåller grafik, skyltar och växtlighet. `dist/ride.css` styr bland annat mobilvyerna.
- Kör `node tools/pack.cjs` från projektroten med Node 20 eller senare för att skapa en fristående `Magics-Trail.html` med ljud och bilder.
- Med Playwright och Chromium installerade kör du `node tests/ride.cjs`. Miljövariabeln `CHANNEL=msedge` väljer Edge. Testet kombinerar webbläsarinteraktioner med accelererad simulering av hela banan.
- `node tests/journey.cjs` rider en hel runda i normal takt med hopphjälp. Med `--benchmark` mäts tre starter på ungefär en minut vardera. Lägg till `--desktop` för datorstorlek.
- `node tests/modes.cjs`, `node tests/recovery.cjs` och `node tests/touch.cjs` kontrollerar bland annat sparplatser, äldre ritter, avbrott och två fingrar samtidigt.
- `node tests/motion.cjs` mäter hovarnas rörelse i markkontakt under en sekund rakt fram per häst och gångart. `node tests/visibility.cjs` jämför fem renderade vyer med och utan bortsortering av geometri utanför bilden.
- `node tools/portraits.cjs` återskapar hästporträtten från spelets 3D-modeller. Bygg sedan om den fristående filen och kontrollera den med `node tests/offline.cjs`.

## Öppen värld

- `dist/rig.js` innehåller hästens förenklade ledmodell, hovkontakter, muskelgeometri och sadel.
- `dist/meadow.js` innehåller terräng, platser och grästuftor. Gräsatlasen och färgsättningen i `dist/forest.js` är anpassade från Medvinds meadow-turf.ts. WebGL visar tätare gräs och fler detaljer än reservläget.

## Toarps höjder

I `dist/terrain.js` motsvarar origo kartans mitt vid 56.29697, 12.99974. Höjdmodellen är ett utjämnat urval med 40 meters mellanrum ur [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) ([Terrarium 13/4391/2538](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/4391/2538.png)). Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers.

Grundhöjderna räknas relativt gården och förstärks med 28 procent. Diken, småryggar, bäckfåror och utjämningen runt gården är spelanpassningar. Höjdkurvorna på kartan följer spelterrängen med fem meters ekvidistans. Detaljnätet med en meters steglängd beräknas lokalt utan nätanslutning.

Kör `node tests/terrain.cjs` med samma inställningar som ridtestet för att kontrollera höjdvariation, lutning och fri ritt med WebGL och Canvas. Ange en packad HTML-fil som argument för att testa den versionen.

## Ljudfiler i den här grenen

De bearbetade ljuden ingår i spelet med särskilt tillstånd enligt projektägaren. Se [ljudkällorna](dist/audio/credits.txt).

- `dist/audio/mixkit-*.mp3`
- `dist/audio/mixed/mixkit-*.mp3`
- `dist/audio/dag.mp3`
- `dist/audio/natt.mp3`
- `dist/audio/latt-regn.mp3`
- `dist/audio/kraftigt-regn.mp3`
- `dist/audio/aska.mp3`

Kör `node tests/audio-assets.cjs` med FFmpeg för att kontrollera att samtliga ljudfiler som används kan avkodas och hörs (reservspårets tystnad är avsiktlig). Provlyssna på de enskilda inspelningarna under Ljud och väder.

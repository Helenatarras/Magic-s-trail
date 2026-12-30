# Magic’s Trail

Rid med Helena i Toarp utanför Ängelholm. Följ skogsstigarna, välj en utflykt på kartan eller ta dig runt hinderbanan och hem till Janne.

[Nattprovet i Toarp](docs/NATTPROV.md) beskriver sparningarna, de verifierade spelversionerna, hur man upprepar provritter och vad som återstår på fysisk telefon.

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

**Fri ridning.** Tryck på kartan för att pausa och förstora den. Välj en av åtta blå diamanter eller stallet. Pilen visar riktningen fågelvägen. Vill du att hästen ska hitta en väg runt staket och vatten, slå på Stighjälp och välj en gångart. Hästen följer den blå linjen och stannar vid målet. Styr åt sidan för att ta över. Målet ligger kvar på kartan. I pausmenyn finns samma val och Helenas utflyktsbok. Där ser du vilken häst du först red till varje plats med. Du kan hoppa utan att samla poäng.

**Äventyr.** Följ den gula banan, hoppa över tolv hinder och återvänd till Janne vid stallet. Du kan rida med automatisk hopphjälp eller välja själv när hästen ska hoppa. I pausmenyn ser du dina märken och nästa delmål.

**Styrning.** Välj gångart med knapparna eller 0–3. Styr med joysticken eller WASD. På pekskärm kan du styra med ena tummen och hoppa med den andra. Stighjälpen börjar på i Äventyr och av i Fri ridning. Du kan ändra den i båda lägena. Utanför leden kan hjälpen flytta hästen till närmaste stig. Om ett staket är i vägen behöver du först rida till en öppning.

**Väder.** Under Ljud och väder i pausmenyn kan du välja växlande väder, uppehåll, regn eller åska. När du fortsätter ritten växer det nya vädret fram gradvis. Marken förblir fuktig en stund efter att regnet har upphört.

Tryck Hoppa eller mellanslag inom 18 meter med stighjälp eller 12 meter när du styr själv. Om hästen stannar framför hindret kan du trycka Hoppa från halt. I Äventyr betyder grönt att ett hopp i fart ger bonus (6–11 m). Serien ger 25, 50, 75 och därefter 100 bonuspoäng per perfekt nytt hinder. Efter 12 hinder går leden hem till stallet. Hopphjälpen i pausmenyn ger grundpoäng. Tryck C för att byta kamera och dra i landskapet i vyn utifrån för att se dig omkring.

**Fotografera.** Pausa, även mitt i ett hopp, och välj Fotografera. Dra i bilden eller använd piltangenterna för att vrida kameran. Zooma med plus och minus. Ta bilden och välj Spara bild för att hämta ett foto utan spelknappar. Tillbaka återgår till pausmenyn.

**Spara och byt ridtur.** Välj Paus och sedan Spara och välj ridtur. Fri ridning och Äventyr har var sin sparplats på samma enhet i samma webbläsare. Upptäckter, ljudval, rekord och märken är gemensamma. En ritt från den äldre versionen ligger i Äventyr. Ett avbrutet hopp återupptas från senast sparade position på marken. Lokala filer och webbversioner kan ha olika sparningar. Flyttar eller döper du om en fristående fil kan webbläsaren behandla den som ett nytt spel.

**Flytta till en annan enhet.** Gå till startskärmen och välj Sparade turer → Hämta en kopia. Spara filen och öppna den med Sparade turer → Välj en sparfil på den nya enheten. Granska turerna före inläsningen. En inläst tur ersätter motsvarande ridtur. Upptäckter och märken läggs ihop. Ljudinställningar och egna röstinspelningar följer inte med.

**Hemma igen.** Stanna vid stallet, sitt av och välj Klappa vid hästen. Dra längs halsen eller följ anvisningen för tangentbord. Hästen svarar på beröringen. Du kan gå tillbaka till ridturen när du vill.

**Om det inte går att spara.** Undvik att rida samma tur i flera flikar. Om en nyare tur finns i en annan flik, eller webbläsaren har slut på plats, kan du hämta en sparfil med den pågående ritten innan du lämnar spelet. Ladda sedan in den via Sparade turer. Kontrollera häst, läge och framsteg innan du godkänner.

## Bygga och testa

- `dist/forest.js` innehåller grafik, skyltar och växtlighet. `dist/ride.css` styr bland annat mobilvyerna.
- Kör `node tools/pack.cjs` från projektroten med Node 20 eller senare för att skapa en fristående `Magics-Trail.html` med ljud och bilder.
- Med Playwright och Chromium installerade kör du `node tests/ride.cjs`. Miljövariabeln `CHANNEL=msedge` väljer Edge. Testet kombinerar webbläsarinteraktioner med accelererad simulering av hela banan.
- `node tests/journey.cjs` rider en hel runda i normal takt med hopphjälp. Med `--benchmark` mäts tre starter på ungefär en minut vardera. Lägg till `--desktop` för datorstorlek.
- `node tests/modes.cjs`, `node tests/recovery.cjs` och `node tests/touch.cjs` kontrollerar bland annat sparplatser, äldre ritter, avbrott och två fingrar samtidigt.
- `node tests/outings.cjs --all` provar 72 färdvägar. `node tests/daytrip.cjs` kontrollerar en utflykt till dammen och hem i normal fart.
- `node tests/journal.cjs` rider i verklig tid med Qimra till alla åtta platser och hem. `node tests/long-ride.cjs` rider sex varv på hinderbanan i samma session. Avsätt ungefär en timme för sex varv.
- `node tests/takeoff.cjs` jämför avstamp och landningar vid tre bildfrekvenser. `node tests/contact.cjs` mäter hovkontakt i sväng och backe.
- `node tests/photo.cjs` och `node tests/backup.cjs` kontrollerar fotografier och sparfiler. Sätt miljövariabeln `GAME` till sökvägen till en fristående HTML-fil för att prova den.
- `node tests/rescue.cjs` provar lagringsfel och två samtidiga flikar. `node tests/background.cjs` provar avbrott och återkomst.
- `node tests/ride-home.cjs` rider i verklig tid, provar ett missat hopp och byter mellan två pågående turer. Testet fortsätter hela vägen hem. Avsätt minst tio minuter. `node tests/care.cjs` provar att klappa hästarna.
- `node tests/keys.cjs`, `node tests/layout.cjs` och `node tests/result.cjs` provar tangentbord, åtkomliga reglage och målgång på olika skärmstorlekar.
- `node tests/sound-check.cjs`, `node tests/footfalls.cjs` och `node tests/mix.cjs` kontrollerar uppspelning, hovslag och ljudnivåer. Lyssna även på den tänkta enheten.
- `node tests/nature-audio.cjs Magics-Trail.html` provar uppspelning vid tidigt byte av ljudläge, sex delade naturljud och uppspelning utan nät. `node tests/loops.cjs Magics-Trail.html` jämför stereoövergångarna med en referens.
- `node tests/weather-transition.cjs` kontrollerar att väder och åskljud ändras gradvis, även vid olika bildfrekvenser. Sätt `TOUCH=1` eller `SOFT=1` för mobilformat respektive reservgrafik.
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

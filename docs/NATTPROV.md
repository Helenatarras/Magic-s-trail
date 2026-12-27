# Nattprovet i Toarp

27 december 2026 · Lokal granskning av Magic’s Trail

## Det viktigaste för Helena

- På startskärmen har Fri ridning och Äventyr var sin sparad tur. Efter fem hinder kan Maggie vänta medan Mirre tar en runda till dammen.
- Den stora kartan visar åtta blå utflyktsmål och stallet. Välj ett mål och slå på Stighjälp för att följa en väg med automatisk halt. Styr åt sidan för att ta över.
- I Äventyr kan hästen hoppa från halt efter en miss. Vid automatisk hoppning väntar hon om ett djur är i vägen. Halt avbryter det väntande hoppet.
- Efter hemkomsten går det att hälsa på Janne, hoppa av och klappa hästen. Fotoläget i pausmenyn sparar bilder utan spelknappar.
- Sparningarna hör till webbläsaren och adressen. Hämta en kopia från Sparade turer före ett byte av enhet, webbläsare eller filnamn. Egna röster och ljudinställningar följer inte med i filen.

## Versioner

| Steg | Referens | Betydelse |
| --- | --- | --- |
| GitHub | `490451b95de955cc96d0048133d992e7c4fbb482` | Utgångspunkt på main |
| Sammanhängande långprov | `b39eda8` | Sex varv före ändringen av webbläsarens hämtning av naturljud |
| Spelkod | `1759148` | Sex inspelningar delas mellan ljudlägena på webben. Behåller stöd för låst volym och vattenljud vid stranden. |
| Testkod | `29375e7` | Bland annat byte av ljudläge under hämtning och väntan på spelklar meny |
| Paketering | `f824b17` | Enhetliga radslut i textfiler på Windows och andra system |

SHA-256 för den fristående filen är `228bc0154901306d9598636b2460b089861f6d7c88122108b6e08c4a43a3f66e`. Den är 9 606 355 byte. Kontrollera med `node tools/pack.cjs` följt av `Get-FileHash .\Magics-Trail.html` i PowerShell.

Det här är ett lokalt granskningsunderlag. Publicering sker separat efter granskning och integration i main enligt AGENTS.md.

## Hur vi provade

Alla 48 testskript i tests fick minst en godkänd körning under arbetet. De kördes i flera omgångar. Långprovet över sex varv gjordes på föregående spelversion. Den sista ändringen i paketeringen normaliserade radslut, även i den inbäddade källtexten för ljud. Den nya filen jämfördes med den tidigare efter samma normalisering. Offlineprov, tvåfingersstyrning, ljudslingor och ljudmix kördes om. Testerna använde Edge på Windows, WebGL och för vissa prov även Canvas. De flesta testerna kördes utan synligt webbläsarfönster.

| Prov | Resultat |
| --- | --- |
| Äventyr i normal tid, pekskärm simulerad | Maggie missade bäcken, hoppade från halt och sparades efter 5 hinder med 645 poäng. Mirre red till dammen. Båda turerna klarade omladdning. Maggie fick 1 540 poäng, 12 av 12 och 480,4 sekunder i rörelse. Klappning, omstart och sparat varv kontrollerades. |
| Äventyr i normal tid, dator | Målgång med 12 av 12 och 1 540 poäng. Byte till Fri ridning gav noll tävlingspoäng. |
| Tre hästar i accelererad simulering | Tolv perfekta hopp med Maggie gav 2 590 poäng. Mirre och Qimra fick 1 540 var med hopphjälp. Poängen räknades bara en gång per hinder. |
| Fri ridning i normal tid | Qimra red 3 393 meter till alla åtta platser och hem med tre kameravyer och flera skärmrotationer. Utflyktsboken visade 8 av 8 med Qimra efter omladdning. Tid och poäng i Äventyr påverkades inte. |
| Vägval i simulering | 72 av 72 från gården, mellan alla platser och hem. Testet avvisar passager genom staket och förflyttningar över 31 cm per steg vid 30 steg per sekund. |
| Sex varv i följd | 2 970 sekunder i realtid. Två varv per häst. Samtliga nådde 12 av 12 och 1 540 poäng. Byte till fri ridning fungerade efteråt. |
| Speldygn | Kameran följde lederna i 1 205 sekunder. Förvald väderföljd med regn, mörker och dimma. 71 871 bildrutor vid sista provpunkten. Inga WebGL-fel i mätningarna. |
| Rörelse och kamera | Nio kombinationer av gångart och häst i sväng och lutning. Hovglidning i lutning som mest 3,7 mm vid den 95:e percentilen. Avstamp och landningar vid 30, 60 och 120 Hz. Kontroller vid husväggar och i alla tre kameravyer. |
| Sparningar | Äldre tur, avbrutet byte, avbrott i hopp, två flikar, full lagring, export, granskning och återläsning av säkerhetskopia. |
| Reglage | 13 storlekar för reglagens placering och träffytor i båda lägena. Sju storlekar i pekprovet. Två fingrar för styrning och hopp eller halt. Avbrutna tryck, fokus, paus, bakgrund och återgång ingick. |
| Ljud | Sex naturspår, tre gångarter och enskilda hästljud. 372 024 avlästa värden från stereoprovet matchade den tidigare övertoningen exakt. Vanlig webbstart och efterföljande byte till kompatibelt läge hämtade de sex naturljuden en gång vardera. |

### Avvikelser och omprov

- En tidig läsning av startmenyn efter målgång såg standardvalet innan valet från den nya adressen hade lästs in. Provet väntar nu tills startknappen går att använda. Den efterföljande datorritten klarade övergången.
- Ett layoutprov blockerade inte skript med versionsnummer. Då låste startmenyn de underliggande reglagen under den första mätningen. CSS-provet körs nu utan skript. Pekprovet körs med hela spelet.
- Under parallell belastning överskred ett tryck på start 6,5 sekunder. Testet mäter nu tiden fram till att en spelbild har ritats och har en separat startgräns.
- I ljudprovet gick en körning över 45 sekunder utan att alla sex uppspelningsklockor hade börjat gå. Omproven klarade gränsen. Ett separat prov fördröjde hämtningen och bytte ljudläge direkt vid start. Både detta och start i kompatibelt läge klarade kontrollen av alla sex uppspelningsklockorna.
- Vid dammen kunde den tidigare mätningen ta slut innan ljudklockan hade börjat gå. Provet använder nu spelad ljudtid och har en egen tidsgräns om klockan skulle stanna. Vattenljudet uppmättes vid dammen och tystnade vid Tallhöjden.

## Slutmätning av bildfrekvens

Edge i Windows, Intel Arc 130V, samma testskript och dator, inga andra samtidiga spelprov. Tre starter på cirka en minut per kombination. Huvudversionen kördes först i respektive format. Tabellen visar bilder per sekund.

| Format | Version | Ritt 1 | Ritt 2 | Ritt 3 | Median |
| --- | --- | ---: | ---: | ---: | ---: |
| 390 × 844, simulerad pekskärm | 490451b | 28,92 | 28,88 | 29,04 | 28,92 |
| 390 × 844, simulerad pekskärm | f824b17 | 30,01 | 30,01 | 29,81 | 30,01 |
| 1280 × 720 | 490451b | 43,95 | 43,84 | 42,49 | 43,84 |
| 1280 × 720 | f824b17 | 60,00 | 60,00 | 59,97 | 60,00 |

En tidigare mätning med 362fe8b gav 27,53 i mobilformat och 53,01 på dator. Belastningen påverkar resultaten. Räkna inte med samma bildfrekvens på en fysisk telefon. För att upprepa mätningen, kör samma nya tests/journey.cjs med arbetskatalogen satt till respektive version och argumentet `--benchmark`. Lägg till `--desktop` för den bredare vyn.

## Prova igen

Använd Node, Playwright med Chromium eller Edge och FFmpeg för ljudfilerna. Kör från projektroten. Ordinarie webbversion läses från dist. Här är ett urval för PowerShell.

```powershell
$env:CHANNEL = 'msedge'
node tools/pack.cjs
$env:GAME = (Resolve-Path .\Magics-Trail.html).Path
node tests/offline.cjs $env:GAME
node tests/ride.cjs
node tests/ride-home.cjs
node tests/outings.cjs --all
node tests/journal.cjs
node tests/nature-audio.cjs $env:GAME
node tests/loops.cjs
node tests/mix.cjs
node tests/journey.cjs --desktop
$env:TOUR = '1'
node tests/weather-cycle.cjs
node tests/long-ride.cjs
```

## Återstår före publicering

Prova skärmrotation, två fingrar och faktiskt byte till en annan app på fysiska telefoner. Lyssna vid gården, längs stigen, i regn och vid dammen i hörlurar och högtalare. Kontrollera sparningar på den avsedda webbadressen och gör ett nytt startprov i båda lägena efter publicering. En webbläsare på en dator kan inte avgöra telefonens verkliga minnesgräns, batteriförbrukning eller ljudbeteende.

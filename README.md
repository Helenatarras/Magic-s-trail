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

Den här kopian motsvarar version 20 i ChatGPT Sites. GitHub och Sites synkroniseras inte automatiskt genom denna import. Skapa gärna en egen gren för ändringar och använd pull requests för samarbete.

## Lokala ljudfiler för den här grenen

De nya ljuden kräver lokala filer. [Mixkits licens](https://mixkit.co/license/modal/sfxFree/) tillåter användning i spel men begränsar distribution med källkod. Se [ljudkällorna](dist/audio/credits.txt). Lägg de bearbetade ljuden på följande sökvägar för att testa alla ljudfunktioner.

- `dist/audio/dag.mp3`
- `dist/audio/natt.mp3`
- `dist/audio/latt-regn.mp3`
- `dist/audio/kraftigt-regn.mp3`
- `dist/audio/aska.mp3`

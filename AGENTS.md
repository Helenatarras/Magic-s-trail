# Arbetsinstruktioner för Magic’s Trail

## Huvudkälla

GitHub-repositoryt `Helenatarras/Magic-s-trail`, med grenen `main`, är huvudkälla för spelets kod och tillgångar. ChatGPT Sites är publiceringsmiljön, inte en separat källa för nya speländringar.

## Samarbete

1. Kontrollera alltid senaste commit och relevanta filer på GitHub innan du börjar arbeta. Utgå från aktuellt `main`, även om en äldre kopia finns lokalt eller i Sites.
2. Bevara ändringar som Helena eller Hampus har gjort. Kontrollera om `main` ändrats före skrivning. Vid konflikt, hämta ändringarna och lös dem tillsammans; skriv aldrig över andras arbete eller force-pusha.
3. Gör avgränsade ändringar och beskriv dem i en commit. Använd separata grenar och pull requests vid större förändringar eller parallellt arbete.
4. Testa spelet, inklusive mobilkontroller, ljud, hästar, hinder och navigation när de berörs. Behåll fungerande funktioner och ljudkällornas hänvisningar.
5. När ändringarna är integrerade i `main`, uppdatera den befintliga Magic’s Trail-sidan i ChatGPT Sites från den godkända GitHub-versionen och kontrollera att publiceringen fungerar. Publicera inte en gammal version över senare arbete.
6. Bekräfta i svaret vilken GitHub-commit som användes och om den publicerade sidan uppdaterades. Om något steg inte kunde genomföras, säg det.

## Projektstruktur

`dist/` innehåller spelets HTML, CSS, JavaScript, bilder och ljudfiler. Spelet behöver i dag ingen byggprocess. Se README för lokal start. Inloggningsuppgifter, tokens och interna hosting-manifest ska inte checkas in i detta repository.

Synkroniseringen mellan GitHub och Sites sker genom uttryckliga uppdateringar; denna fil startar ingen automatisk drift eller publicering.

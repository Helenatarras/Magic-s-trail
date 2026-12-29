# Janne i Toarp

51 svenska repliker skapade med ElevenLabs Multilingual v2 och Peter – Natural and Engaging (svenska, Scanian). Röst-id oJEeOXECH9V31Oci9WHK. MP3, 44,1 kHz, 128 kbit/s. Qimra läses som Kimra. Ljudet ingår lokalt och kräver ingen API-nyckel vid spel.

Janne hälsar vid ny tur, välkomnar vid hemkomst och firar tolv hinder. Sitt av och välj Prata med Janne för fler repliker om hästen, gården, regnet och kvällen. En egen inspelning har företräde vid hemkomst. Lyssna igen upprepar hälsningen.

Bygg med node tools/pack.cjs och sätt GAME till filens absoluta sökväg för node tests/janne.cjs. Provet kräver Playwright och Edge.

## Samtal
Vid start och i halt nära gården kan du välja Prata med Janne. Knappen finns också när du sitter av. Välj en fråga eller skriv på svenska. Prova ”Vad har du gjort idag?” och sedan ”Och sen då?”. Lyssna igen spelar upp det senaste svaret med ljud.

Frågor matchas lokalt mot förberedda svar. Spelet sparar inte samtalet. Prata använder webbläsarens svenska taligenkänning om den finns. Den kan kräva mikrofonbehörighet, internet och webbläsarens externa taltjänst. Text och frågeknappar fungerar offline.

Kör även node tests/chat.cjs med GAME satt till den packade filen. Testet simulerar taligenkänning.

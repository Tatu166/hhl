# HHL – Hollola Hockey Liiga, uusi verkkosivu

Sivu lukee tulokset automaattisesti vanhalta sivulta **hhl.meskanen.com**. Tulokset syötetään jatkossakin vanhaan järjestelmään, eikä tälle sivulle tarvitse tehdä mitään käsin.

**Näin se toimii:** GitHub tarkistaa vanhan sivun 5 minuutin välein. Jos tulokset, sarjatilanne, pörssi tai uutiset ovat muuttuneet, se tallentaa ne tiedostoon `data.json` ja julkaisee sivun uudelleen. Avoinna oleva sivu hakee uudet tiedot itse 2 minuutin välein. Muutos näkyy yleensä **5–15 minuutissa** siitä, kun se on merkitty vanhaan järjestelmään.

## Julkaisu GitHub Pagesiin (kertaluontoinen, noin 10 min)

1. Luo tili osoitteessa github.com, jos sinulla ei vielä ole.
2. Luo uusi **julkinen** repositorio (esim. `hhl`): **New repository** → *Public* → *Create*.
3. Valitse **uploading an existing file** ja raahaa tämän kansion **koko sisältö**, myös piilokansio `.github`. Paina **Commit changes**.
   - Jos `.github`-kansio ei siirry raahaamalla: valitse *Add file → Create new file*, kirjoita nimeksi `.github/workflows/paivita.yml` ja liitä tiedoston sisältö.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. **Actions**-välilehti → *Päivitä tulokset vanhalta sivulta* → **Run workflow**.
6. Valmis. Sivun osoite on muotoa `https://<käyttäjänimi>.github.io/hhl/`, ja se näkyy myös kohdassa Settings → Pages.

**Oma verkkotunnus** (esim. hhl.fi): Settings → Pages → *Custom domain*. GitHub kertoo, mitä DNS-asetuksia tarvitaan.

## Ylläpito

- **Päivitä heti:** Actions → *Päivitä tulokset vanhalta sivulta* → Run workflow.
- **Nimien ääkköset:** vanhassa tietokannassa osa ääkkösistä on kysymysmerkkeinä (esim. "Pyh?j?rvi"). Korjaukset ovat tiedostossa `nimikorjaukset.json`, ja sitä voi muokata suoraan GitHubissa kynäkuvakkeesta. Valmiina olevat rivit ovat arvauksia, joten tarkista ne. Muutos julkaistaan heti tallennuksen jälkeen.
- **Jos vanha sivu ei vastaa:** sivu näyttää viimeisimmät tiedot ja ilmoittaa siitä yläreunassa. GitHub lähettää repositorion omistajalle sähköpostin epäonnistuneesta ajosta.
- **Uusi kausi:** mitään ei tarvitse tehdä.
- **Luovutus:** Settings → General → *Transfer ownership*, tai lisää ylläpitäjä kohdassa Settings → Collaborators.

## Tiedostot

| Tiedosto | Tarkoitus |
|---|---|
| `index.html` | Itse sivu |
| `data.json` | Tulokset (päivittyy automaattisesti, älä muokkaa) |
| `nimikorjaukset.json` | Nimien kirjoitusasun korjaukset |
| `scripts/` | Vanhan sivun lukija |
| `.github/workflows/paivita.yml` | Ajastus 5 min välein |

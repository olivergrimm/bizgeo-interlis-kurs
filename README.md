# bizgeo-interlis-kurs

Übungen zum INTERLIS-Kurs «Die Daten sind das Modellieren wert»: https://olivergrimm.github.io/bizgeo-interlis-kurs/

## Quelle

Dieses Projekt basiert auf [learn_interlis_guru](https://github.com/edigonzales/learn_interlis_guru) von [edigonzales](https://github.com/edigonzales) (MIT-Lizenz). Daraus stammen der Aufbau mit Thoth Biblios und den INTERLIS-Labs sowie das Seitentemplate. Der Kursinhalt stammt von Oliver Grimm.

## Ändern und veröffentlichen

Die Quellen liegen in `docs-biz-geo/`, die fertige Website in `site/`. GitHub veröffentlicht nur `site/`, gebaut wird lokal:

```powershell
java -jar .tools/thoth-biblios.jar build --config biblios.yml --use-local-working-tree --clean
```

Danach `site/` mit committen und pushen.

`.tools/thoth-biblios.jar` ist nicht Teil des Repos und unter der früheren Download-Adresse nicht mehr verfügbar. Bewahre eine Kopie auf.

## Lizenz

Die MIT-Lizenz in `LICENSE` gilt für den Code (Templates, Skripte, Konfiguration). Die Kursinhalte in `docs-biz-geo/` und `site/` sind davon ausgenommen.

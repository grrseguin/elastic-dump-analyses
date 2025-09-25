# Analyse d'impact sur la disponibilité d'un prix du marché pour le dernier trimestre terminé par rapport à la date de création des études

L'objectif final est d'obtenir un graphique permettant de connaitre la répartition des études qui peuvent proposer ou non un taux d'évolution des prix du marché immobilier.
Ce taux est possible seulement si un prix est disponible pour la date correspondant au premier jour du trimestre terminé précédent la date de création d'une étude.

## Données
Les données sont disponibles dans le fichier : `[yanport-study-dump-20250601-to-20250615.json](./data/yanport-study-dump-20250601-to-20250615.json)`, soit le "dump".
Il s'agit d'un export d'elasticsearch réalisé avec `[elasticdump](https://github.com/elasticsearch-dump/elasticsearch-dump)`.
> Par la suite d'autres fichiers peuvent être ajoutés.

Le dump contient plusieurs documents. Chacun de ses documents sera appelé l'"étude".

La date de création d'une étude, soit la "date de création", correspond à la propriété : `_source.creationDate`
La liste des prix du marché immobilier, soit la "liste", correspond à la propriété : `_source.content.saleStats.priceM2Evolution.points[]`
Le type de commercialisation de l'étude correspond à la propriété : `_source.property.marketing.type`. Ses valeurs sont : "SALE" pour la vente et "RENT" pour la location.
La date correspondant au premier jour du trimestre terminé précédent la date de création d'une étude, soit la "date du trimestre", correspond à la propriété : `_source.content.saleStats.priceM2Evolution.points[].x` ou `_source.content.saleStats.forecastPriceM2Evolution.points[].x` si le type de commercialisation est vente. Si le type de commercialisation est location, alors cela correspond à `_source.content.rentStats.priceM2Evolution.points[].x` ou `_source.content.rentStats.forecastPriceM2Evolution.points[].x`.
Le prix du trimestre terminé précédent la date de création d'une étude, soit le "prix du trimestre", correspond à la propriété : `_source.content.saleStats.priceM2Evolution.points[].y.values.50.0` ou `_source.content.saleStats.forecastPriceM2Evolution.points[].y.values.50.0` si le type de commercialisation est vente. Si le type de commercialisation est location, alors cela correspond à `_source.content.rentStats.priceM2Evolution.points[].y.values.50.0` ou `_source.content.rentStats.forecastPriceM2Evolution.points[].y.values.50.0`.
L'identifiant unique de chaque étude, soit l'"id", correspondant à la propriété : `_source.id`.

## Stratégie

l'application utilisera NodeJs
> tous les fichiers du projet seront stockés dans le dossier courant.

Le dump est trop volumineux (~20 000 études) pour être utilisé en une seule fois, il faudra donc exécuter plusieurs fois le script par paquet de 1000 études afin de persister les résultats à chaque fois.
Les résultats persistés pourraient l'être sous la forme d'une liste clé/valeur avec l'id de l'étude et un boolean pour marquer la présence ou non du prix du trimestre.

Une fois la totalité des études parcourues, l'application consultera les résultats persistés pour afficher la répartition des études avec ou sans taux d'évolution dans un graphique.

Pour chaque document présent dans le dump, la date du trimestre sera calculée à partir de la date de création puis recherchée dans la liste. 
Si la date du trimestre est trouvée, alors l'application vérifiera la présence du prix du trimestre.

En cas de présence du prix du trimestre l'étude peut proposer un taux d'évolution, sinon elle ne peut pas.

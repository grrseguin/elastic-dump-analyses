# Analyse d'impact sur la disponibilité de forecasting sur les prix du marché

L'objectif final est d'obtenir un graphique permettant de connaitre la répartition des études qui peuvent proposer ou non du forecasting.

## Données
Les données sont disponibles dans le fichier : `[yanport-study-dump-20240601-to-20240615.json](./yanport-study-evolution_availability/yanport-study-dump-20240601-to-20240615.json)`, soit le "dump".
Il s'agit d'un export d'elasticsearch réalisé avec `[elasticdump](https://github.com/elasticsearch-dump/elasticsearch-dump)`.
> Par la suite d'autres fichiers peuvent être ajoutés.

Le dump contient plusieurs documents. Chacun de ses documents sera appelé l'"étude".

L'identifiant unique de chaque étude, soit l'"id", correspondant à la propriété : `_source.id`.
Le "type de commercialisation" de l'"étude" correspond à la propriété : `_source.property.marketing.type`. Ses valeurs sont : `SALE` pour la vente et `RENT` pour la location.
Selon le "type de commercialisation" de l'"étude", le "forecasting" correspond à la propriété : `_source.content.saleStats.forecastPriceM2Evolution.points[]` pour la vente ou à la propriété : `_source.content.rentStats.forecastPriceM2Evolution.points[]` pour la location.
Le forecasting doit correspondre à un tableau avec au moins un élément ayant les propriétés `x` et `y`. `x` doit correspondre à une date sous forme de `string` au format : `YYYY-MM-DD`. `y` doit correspondre à un objet ayant la propriété : `forecast` avec la valeur `true` et la propriété `values['50.0']` avec un nombre supérieur à `0`.
Chaque élémént du tableau possède également la propriété `score` qui sera appelé le "score de fiabilité du forecasting".
Selon le "type de commercialisation" de l'"étude", les "scores de fiabilité des prix du marché" correspondent à la propriété : `content.saleStats.priceM2Evolution.points[].y.reliability.score` pour la vente et `content.rentStats.priceM2Evolution.points[].y.reliability.score` pour la location

## Stratégie

l'application utilisera NodeJs
> tous les fichiers du projet seront stockés dans le dossier courant.

Le dump est trop volumineux (~20 000 études) pour être utilisé en une seule fois, il faudra donc exécuter plusieurs fois le script par paquet de 1000 études afin de persister les résultats à chaque fois.
Les résultats persistés pourraient l'être sous la forme d'une liste clé/valeur avec l'"id" de l'"étude" et un boolean pour marquer la présence ou non du "forecasting".
Il sera intéressant d'ajouter pour chaque "étude" le "scores de fiabilité des prix du marché" minimal, maximal et médian.
Il sera intéressant d'ajouter pour chaque "étude" le "score de fiabilité du forecasting" minimal, maximal et médian.

Une fois la totalité des études parcourues, l'application consultera les résultats persistés pour afficher la répartition des études avec ou sans forecasting dans un graphique. Ainsi que les 3 valeurs (minimal, maximal et médian) pur le "scores de fiabilité des prix du marché" et pour le "score de fiabilité du forecasting".

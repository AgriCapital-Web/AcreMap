# AgriCapital AcreMap — règles de travail



# Règle obligatoire — livraison groupée et déploiement unique

Cette règle s'applique à chaque intervention demandée par la direction, quelle que soit son ampleur. Une intervention peut regrouper un grand nombre de tâches, pages, champs, composants, API, migrations ou automatisations.

1. Traiter toutes les tâches liées à une même intervention dans une seule branche de travail par dépôt concerné.
2. Ne déclencher aucun déploiement intermédiaire pendant l'analyse, l'implémentation, les corrections ou les tests. Utiliser les branches, les tests locaux et la CI.
3. Terminer l'ensemble des tâches de l'intervention avant la livraison. Exécuter les vérifications adaptées au périmètre : tests, lint, TypeScript, build, migrations et contrôles de données.
4. Corriger les échecs avant la livraison. Regrouper les changements dans un seul commit final par dépôt et une seule fusion vers sa branche de production.
5. Après la fusion finale, déclencher exactement un déploiement de production par application concernée pour cette intervention. Si plusieurs dépôts alimentent la même application, coordonner leur livraison pour éviter les déploiements multiples de cette application.
6. La règle porte sur une intervention complète, pas sur chaque tâche élémentaire : une intervention de 100 tâches doit aboutir à une livraison groupée et un déploiement par application ; 100 interventions distinctes peuvent donc produire 100 déploiements.
7. Ne pas ajouter le marqueur [skip vercel] au commit final. Ne pas conserver de commande Vercel d'ignorance qui bloque les commits finaux ou désactive durablement les déploiements. Le comportement normal de déploiement doit rester actif après la fusion finale.
8. Les commits page par page, champ par champ, les déploiements déclenchés par chaque section et les déploiements de preview non nécessaires sont interdits pendant une même intervention.
9. En cas de quota ou de blocage de plateforme, arrêter les tentatives répétées, conserver le lot prêt à livrer et reprendre après résolution du blocage, sans contourner les contrôles.
10. Ne déclarer l'intervention terminée qu'après vérification du statut READY du déploiement final et des contrôles de production.

La direction attend une exécution complète : ne pas s'arrêter après une partie des tâches et ne pas multiplier les demandes de validation lorsqu'aucune décision supplémentaire n'est nécessaire.

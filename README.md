# POINT FOCAL MATRIX — Frontend

Interface membre mobile-first de POINT FOCAL MATRIX.

## Technologies
- React 19
- TypeScript
- Vite
- Supabase Auth (`@supabase/supabase-js` 2.120.0)

## Configuration
Créer les variables d'environnement du frontend à partir de `.env.example` :

- `VITE_SUPABASE_URL` : URL du projet Supabase POINT FOCAL MATRIX.
- `VITE_SUPABASE_PUBLISHABLE_KEY` : clé publishable du projet. Ne jamais utiliser une clé `service_role` ou une clé secrète dans le navigateur.

Le frontend doit utiliser le projet Supabase dédié POINT FOCAL MATRIX, jamais la base du projet POINT FOCAL indépendant.

## Authentification par e-mail et mot de passe

Le parcours membre utilise :
1. Inscription avec nom d'affichage, adresse e-mail, mot de passe, confirmation du mot de passe et adresse USDT BEP-20.
2. Confirmation obligatoire de l'adresse e-mail par un lien envoyé par Supabase.
3. Connexion avec adresse e-mail et mot de passe.
4. Récupération du mot de passe par un lien e-mail, puis définition d'un nouveau mot de passe dans l'application.

Le formulaire transmet au déclencheur de création de profil les métadonnées `display_name`, `wallet_address`, `wallet_network: "BEP-20"` et, si fourni, `sponsor_code`. Le code parrain est validé par la base. Le profil et le code membre sont générés par le déclencheur SQL.

## Réglages Supabase Auth requis

Dans le projet Supabase POINT FOCAL MATRIX :
- Activer la confirmation des adresses e-mail (« Confirm email »).
- Définir l'URL du site sur le domaine de production du frontend, prévu : `https://matrix.pointfocalapp.com`.
- Ajouter cette URL aux URL de redirection autorisées. Ajouter également l'URL locale de développement si nécessaire.
- Vérifier le modèle e-mail « Confirm signup » : il doit utiliser le lien de confirmation Supabase.
- Vérifier le modèle e-mail « Reset password » pour la récupération du mot de passe.
- Configurer un SMTP de production avant l'ouverture publique afin d'assurer une bonne délivrabilité des e-mails.

L'inscription et la récupération transmettent explicitement l'origine du frontend comme URL de redirection. Cette origine doit figurer dans la liste des Redirect URLs autorisées de Supabase.

## Démarrage local
```bash
npm install
npm run dev
```

## Compilation
```bash
npm run build
```

## État actuel
L'interface utilise les appels Supabase Auth d'inscription avec mot de passe, de connexion par mot de passe, de récupération par e-mail et de mise à jour du mot de passe. Les réglages Auth du tableau de bord Supabase et les modèles e-mail doivent être vérifiés séparément avant le test complet en production.

Le tableau de bord reste une structure d'interface : aucune valeur financière, aucun paiement, retrait, bonus ou transaction n'est simulé ou confirmé. Les règles de progression et les interactions blockchain restent à implémenter après validation métier et technique.

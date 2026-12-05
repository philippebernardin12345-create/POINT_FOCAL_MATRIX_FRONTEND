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

## Authentification e-mail OTP
L'inscription et la connexion utilisent un lien magique envoyé par e-mail. Dans Supabase Dashboard > Authentication > Email Templates, le modèle Magic Link doit contenir le lien de confirmation `{{ .ConfirmationURL }}`. Après clic, Supabase redirige l'utilisateur vers le frontend, qui récupère automatiquement la session. L'interface ne demande aucun code à six chiffres.

L'inscription transmet au déclencheur de création de profil les métadonnées `display_name` et, si fourni, `sponsor_code`. Le code parrain est validé par la base. Le profil et le code membre sont générés par le déclencheur SQL.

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
L'interface d'authentification par lien magique est raccordée au client Supabase. Le tableau de bord reste une structure d'interface : aucune valeur financière, aucun paiement, retrait, bonus ou transaction n'est simulé ou confirmé. Les règles de progression et les interactions blockchain restent à implémenter après validation métier et technique.

Recompilation frontend - 04/12/2026.
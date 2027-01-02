# Aperçu Web3 isolé

Ne pas utiliser le projet Supabase de production. Aucun paiement ni transfert pendant les tests.

Variables de compilation Cloudflare (environnement Preview uniquement) :
- VITE_MATRIX_WEB3_PREVIEW=true
- VITE_MATRIX_WEB3_TEST_SUPABASE_URL : URL du projet de test
- VITE_SUPABASE_URL : même URL de test
- VITE_SUPABASE_PUBLISHABLE_KEY : clé publique du projet de test
- VITE_TURNSTILE_SITE_KEY : clé publique du widget de test
- VITE_WALLETCONNECT_PROJECT_ID : identifiant du projet WalletConnect

Ne jamais placer de clé service_role ou de secret Turnstile dans les variables VITE.
Activer Web3 Ethereum dans le projet de test et autoriser uniquement l'origine HTTPS de l'aperçu.
Avant inscription, appliquer et vérifier les migrations de test et finaliser la fonction matrix-web3-register.
Tester d'abord la connexion seule, puis inscription avec invitation valide, invalide, absente et suspendue.
Vérifier la création unique du profil pending, l'identité signée, la généalogie et le rejet des doublons.
Tester sur SafePal BSC 56 : signature acceptée, refusée, changement de compte et de réseau.
Ne pas fusionner avant validation réelle. Le mode aperçu ne donne aucun accès au tableau de bord financier.

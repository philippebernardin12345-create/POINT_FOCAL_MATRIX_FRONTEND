# Matrix Web3 mobile acceptance
Run on isolated HTTPS preview only, never with production financial permissions.
## SafePal DApp browser
- Open preview in SafePal DApp browser, verify injected EIP-1193 provider.
- Connect on BSC (56); verify only a sign-in message is requested.
- Start on another chain, reject switch, confirm no session is granted.
- Switch to BSC, reject signature, confirm no profile is created.
- Change chain during signature, confirm local session is discarded.
- Test invalid invitation, expired Turnstile and repeated registration.
## WalletConnect
Requires an approved WalletConnect project ID, preview domain metadata and
compatible provider SDK. Test same-device Android deep link and return to
browser, cancellation, disconnect and stale sessions. Not implemented yet.
## Server gates
Confirm actual provider identity fields, signed chain and session authentication
method on a separate Supabase project before enabling registration.
Verify profile and wallet registry transaction, RLS and API authorization.
No payment, approval, seed phrase or private key is requested for login.

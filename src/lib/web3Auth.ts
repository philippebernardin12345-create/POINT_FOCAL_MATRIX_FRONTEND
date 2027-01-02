import { supabase } from "./supabase";

type Web3Credentials = Parameters<NonNullable<typeof supabase>["auth"]["signInWithWeb3"]>[0];
type WalletOf<T> = T extends { chain: "ethereum" } ? "wallet" extends keyof T ? NonNullable<T["wallet"]> : never : never;
export type Provider = Exclude<WalletOf<Web3Credentials>, string>;

export async function signInWithMatrixWallet(selectedWallet?: Provider) {
  if (!supabase) throw new Error("Supabase non configuré.");
  const wallet = selectedWallet ?? (window as Window & { ethereum?: Provider }).ethereum;
  if (!wallet) throw new Error("Ouvrez Matrix dans le navigateur DApp de votre portefeuille.");
  const isBsc = (chain: unknown) => typeof chain === "string" && /^0x[0-9a-f]+$/i.test(chain) && Number(chain) === 56;
  if (!isBsc(await wallet.request({ method: "eth_chainId" }))) {
    try {
      await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] });
    } catch {
      throw new Error("Sélectionnez BNB Smart Chain dans votre portefeuille puis réessayez.");
    }
  }
  if (!isBsc(await wallet.request({ method: "eth_chainId" }))) {
    throw new Error("Le réseau BNB Smart Chain n'est pas actif.");
  }
  const readAccount = async () => {
    const accounts = await wallet.request({ method: "eth_accounts" });
    const address = Array.isArray(accounts) ? accounts[0] : undefined;
    if (typeof address !== "string" || !/^0x[0-9a-f]{40}$/i.test(address)) {
      throw new Error("Aucun portefeuille valide connecté.");
    }
    return address.toLowerCase();
  };
  if (!selectedWallet) await wallet.request({ method: "eth_requestAccounts" });
  const initialAddress = await readAccount();
  if ("address" in wallet && typeof wallet.address === "string" && wallet.address.toLowerCase() !== initialAddress) {
    throw new Error("Le compte WalletConnect a changé. Reconnectez le portefeuille.");
  }
  const { data, error } = await supabase.auth.signInWithWeb3({
    chain: "ethereum",
    wallet,
    statement: "Connexion à Matrix Point Focal. Aucune transaction ni autorisation de transfert.",
  });
  if (error) throw error;
  if (!data.session) throw new Error("Session Web3 non créée.");
  try {
    if (!isBsc(await wallet.request({ method: "eth_chainId" }))) throw new Error("Le réseau a changé pendant la connexion.");
    if (await readAccount() !== initialAddress) throw new Error("Le portefeuille a changé pendant la connexion.");
  } catch (error) {
    await supabase.auth.signOut({ scope: "local" });
    throw error;
  }
  return data.session;
}

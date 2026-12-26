import { supabase } from "./supabase";

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
};

export async function signInWithMatrixWallet() {
  if (!supabase) throw new Error("Supabase non configuré.");
  const wallet = (window as Window & { ethereum?: Provider }).ethereum;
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
  const { data, error } = await supabase.auth.signInWithWeb3({
    chain: "ethereum",
    statement: "Connexion à Matrix Point Focal. Aucune transaction ni autorisation de transfert.",
  });
  if (error) throw error;
  if (!data.session) throw new Error("Session Web3 non créée.");
  return data.session;
}

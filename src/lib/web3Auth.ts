import { supabase } from "./supabase";

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
};

export async function signInWithMatrixWallet() {
  if (!supabase) throw new Error("Supabase non configuré.");
  const wallet = (window as Window & { ethereum?: Provider }).ethereum;
  if (!wallet) throw new Error("Ouvrez Matrix dans le navigateur DApp de votre portefeuille.");
  const chain = await wallet.request({ method: "eth_chainId" });
  if (chain !== "0x38") throw new Error("Sélectionnez BNB Smart Chain dans votre portefeuille.");
  const { data, error } = await supabase.auth.signInWithWeb3({
    chain: "ethereum",
    statement: "Connexion à Matrix Point Focal. Aucune transaction ni autorisation de transfert.",
  });
  if (error) throw error;
  if (!data.session) throw new Error("Session Web3 non créée.");
  return data.session;
}

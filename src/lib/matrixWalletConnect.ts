import type { Provider } from "./web3Auth";

export async function connectMatrixWallet(projectId: string): Promise<Provider> {
  if (!projectId.trim()) throw new Error("WalletConnect non configuré.");
  if (window.location.protocol !== "https:") throw new Error("Une connexion HTTPS est requise.");
  const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
  const wallet = await EthereumProvider.init({
    projectId: projectId.trim(),
    chains: [56],
    showQrModal: true,
    metadata: {
      name: "Matrix Point Focal",
      description: "Authentification par portefeuille",
      url: window.location.origin,
      icons: [],
    },
  });
  try {
    if (!wallet.session) await wallet.connect();
    if (wallet.chainId !== 56) throw new Error("Sélectionnez BNB Smart Chain.");
    return wallet;
  } catch (error) {
    if (wallet.session) await wallet.disconnect().catch(() => undefined);
    throw error;
  }
}

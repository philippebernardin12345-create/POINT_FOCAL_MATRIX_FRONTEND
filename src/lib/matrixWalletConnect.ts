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
    const accounts = await wallet.request({ method: "eth_accounts" });
    if (!Array.isArray(accounts) || typeof accounts[0] !== "string" || !/^0x[0-9a-f]{40}$/i.test(accounts[0])) {
      throw new Error("Aucun compte Ethereum valide connecté.");
    }
    // Both SDKs implement EIP-1193 but declare different event overloads.
    // Bind methods to their original instance and supply the connected address.
    const adapter = {
      address: accounts[0],
      request: wallet.request.bind(wallet),
      on: wallet.on.bind(wallet),
      removeListener: wallet.removeListener.bind(wallet),
    };
    return adapter as unknown as Provider;
  } catch (error) {
    if (wallet.session) await wallet.disconnect().catch(() => undefined);
    throw error;
  }
}

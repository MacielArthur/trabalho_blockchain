import { ethers } from "ethers";
import CertificateFactoryArtifact from "../abis/CertificateFactory.json";
import EventCertificateArtifact from "../abis/EventCertificate.json";
import type {
  ActivityType,
  CertificateValidation,
  EventSummary,
  IssuedCertificateItem,
} from "../types/contracts";

export const SEPOLIA_CHAIN_ID = 11155111n;
export const SEPOLIA_CHAIN_ID_HEX = "0xaa36a7";
export const DEFAULT_SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
export const SEPOLIA_ETHERSCAN_BASE = "https://sepolia.etherscan.io";

export const FACTORY_ADDRESS = (import.meta.env.VITE_FACTORY_ADDRESS || "").trim();
export const SEPOLIA_RPC_URL =
  (import.meta.env.VITE_SEPOLIA_RPC_URL || "").trim() || DEFAULT_SEPOLIA_RPC;

export const CERTIFICATE_FACTORY_ABI = CertificateFactoryArtifact.abi;
export const EVENT_CERTIFICATE_ABI = EventCertificateArtifact.abi;

interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

let cachedReadProvider: ethers.JsonRpcProvider | null = null;

export function isFactoryConfigured(): boolean {
  return FACTORY_ADDRESS.length > 0 && ethers.isAddress(FACTORY_ADDRESS);
}

export function getReadProvider(): ethers.JsonRpcProvider {
  if (!cachedReadProvider) {
    cachedReadProvider = new ethers.JsonRpcProvider(SEPOLIA_RPC_URL, Number(SEPOLIA_CHAIN_ID));
  }
  return cachedReadProvider;
}

export function getBrowserProvider(): ethers.BrowserProvider {
  if (!window.ethereum) {
    throw new Error("MetaMask não encontrada. Instale a extensão para continuar.");
  }
  return new ethers.BrowserProvider(window.ethereum);
}

export async function switchToSepolia(): Promise<void> {
  if (!window.ethereum) {
    throw new Error("MetaMask não encontrada.");
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
    });
  } catch (err: unknown) {
    const errorCode =
      typeof err === "object" && err !== null && "code" in err
        ? (err as { code?: number }).code
        : undefined;

    if (errorCode === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX,
            chainName: "Sepolia Testnet",
            nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: [SEPOLIA_RPC_URL],
            blockExplorerUrls: [SEPOLIA_ETHERSCAN_BASE],
          },
        ],
      });
      return;
    }

    throw err;
  }
}

export function getReadOnlyFactory(): ethers.Contract {
  if (!isFactoryConfigured()) {
    throw new Error("Endereço da CertificateFactory não configurado em VITE_FACTORY_ADDRESS.");
  }
  return new ethers.Contract(FACTORY_ADDRESS, CERTIFICATE_FACTORY_ABI, getReadProvider());
}

export function getWritableFactory(signer: ethers.Signer): ethers.Contract {
  if (!isFactoryConfigured()) {
    throw new Error("Endereço da CertificateFactory não configurado em VITE_FACTORY_ADDRESS.");
  }
  return new ethers.Contract(FACTORY_ADDRESS, CERTIFICATE_FACTORY_ABI, signer);
}

export function getReadOnlyEventContract(eventAddress: string): ethers.Contract {
  return new ethers.Contract(eventAddress, EVENT_CERTIFICATE_ABI, getReadProvider());
}

export function getWritableEventContract(
  eventAddress: string,
  signer: ethers.Signer
): ethers.Contract {
  return new ethers.Contract(eventAddress, EVENT_CERTIFICATE_ABI, signer);
}

export async function fetchAllEvents(): Promise<EventSummary[]> {
  if (!isFactoryConfigured()) {
    return [];
  }

  const factory = getReadOnlyFactory();
  const addresses: string[] = await factory.getAllEvents();

  const summaries = await Promise.all(
    addresses.map(async (address) => {
      const info = await factory.getEventSummary(address);
      return {
        address,
        name: String(info.eventName ?? info[0]),
        description: String(info.eventDescription ?? info[1]),
        eventDate: String(info.eventDate ?? info[2]),
        workloadHours: Number(info.workloadHours ?? info[3]),
        organizer: String(info.organizer ?? info[4]),
        isActive: Boolean(info.isActive ?? info[5]),
        totalIssued: Number(info.totalIssued ?? info[6]),
      };
    })
  );

  return summaries.reverse();
}

export async function validateCertificateViaFactory(
  eventAddress: string,
  participantAddress: string
): Promise<CertificateValidation> {
  if (!ethers.isAddress(eventAddress)) {
    throw new Error("Endereço de evento inválido.");
  }
  if (!ethers.isAddress(participantAddress)) {
    throw new Error("Endereço de carteira do participante inválido.");
  }

  const factory = getReadOnlyFactory();
  const res = await factory.validateCertificate(eventAddress, participantAddress);

  return {
    eventAddress,
    participantAddress,
    isValid: Boolean(res.isValid ?? res[0]),
    exists: Boolean(res.exists ?? res[1]),
    recipientName: String(res.recipientName ?? res[2]),
    issuedAt: Number(res.issuedAt ?? res[3]),
    revokedAt: Number(res.revokedAt ?? res[4]),
    revocationReason: String(res.revocationReason ?? res[5]),
    eventName: String(res.eventName ?? res[6]),
    eventDescription: String(res.eventDescription ?? res[7]),
    eventDate: String(res.eventDate ?? res[8]),
    workloadHours: Number(res.workloadHours ?? res[9]),
    organizer: String(res.organizer ?? res[10]),
    eventIsActive: Boolean(res.eventIsActive ?? res[11]),
    totalIssued: Number(res.totalIssued ?? res[12]),
  };
}

export async function fetchEventCertificates(
  eventAddress: string
): Promise<IssuedCertificateItem[]> {
  const eventContract = getReadOnlyEventContract(eventAddress);
  const addresses: string[] = await eventContract.getIssuedAddresses();

  const items = await Promise.all(
    addresses.map(async (recipient) => {
      const cert = await eventContract.verifyCertificate(recipient);
      return {
        recipient,
        isValid: Boolean(cert.isValid ?? cert[0]),
        exists: Boolean(cert.exists ?? cert[1]),
        recipientName: String(cert.recipientName ?? cert[2]),
        issuedAt: Number(cert.issuedAt ?? cert[3]),
        revokedAt: Number(cert.revokedAt ?? cert[4]),
        revocationReason: String(cert.revocationReason ?? cert[5]),
      };
    })
  );

  return items.reverse();
}

/**
 * Chave única de um item do feed. Inclui o participante porque uma única
 * transação (emissão em lote) gera vários CertificateIssued com o mesmo txHash.
 * A aba de gestão e os listeners usam a mesma chave, então a mesma ação
 * não aparece duas vezes no feed.
 */
export function activityId(
  txHash: string | undefined,
  type: ActivityType,
  recipient?: string
): string {
  const base = txHash ?? `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return recipient ? `${base}-${type}-${recipient.toLowerCase()}` : `${base}-${type}`;
}

export function shortenAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatTimestamp(unixSeconds: number): string {
  if (!unixSeconds) return "-";
  return new Date(unixSeconds * 1000).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function etherscanAddressUrl(address: string): string {
  return `${SEPOLIA_ETHERSCAN_BASE}/address/${address}`;
}

export function etherscanTxUrl(txHash: string): string {
  return `${SEPOLIA_ETHERSCAN_BASE}/tx/${txHash}`;
}

export function extractErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;

  if (typeof error === "object" && error !== null) {
    const err = error as {
      reason?: string;
      shortMessage?: string;
      message?: string;
      code?: string | number;
    };

    if (err.code === "ACTION_REJECTED" || err.code === 4001) {
      return "Transação cancelada pelo usuário na MetaMask.";
    }
    if (err.reason) return err.reason;
    if (err.shortMessage) return err.shortMessage;
    if (err.message) return err.message;
  }

  return "Ocorreu um erro inesperado ao comunicar com a blockchain.";
}

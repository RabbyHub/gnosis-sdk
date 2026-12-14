import { SafeTransactionDataPartial } from "@safe-global/types-kit";
import { ethers } from "ethers";
import { isLegacyVersion } from "./utils";
import axios, { Axios, AxiosAdapter } from "axios";
import { getTxServiceUrl } from "./txService";

export { GNOSIS_SUPPORT_CHAINS, HOST_MAP, getTxServiceUrl } from "./txService";

export interface SafeInfo {
  address: string;
  fallbackHandler: string;
  guard: string;
  masterCopy: string;
  modules: string[];
  nonce: string;
  owners: string[];
  threshold: number;
  version: string;
}

interface ConfirmationItem {
  owner: string;
  submissionDate: string;
  transactionHash: string | null;
  signature: string;
  signatureType: string;
}

export interface SafeTransactionItem {
  safe: string;
  to: string;
  value: string;
  data: string | null;
  operation: number;
  gasToken: string;
  safeTxGas: number;
  baseGas: number;
  gasPrice: string;
  refundReceiver: string;
  nonce: number;
  executionDate: string | null;
  submissionDate: string;
  modified: string;
  blockNumber: number | null;
  transactionHash: string | null;
  safeTxHash: string;
  executor: string | null;
  isExecuted: boolean;
  confirmations: ConfirmationItem[];
  signatures: string | null;
}

/**
 * Safe Queue Service, proxied by rabby-api at /v2/safe-tx-service.
 * Numbers are decimal strings; to, gasToken and refundReceiver are null when
 * they are not set or are the zero address.
 * https://docs.safe.global/core-api/safe-queue-service-migration
 */
export interface SafeQueuePage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SafeQueueConfirmation {
  owner: string;
  signature: string;
  signatureType: string;
  created: string;
  modified: string;
}

export interface SafeQueueTransaction {
  safeTxHash: string;
  chainId: string;
  safe: string;
  nonce: string;
  proposer: string | null;
  proposedVia: string;
  proposedBy: string | null;
  to: string | null;
  value: string;
  data: string | null;
  operation: number;
  safeTxGas: string;
  baseGas: string;
  gasPrice: string;
  gasToken: string | null;
  refundReceiver: string | null;
  failed: boolean | null;
  notes: string | null;
  originName: string | null;
  originUrl: string | null;
  txHash: string | null;
  executor: string | null;
  created: string;
  modified: string;
  confirmations: SafeQueueConfirmation[];
}

/** Numbers take integers or decimal strings; send values above 2^53 as strings. */
export interface SafeQueueTransactionCreate {
  chainId: number | string;
  safe: string;
  to: string | null;
  value: string;
  data: string | null;
  operation: number;
  safeTxGas: number | string;
  baseGas: number | string;
  gasPrice: number | string;
  gasToken: string | null;
  refundReceiver: string | null;
  nonce: number | string;
  signatures: string[];
  originName?: string | null;
  originUrl?: string | null;
  notes?: string | null;
}

export interface SafeQueueMessage {
  messageHash: string;
  chainId: string;
  safe: string;
  message: string | Record<string, any>;
  proposer: string;
  proposedVia: string;
  proposedBy: string | null;
  confirmations: SafeQueueConfirmation[];
  preparedSignature: string | null;
  preparedSignatureEip1271: string | null;
  originName: string | null;
  originUrl: string | null;
  created: string;
  modified: string;
}

export interface SafeQueueMessageCreate {
  chainId: number | string;
  message: string | Record<string, any>;
  signatures: string[];
  originName?: string | null;
  originUrl?: string | null;
}

export type SafeOpenApiService = {
  getSafePendingTransactions?: (params: {
    txServiceUrl: string;
    safeAddress: string;
    nonce: number;
  }) => Promise<{ results: SafeTransactionItem[] }>;
  postSafeTransactions?: (params: {
    txServiceUrl: string;
    safeAddress: string;
    data: Record<string, any>;
  }) => Promise<void>;
  getSafeInfo?: (params: {
    txServiceUrl: string;
    safeAddress: string;
  }) => Promise<SafeInfo>;
  confirmSafeTransaction?: (params: {
    txServiceUrl: string;
    safeTransactionHash: string;
    data: Record<string, any>;
  }) => Promise<void>;
  getSafeTxGas?: (params: {
    txServiceUrl: string;
    safeAddress: string;
    safeTxData: {
      to: string;
      value?: string;
      data?: string | null;
      operation?: number;
    };
  }) => Promise<string | undefined>;
  getSafeMessages?: (params: {
    txServiceUrl: string;
    safeAddress: string;
    options?: Record<string, any>;
  }) => Promise<{ results: any[] }>;
  addSafeMessage?: (params: {
    txServiceUrl: string;
    safeAddress: string;
    data: {
      message: string | Record<string, any>;
      signature: string;
      safeAppId?: number;
    };
  }) => Promise<void>;
  getSafeMessage?: (params: {
    txServiceUrl: string;
    messageHash: string;
  }) => Promise<any>;
  addSafeMessageSignature?: (params: {
    txServiceUrl: string;
    messageHash: string;
    signature: string;
  }) => Promise<void>;

  // Safe Queue Service. When the service provides these, pending
  // transactions, signatures and messages go to the Queue Service instead of
  // the Transaction Service, whose endpoints for them shut down on 2027-01-19.
  getSafeQueuePendingTransactions?: (params: {
    safeAddress: string;
    chainIds: Array<string | number>;
    limit?: number;
    offset?: number;
  }) => Promise<SafeQueuePage<SafeQueueTransaction>>;
  proposeSafeQueueTransaction?: (params: {
    data: SafeQueueTransactionCreate;
  }) => Promise<SafeQueueTransaction>;
  addSafeQueueTransactionSignatures?: (params: {
    safeTxHash: string;
    signatures: string[];
  }) => Promise<SafeQueueConfirmation[]>;
  getSafeQueueMessages?: (params: {
    safeAddress: string;
    chainId?: string | number;
    limit?: number;
    offset?: number;
  }) => Promise<SafeQueuePage<SafeQueueMessage>>;
  addSafeQueueMessage?: (params: {
    safeAddress: string;
    data: SafeQueueMessageCreate;
  }) => Promise<SafeQueueMessage>;
  getSafeQueueMessage?: (params: {
    messageHash: string;
  }) => Promise<SafeQueueMessage>;
  addSafeQueueMessageSignatures?: (params: {
    messageHash: string;
    signatures: string[];
  }) => Promise<SafeQueueConfirmation[]>;
};

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
// Same page size as the Transaction Service default; the Queue Service
// defaults to 50 and accepts up to 100.
const SAFE_QUEUE_PAGE_LIMIT = 100;

/**
 * Map a Queue Service transaction to the Transaction Service shape the
 * wallets read: null addresses back to the zero address (the safeTxHash is
 * computed with it), created to submissionDate, txHash to transactionHash,
 * and nonce, safeTxGas and baseGas back to numbers.
 */
export const toSafeTransactionItem = (
  tx: SafeQueueTransaction,
): SafeTransactionItem => ({
  safe: tx.safe,
  to: tx.to ?? ZERO_ADDRESS,
  value: tx.value,
  data: tx.data,
  operation: tx.operation,
  gasToken: tx.gasToken ?? ZERO_ADDRESS,
  safeTxGas: Number(tx.safeTxGas),
  baseGas: Number(tx.baseGas),
  gasPrice: tx.gasPrice,
  refundReceiver: tx.refundReceiver ?? ZERO_ADDRESS,
  nonce: Number(tx.nonce),
  executionDate: null,
  submissionDate: tx.created,
  modified: tx.modified,
  blockNumber: null,
  transactionHash: tx.txHash,
  safeTxHash: tx.safeTxHash,
  executor: tx.executor,
  isExecuted: tx.txHash !== null,
  confirmations: tx.confirmations.map((confirmation) => ({
    owner: confirmation.owner,
    submissionDate: confirmation.created,
    transactionHash: null,
    signature: confirmation.signature,
    signatureType: confirmation.signatureType,
  })),
  signatures: null,
});

// The Queue Service rejects hex strings for numbers.
const toDecimalString = (value: ethers.BigNumberish) =>
  ethers.BigNumber.from(value).toString();

export default class RequestProvider {
  prefix: string;
  networkId: string;
  request: Axios;
  openapiService?: SafeOpenApiService;
  shouldUseOpenapiService: boolean;

  constructor({
    networkId,
    adapter,
    openapiService,
  }: {
    networkId: string;
    adapter?: AxiosAdapter;
    openapiService?: SafeOpenApiService;
  }) {
    const txServiceUrl = getTxServiceUrl(networkId);
    if (!txServiceUrl) {
      throw new Error("Wrong networkId");
    }

    this.prefix = txServiceUrl;
    this.networkId = networkId;
    this.openapiService = openapiService;
    this.shouldUseOpenapiService = !/^https?:\/\//i.test(this.prefix);

    this.request = axios.create({
      baseURL: this.prefix,
      adapter,
    });

    this.request.interceptors.response.use((response) => {
      return response.data;
    });
  }

  /**
   * The Queue Service methods of the injected openapiService. Chains with a
   * self-hosted Transaction Service (a full URL in HOST_MAP) keep its API.
   */
  private get queueService(): SafeOpenApiService | undefined {
    return this.shouldUseOpenapiService ? this.openapiService : undefined;
  }

  async getPendingTransactions(
    safeAddress: string,
    nonce: number,
  ): Promise<{ results: SafeTransactionItem[] }> {
    const checksumAddress = ethers.utils.getAddress(safeAddress);
    const queueService = this.queueService;
    if (queueService?.getSafeQueuePendingTransactions) {
      // Already limited to pending transactions with a nonce at or above the
      // Safe's current nonce; the filter keeps the nonce__gte contract.
      const { results } = await queueService.getSafeQueuePendingTransactions({
        safeAddress: checksumAddress,
        chainIds: [this.networkId],
        limit: SAFE_QUEUE_PAGE_LIMIT,
      });
      return {
        results: results
          .map(toSafeTransactionItem)
          .filter((item) => item.nonce >= nonce),
      };
    }

    if (
      this.shouldUseOpenapiService &&
      this.openapiService?.getSafePendingTransactions
    ) {
      return this.openapiService.getSafePendingTransactions({
        txServiceUrl: this.prefix,
        safeAddress: checksumAddress,
        nonce,
      });
    }

    return this.request.get(
      `/v1/safes/${checksumAddress}/multisig-transactions/`,
      {
        params: {
          executed: false,
          nonce__gte: nonce,
        },
      },
    );
  }

  async postTransactions(
    safeAddres: string,
    data: Record<string, any>,
  ): Promise<void> {
    const checksumAddress = ethers.utils.getAddress(safeAddres);
    const queueService = this.queueService;
    if (queueService?.proposeSafeQueueTransaction) {
      // The Queue Service computes the safeTxHash and the proposer from the
      // signatures, so contractTransactionHash and sender are not sent.
      await queueService.proposeSafeQueueTransaction({
        data: {
          chainId: this.networkId,
          safe: checksumAddress,
          to: data.to,
          value: toDecimalString(data.value),
          data: data.data,
          operation: data.operation,
          safeTxGas: toDecimalString(data.safeTxGas),
          baseGas: toDecimalString(data.baseGas),
          gasPrice: toDecimalString(data.gasPrice),
          gasToken: data.gasToken,
          refundReceiver: data.refundReceiver,
          nonce: toDecimalString(data.nonce),
          signatures: [data.signature],
        },
      });
      return;
    }

    if (
      this.shouldUseOpenapiService &&
      this.openapiService?.postSafeTransactions
    ) {
      return this.openapiService.postSafeTransactions({
        txServiceUrl: this.prefix,
        safeAddress: checksumAddress,
        data,
      });
    }

    return this.request.post(
      `/v1/safes/${checksumAddress}/multisig-transactions/`,
      data,
    );
  }

  getSafeInfo(safeAddress: string): Promise<SafeInfo> {
    const checksumAddress = ethers.utils.getAddress(safeAddress);
    if (this.shouldUseOpenapiService && this.openapiService?.getSafeInfo) {
      return this.openapiService.getSafeInfo({
        txServiceUrl: this.prefix,
        safeAddress: checksumAddress,
      });
    }

    return this.request.get(`/v1/safes/${checksumAddress}/`);
  }

  async confirmTransaction(
    safeTransactionHash: string,
    data: Record<string, any>,
  ): Promise<void> {
    const queueService = this.queueService;
    if (queueService?.addSafeQueueTransactionSignatures) {
      await queueService.addSafeQueueTransactionSignatures({
        safeTxHash: safeTransactionHash,
        signatures: [data.signature],
      });
      return;
    }

    if (
      this.shouldUseOpenapiService &&
      this.openapiService?.confirmSafeTransaction
    ) {
      return this.openapiService.confirmSafeTransaction({
        txServiceUrl: this.prefix,
        safeTransactionHash,
        data,
      });
    }

    return this.request.post(
      `/v1/multisig-transactions/${safeTransactionHash}/confirmations/`,
      data,
    );
  }

  // https://github.com/safe-global/safe-wallet-web/blob/dev/src/services/tx/tx-sender/recommendedNonce.ts#L24
  async getSafeTxGas(
    safeAddress: string,
    safeVersion: string,
    safeTxData: SafeTransactionDataPartial,
  ): Promise<string | undefined> {
    const isSafeTxGasRequired = isLegacyVersion(safeVersion);

    // For 1.3.0+ Safes safeTxGas is not required
    if (!isSafeTxGasRequired) return "0";

    const address = ethers.utils.getAddress(safeAddress);

    if (this.shouldUseOpenapiService && this.openapiService?.getSafeTxGas) {
      return this.openapiService.getSafeTxGas({
        txServiceUrl: this.prefix,
        safeAddress: address,
        safeTxData: {
          to: ethers.utils.getAddress(safeTxData.to),
          value: safeTxData.value || "0",
          data: safeTxData.data,
          operation: safeTxData.operation,
        },
      });
    }

    try {
      const estimation: { safeTxGas: string } = await this.request.post(
        `/v1/safes/${address}/multisig-transactions/estimations/`,
        {
          to: ethers.utils.getAddress(safeTxData.to),
          value: safeTxData.value || "0",
          data: safeTxData.data,
          operation: safeTxData.operation,
        },
      );
      return estimation.safeTxGas;
    } catch (e) {
      console.error(e);
    }
  }

  getMessages(
    safeAddress: string,
    options?: Record<string, any>,
  ): Promise<{ results: any[] }> {
    const checksumAddress = ethers.utils.getAddress(safeAddress);
    const queueService = this.queueService;
    if (queueService?.getSafeQueueMessages) {
      // Without chainId the Queue Service lists the messages of every chain.
      return queueService.getSafeQueueMessages({
        safeAddress: checksumAddress,
        chainId: this.networkId,
        limit: options?.limit ?? SAFE_QUEUE_PAGE_LIMIT,
        offset: options?.offset,
      });
    }

    if (this.shouldUseOpenapiService && this.openapiService?.getSafeMessages) {
      return this.openapiService.getSafeMessages({
        txServiceUrl: this.prefix,
        safeAddress: checksumAddress,
        options,
      });
    }

    return this.request.get(`/v1/safes/${checksumAddress}/messages/`, {
      params: options,
    });
  }

  async addMessage(
    safeAddress: string,
    data: {
      message: string | Record<string, any>;
      signature: string;
      safeAppId?: number;
    },
  ): Promise<void> {
    const checksumAddress = ethers.utils.getAddress(safeAddress);
    const queueService = this.queueService;
    if (queueService?.addSafeQueueMessage) {
      // Messages have no safeAppId in the Queue Service.
      await queueService.addSafeQueueMessage({
        safeAddress: checksumAddress,
        data: {
          chainId: this.networkId,
          message: data.message,
          signatures: [data.signature],
        },
      });
      return;
    }

    if (this.shouldUseOpenapiService && this.openapiService?.addSafeMessage) {
      return this.openapiService.addSafeMessage({
        txServiceUrl: this.prefix,
        safeAddress: checksumAddress,
        data,
      });
    }

    return this.request.post(`/v1/safes/${checksumAddress}/messages/`, data);
  }

  getMessage(messageHash: string): Promise<any> {
    const queueService = this.queueService;
    if (queueService?.getSafeQueueMessage) {
      return queueService.getSafeQueueMessage({ messageHash });
    }

    if (this.shouldUseOpenapiService && this.openapiService?.getSafeMessage) {
      return this.openapiService.getSafeMessage({
        txServiceUrl: this.prefix,
        messageHash,
      });
    }

    return this.request.get(`/v1/messages/${messageHash}/`);
  }

  async addMessageSignature(
    messageHash: string,
    signature: string,
  ): Promise<void> {
    const queueService = this.queueService;
    if (queueService?.addSafeQueueMessageSignatures) {
      await queueService.addSafeQueueMessageSignatures({
        messageHash,
        signatures: [signature],
      });
      return;
    }

    if (
      this.shouldUseOpenapiService &&
      this.openapiService?.addSafeMessageSignature
    ) {
      return this.openapiService.addSafeMessageSignature({
        txServiceUrl: this.prefix,
        messageHash,
        signature,
      });
    }

    return this.request.post(`/v1/messages/${messageHash}/signatures/`, {
      signature,
    });
  }
}

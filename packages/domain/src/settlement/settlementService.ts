import { sortMyTransfersFirst } from './helper';
import type { SettlementService, SettlementServiceParams } from './types';

/**
 * Open and closed months of my groups, and the payments that settle them. The server
 * closes the months and computes every amount: nothing is computed again here.
 */
export const createSettlementService = (params: SettlementServiceParams): SettlementService => {
  const settlementRepository = params.settlementRepository;

  const listOpenMonths: SettlementService['listOpenMonths'] = () =>
    settlementRepository.listOpenMonths();

  const listClosedMonths: SettlementService['listClosedMonths'] = () =>
    settlementRepository.listClosedMonths().map((closedMonths) =>
      closedMonths.map((closedMonth) => ({
        ...closedMonth,
        transfers: sortMyTransfersFirst(closedMonth.transfers),
      })),
    );

  const listPastMonths: SettlementService['listPastMonths'] = (groupId) =>
    settlementRepository.listPastMonths(groupId).map((pastMonths) =>
      pastMonths.map((pastMonth) => ({
        ...pastMonth,
        transfers: sortMyTransfersFirst(pastMonth.transfers),
      })),
    );

  const getMonthTrips: SettlementService['getMonthTrips'] = (groupId, month) =>
    settlementRepository.getMonthTrips(groupId, month);

  const declarePayment: SettlementService['declarePayment'] = (transferId) =>
    settlementRepository.declarePayment(transferId);

  const cancelPayment: SettlementService['cancelPayment'] = (transferId) =>
    settlementRepository.cancelPayment(transferId);

  const confirmPayment: SettlementService['confirmPayment'] = (transferId) =>
    settlementRepository.confirmPayment(transferId);

  const refusePayment: SettlementService['refusePayment'] = (transferId) =>
    settlementRepository.refusePayment(transferId);

  return {
    listOpenMonths,
    listClosedMonths,
    listPastMonths,
    getMonthTrips,
    declarePayment,
    cancelPayment,
    confirmPayment,
    refusePayment,
  };
};

import Dexie, { type EntityTable } from 'dexie';
import type {
  CreditCard,
  EarnRate,
  Benefit,
  TransferPartner,
  CardTransfer,
  TransferBonus,
  UserCard,
  PointValuation,
  AppSetting,
} from './types';

const db = new Dexie('CardTrackerDB') as Dexie & {
  cards: EntityTable<CreditCard, 'id'>;
  earnRates: EntityTable<EarnRate, 'id'>;
  benefits: EntityTable<Benefit, 'id'>;
  transferPartners: EntityTable<TransferPartner, 'id'>;
  cardTransfers: EntityTable<CardTransfer, 'id'>;
  transferBonuses: EntityTable<TransferBonus, 'id'>;
  userCards: EntityTable<UserCard, 'id'>;
  pointValuations: EntityTable<PointValuation, 'currency'>;
  appSettings: EntityTable<AppSetting, 'key'>;
};

db.version(1).stores({
  cards: 'id, issuer, pointsCurrency',
  earnRates: 'id, cardId, category',
  benefits: 'id, cardId, type',
  transferPartners: 'id, type, alliance',
  cardTransfers: 'id, cardId, partnerId, pointsCurrency',
  transferBonuses: 'id, cardId, partnerId, isActive',
  userCards: 'id, cardId, isActive',
});

db.version(2).stores({
  cards: 'id, issuer, pointsCurrency',
  earnRates: 'id, cardId, category',
  benefits: 'id, cardId, type',
  transferPartners: 'id, type, alliance',
  cardTransfers: 'id, cardId, partnerId, pointsCurrency',
  transferBonuses: 'id, cardId, partnerId, isActive',
  userCards: 'id, cardId, isActive',
  pointValuations: 'currency',
  appSettings: 'key',
});

export { db };

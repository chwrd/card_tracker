import Dexie, { type EntityTable } from 'dexie';
import { BACKUP_SCHEMA_VERSION } from './backup-validation';
import type {
  CreditCard,
  EarnRate,
  Benefit,
  TransferPartner,
  TransferEcosystem,
  EcosystemTransfer,
  CardTransfer,
  TransferBonus,
  UserCard,
  PointValuation,
  AppSetting,
} from './types';

const db = new Dexie('HowCardDB') as Dexie & {
  cards: EntityTable<CreditCard, 'id'>;
  earnRates: EntityTable<EarnRate, 'id'>;
  benefits: EntityTable<Benefit, 'id'>;
  transferPartners: EntityTable<TransferPartner, 'id'>;
  transferEcosystems: EntityTable<TransferEcosystem, 'id'>;
  ecosystemTransfers: EntityTable<EcosystemTransfer, 'id'>;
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

db.version(3).stores({
  cards: 'id, issuer, pointsCurrency',
  earnRates: 'id, cardId, category',
  benefits: 'id, cardId, type',
  transferPartners: 'id, type, alliance',
  transferEcosystems: 'id, pointsCurrency, category',
  ecosystemTransfers: 'id, ecosystemId, partnerId',
  cardTransfers: 'id, cardId, partnerId, pointsCurrency',
  transferBonuses: 'id, cardId, partnerId, isActive',
  userCards: 'id, cardId, isActive',
  pointValuations: 'currency',
  appSettings: 'key',
});

export const HOWCARD_DB_SCHEMA_VERSION = 3;

export { db, BACKUP_SCHEMA_VERSION };

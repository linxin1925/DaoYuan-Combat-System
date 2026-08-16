import { fixedSects } from './fixed-sects.mjs';
import { fixedFactions } from './fixed-factions.mjs';

export const fixedOrganizations = [
  ...fixedSects.map(sect => ({ ...sect, organizationType: '宗门' })),
  ...fixedFactions,
];

export const fixedOrganizationByName = new Map(
  fixedOrganizations.map(organization => [organization.name, organization]),
);

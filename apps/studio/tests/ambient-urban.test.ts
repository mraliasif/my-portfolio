import { AMBIENT } from '../src/ambient/catalog.ts';
import { checkAmbient } from './ambient-checks.ts';

checkAmbient(AMBIENT.filter((a) => a.group === 'Urban & Atmospheric').map((a) => a.id));

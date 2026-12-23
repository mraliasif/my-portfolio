import { AMBIENT } from '../src/ambient/catalog.ts';
import { checkAmbient } from './ambient-checks.ts';

checkAmbient(AMBIENT.filter((a) => a.group === 'Nature & Weather').map((a) => a.id));

import { read } from '@/app/api/v1/pos';
import { readShift } from '@/modules/shifts/service';

export function GET() { return read(readShift); }

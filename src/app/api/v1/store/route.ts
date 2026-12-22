import { read } from '@/app/api/v1/pos';
import { readStore } from '@/modules/store/service';

export function GET() { return read(readStore); }

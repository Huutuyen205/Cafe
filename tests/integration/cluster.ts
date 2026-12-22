import { startCluster } from '../../scripts/local-postgres';

export default async function setup() {
  const cluster = await startCluster(true);
  process.env.CAFE_TEMPLATE = cluster.connectionString;
  return cluster.stop;
}

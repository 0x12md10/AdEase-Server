import cron from 'node-cron';
import { syncAdStatusJob } from './syncAdStatus.job.js';

export const startCronJobs = () => {
  // Sync ad analytics every 6 hours
  cron.schedule('0 */6 * * *', syncAdStatusJob);
  console.log('[CRON] Jobs scheduled.');
};

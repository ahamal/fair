/* Runs a list of jobs across the computer's processor cores. */
'use strict';
const { Worker } = require('worker_threads');
const os = require('os');
module.exports = function pool(file, jobs, size = Math.max(1, os.cpus().length - 1)) {
  return new Promise((resolve, reject) => {
    const out = new Array(jobs.length); let next = 0, done = 0;
    if (!jobs.length) return resolve(out);
    const start = () => {
      const w = new Worker(file, { workerData: { pool: true } });
      const give = () => { if (next < jobs.length) { w.n = next++; w.postMessage(jobs[w.n]); } else w.terminate(); };
      w.on('message', (r) => { out[w.n] = r; if (++done === jobs.length) { w.terminate(); resolve(out); } else give(); });
      w.on('error', reject);
      give();
    };
    for (let i = 0; i < Math.min(size, jobs.length); i++) start();
  });
};

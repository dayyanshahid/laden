/**
 * Process entry point for the Clinical Lead Generator.
 *
 *   node server.js                      -> start the web dashboard (what Hostinger runs)
 *   node server.js --cli [options]      -> one-off lead export to .xlsx / .csv
 *
 * The Express app itself lives in app.js. This file always starts something
 * when it is executed, so it works no matter how the host launches it.
 */

import fs from 'fs';

import { app } from './app.js';
import { isAuthEnabled } from './auth.js';
import { searchLeadsForSpecialty } from './nppesClient.js';
import { enrichLeadBatch } from './aiEnricher.js';
import { generateExcelBuffer, generateCsvBuffer } from './exporter.js';

/**
 * CLI mode runner
 */
async function runCliMode(state, specialty, limit, outputFile, enrich) {
  console.log(`[*] Searching NPPES for ${specialty} in ${state} (limit=${limit})...`);
  let leads = await searchLeadsForSpecialty(state, specialty, limit);
  console.log(`[+] Found ${leads.length} leads.`);

  if (enrich && leads.length > 0) {
    console.log('[*] Generating calling scripts with OpenAI...');
    leads = await enrichLeadBatch(leads);
  }

  if (outputFile.endsWith('.xlsx')) {
    const buffer = await generateExcelBuffer(leads);
    fs.writeFileSync(outputFile, buffer);
    console.log(`[✓] Saved Excel leads to ${outputFile}`);
  } else {
    const buffer = generateCsvBuffer(leads);
    fs.writeFileSync(outputFile, buffer);
    console.log(`[✓] Saved CSV leads to ${outputFile}`);
  }
}

const args = process.argv.slice(2);

if (args.includes('--cli')) {
  const getArg = (flag, def) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : def;
  };
  const state = getArg('--state', 'MA');
  const specialty = getArg('--specialty', 'orthopaedic');
  const limit = parseInt(getArg('--limit', '10'), 10);
  const output = getArg('--output', 'leads.xlsx');
  const noAi = args.includes('--no-ai');

  runCliMode(state, specialty, limit, output, !noAi).catch((err) => {
    console.error('CLI run failed:', err);
    process.exit(1);
  });
} else {
  // Hosts such as Hostinger assign the port at runtime through PORT.
  const port = process.env.PORT || 8000;
  app.listen(port, (err) => {
    if (err) {
      console.error('Failed to start server:', err);
      process.exit(1);
    }
    console.log(`Clinical Lead Generator (Node.js) server running at http://localhost:${port}`);
    console.log(isAuthEnabled()
      ? 'Basic auth: enabled'
      : 'Basic auth: DISABLED (set BASIC_AUTH_USER and BASIC_AUTH_PASS before exposing this publicly)');
  });
}

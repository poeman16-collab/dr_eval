import * as fs from 'fs';
import * as path from 'path';

type NumU = number | undefined;

interface Procedure {
  cpt?: string;
  icd10?: string;
  qty?: number;
  billedAmount?: number;
  allowedAmount?: number;
  insurancePayment?: number;
  adjustment?: number;
  patientResponsibility?: number | string;
  description?: string;
}

interface Invoice {
  invoiceId?: string;
  dateOfService?: string;
  billingDate?: string;
  patientName?: string;
  patientId?: string;
  dob?: string;
  provider?: string;
  doctor?: string;
  providerNPI?: string;
  facility?: string;
  procedures?: Procedure[];
  totals?: Record<string, NumU>;
}

function toNumber(v: any): NumU {
  if (v == null) return undefined;
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  if (!s) return undefined;
  const m = s.match(/-?[0-9,]+(?:\.[0-9]+)?/);
  if (!m) return undefined;
  const n = Number(m[0].replace(/,/g, ''));
  return Number.isNaN(n) ? undefined : n;
}

function parseProcedure(text: string): Procedure {
  const proc: Procedure = {};
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const l = raw.trim();
    const m = l.match(/^([^:]+):\s*(.+)$/);
    if (!m) { if (!proc.description && l) proc.description = l; continue; }
    const key = m[1].trim().toLowerCase();
    const val = m[2].trim();
    if (key.startsWith('cpt')) proc.cpt = val.split('|')[0].trim();
    else if (key.startsWith('icd')) proc.icd10 = val.split('|')[0].trim();
    else if (key.startsWith('qty')) proc.qty = toNumber(val);
    else if (key.includes('billed')) proc.billedAmount = toNumber(val);
    else if (key.includes('allow')) proc.allowedAmount = toNumber(val);
    else if (key.includes('insurance') || key.includes('paid')) proc.insurancePayment = toNumber(val);
    else if (key.includes('adjust')) proc.adjustment = toNumber(val);
    else if (key.includes('patient')) proc.patientResponsibility = toNumber(val) ?? val;
    else proc.description = proc.description ? proc.description + ' ' + val : val;
  }
  return proc;
}

function parseInvoiceBlock(block: string): Invoice {
  const invoice: Invoice = { procedures: [], totals: {} };
  const lines = block.split(/\r?\n/);
  let i = 0;
  for (; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    if (/^Procedures[:]?$/i.test(l)) { i++; break; }
    const m = l.match(/^([^:]+):\s*(.+)$/);
    if (m) {
      const key = m[1].trim().toLowerCase(); const val = m[2].trim();
      switch (key) {
        case 'invoiceid': invoice.invoiceId = val; break;
        case 'dateofservice': invoice.dateOfService = val; break;
        case 'billingdate': invoice.billingDate = val; break;
        case 'patientname': invoice.patientName = val; break;
        case 'patientid': invoice.patientId = val; break;
        case 'dob': invoice.dob = val; break;
        case 'provider': invoice.provider = val; break;
        case 'doctor': invoice.doctor = val; break;
        case 'providernpi': invoice.providerNPI = val; break;
        case 'facility': invoice.facility = val; break;
        default: break;
      }
    }
  }

  while (i < lines.length) {
    let l = lines[i].trim();
    if (!l) { i++; continue; }
    if (/^Totals[:]?$/i.test(l)) { i++; break; }
    if (/^-/i.test(l)) {
      const procLines: string[] = [];
      procLines.push(l.replace(/^-\s*/, ''));
      i++;
      while (i < lines.length) {
        const nl = lines[i].trim();
        if (!nl) { i++; break; }
        if (/^-/i.test(nl) || /^Totals[:]?$/i.test(nl)) break;
        procLines.push(nl);
        i++;
      }
      invoice.procedures!.push(parseProcedure(procLines.join('\n')));
      continue;
    }
    i++;
  }

  for (; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    const m = l.match(/^([^:]+):\s*(.+)$/);
    if (m) invoice.totals![m[1].trim().toLowerCase()] = toNumber(m[2]);
  }

  return invoice;
}

function main() {
  const dataPath = path.join(__dirname, '..', 'data', 'sample_medical_bills.txt');
  if (!fs.existsSync(dataPath)) { console.error('input not found:', dataPath); process.exit(1); }
  const content = fs.readFileSync(dataPath, 'utf8');
  const startMarker = '===STANDARD_FORMAT_START===';
  const endMarker = '===STANDARD_FORMAT_END===';
  const s = content.indexOf(startMarker);
  const e = content.indexOf(endMarker);
  if (s < 0 || e < 0 || e <= s) { console.error('standard section markers missing'); process.exit(1); }
  const std = content.slice(s + startMarker.length, e).trim();
  const parts = std.split(/\r?\n---\r?\n/).map(p => p.trim()).filter(p => p);
  const invoices = parts.map(parseInvoiceBlock);
  const outPath = path.join(__dirname, '..', 'data', 'standardized_medical_bills.json');
  fs.writeFileSync(outPath, JSON.stringify(invoices, null, 2), 'utf8');
  console.log(`Wrote ${invoices.length} invoices to ${outPath}`);
}

main();

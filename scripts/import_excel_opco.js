const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

function formatExcelDate(val) {
  if (!val) return '';
  if (typeof val === 'number') {
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    return date.toISOString().split('T')[0];
  }
  const s = String(val).trim();
  // Check if DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const day = m[1].padStart(2, '0');
    const month = m[2].padStart(2, '0');
    const year = m[3];
    return `${year}-${month}-${day}`;
  }
  return s;
}

function parseNum(val) {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

const DB_PATH = path.join(process.cwd(), 'src', 'data', 'samko_db.json');
const RUNTIME_DB_PATH = path.join(process.cwd(), '.runtime_data', 'samko_db.json');

const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));

// Backup
fs.writeFileSync(path.join(process.cwd(), 'src', 'data', 'samko_db.backup.json'), JSON.stringify(db, null, 2), 'utf8');
console.log('Database backup created at src/data/samko_db.backup.json');

// ==========================================
// 1. CROWNE PLAZA COMPLIANCE (36 records)
// ==========================================
const complianceWb = XLSX.readFile('public/Crowne Plaza - Compliance Register.xlsx');
const complianceRows = XLSX.utils.sheet_to_json(complianceWb.Sheets[complianceWb.SheetNames[0]]);
console.log('Loaded Compliance Excel rows:', complianceRows.length);

const importedCompliance = complianceRows.map((row, idx) => {
  const numId = idx + 1;
  const id = `comp-cp-${numId}`;
  const compId = `COMP-CP-${String(numId).padStart(3, '0')}`;
  const name = String(row['Compliance Name'] || '').trim();
  const type = String(row['Type'] || 'Statutory').trim();
  const category = String(row['Category'] || 'General').trim();
  const department = String(row['Department'] || '').trim();
  const area = String(row['Area / Location'] || '').trim();
  const regulatoryAuthority = String(row['Regulatory Authority'] || '').trim();
  const issueDate = formatExcelDate(row['Issue Date']);
  const expiryDate = formatExcelDate(row['Expiry Date']);
  const responsiblePerson = String(row['Responsible Person'] || '').trim();
  const rawRisk = String(row['Risk Rating'] || 'Medium').trim().toLowerCase();
  const riskRating = rawRisk === 'critical' ? 'critical' : rawRisk === 'high' ? 'high' : rawRisk === 'low' ? 'low' : 'medium';
  
  const rawStatus = String(row['Initial Status'] || 'Compliant').trim().toLowerCase();
  let status = 'compliant';
  if (rawStatus.includes('overdue')) status = 'overdue';
  else if (rawStatus.includes('expiring')) status = 'expiring-soon';
  else if (rawStatus.includes('no date')) status = 'pending';
  else if (rawStatus.includes('compliant') || rawStatus.includes('ok')) status = 'compliant';
  else status = 'compliant';

  const notes = String(row['Notes'] || '').trim();
  const contractor = String(row['Contractor'] || '').trim();
  const frequency = String(row['Frequency'] || 'Yearly').trim();

  return {
    id,
    complianceId: compId,
    name,
    item: name,
    title: name,
    complianceName: name,
    type,
    checkType: type,
    category,
    complianceType: 'OpCo',
    section: 'OpCo',
    portal: 'opco',
    description: notes || `${name} under ${regulatoryAuthority}`,
    property: 'Crowne Plaza Kingston-south',
    hotel: 'Crowne Plaza Kingston-south',
    site: 'Crowne Plaza Kingston-south',
    hotelName: 'Crowne Plaza Kingston-south',
    hotelId: 'hotel-001',
    department,
    area,
    location: area,
    regulatoryAuthority,
    standard: regulatoryAuthority,
    authority: regulatoryAuthority,
    certificateNumber: '',
    certificateRef: '',
    issueDate,
    lastInspection: issueDate,
    lastReviewed: issueDate,
    expiryDate,
    dueDate: expiryDate,
    renewalDate: expiryDate,
    inspectionFrequency: frequency,
    frequency,
    responsiblePerson,
    assignee: responsiblePerson,
    contractor,
    status,
    riskRating,
    risk: riskRating,
    notes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
});

// Keep existing compliance that is NOT Crowne Plaza (e.g. Stanhill Court, Warren House, etc.)
const nonCpCompliance = (db.compliance || []).filter(c => {
  const prop = (c.property || c.hotel || c.site || '').toLowerCase();
  return !prop.includes('crowne plaza') && c.hotelId !== 'hotel-001' && !c.id.startsWith('comp-cp-');
});
db.compliance = [...importedCompliance, ...nonCpCompliance];
console.log('Updated Compliance total:', db.compliance.length, '(Crowne Plaza:', importedCompliance.length, ', Other:', nonCpCompliance.length, ')');

// ==========================================
// 2. CROWNE PLAZA CONTRACTS (54 records)
// ==========================================
const contractsWb = XLSX.readFile('public/Crowne Plaza - Contracts Register.xlsx');
const contractsRows = XLSX.utils.sheet_to_json(contractsWb.Sheets[contractsWb.SheetNames[0]]);
console.log('Loaded Contracts Excel rows:', contractsRows.length);

const importedContracts = contractsRows.map((row, idx) => {
  const numId = idx + 1;
  const id = `con-cp-${String(numId).padStart(3, '0')}`;
  const contractId = `CON-CP-${String(numId).padStart(3, '0')}`;
  const supplierName = String(row['Supplier Name'] || '').trim();
  const contractName = String(row['Contract Name'] || '').trim();
  const category = String(row['Contract Category'] || 'General').trim();
  const department = String(row['Department'] || '').trim();
  const contractValue = parseNum(row['Contract Value (£)']);
  const monthlyCost = parseNum(row['Monthly Cost (£)']);
  
  const rawStatus = String(row['Contract Status'] || 'Active').trim().toLowerCase();
  let status = 'active';
  if (rawStatus.includes('term')) status = 'terminated';
  else if (rawStatus.includes('incom') || rawStatus.includes('pend')) status = 'pending';
  else if (rawStatus.includes('expir')) status = 'expiring-soon';
  else status = 'active';

  const notes = String(row['Notes'] || '').trim();

  return {
    id,
    contractId,
    supplierName,
    supplier: supplierName,
    contractName,
    title: contractName,
    name: contractName,
    category,
    contractCategory: category,
    property: 'Crowne Plaza Kingston-south',
    hotel: 'Crowne Plaza Kingston-south',
    site: 'Crowne Plaza Kingston-south',
    hotelName: 'Crowne Plaza Kingston-south',
    hotelId: 'hotel-001',
    department,
    contractValue,
    value: contractValue,
    monthlyCost,
    status,
    notes,
    description: notes,
    portal: 'opco',
    startDate: '2025-11-01',
    endDate: '2026-11-24',
    renewalDate: '2026-11-24',
    noticePeriod: '30 days',
    paymentFrequency: 'Monthly',
    autoRenew: false,
    sla: 'Standard SLA',
    contractOwner: 'Marcus Webb',
    supplierContact: supplierName,
    phone: '',
    email: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
});

// Keep existing contracts (do not remove any previously working records)
const existingContracts = (db.contracts || []).filter(c => !c.id.startsWith('con-cp-'));
db.contracts = [...existingContracts, ...importedContracts];
console.log('Updated Contracts total:', db.contracts.length, '(Existing:', existingContracts.length, ', Imported CP:', importedContracts.length, ')');

// ==========================================
// 3. CROWNE PLAZA INSURANCE (6 records)
// ==========================================
const insuranceWb = XLSX.readFile('public/Crowne Plaza - Insurance Register.xlsx');
const insuranceRows = XLSX.utils.sheet_to_json(insuranceWb.Sheets[insuranceWb.SheetNames[0]]);
console.log('Loaded Insurance Excel rows:', insuranceRows.length);

const importedInsurance = insuranceRows.map((row, idx) => {
  const numId = idx + 1;
  const id = `ins-cp-${String(numId).padStart(3, '0')}`;
  const policyNumber = String(row['Policy Number'] || `POL-CP-${numId}`).trim();
  const insuranceType = String(row['Insurance Type'] || 'General Insurance').trim();
  const insuranceCompany = String(row['Insurance Company'] || '').trim();
  const broker = String(row['Broker'] || '').trim();
  const coverageAmount = parseNum(row['Coverage Amount (£)']);
  const annualPremium = parseNum(row['Annual Premium (£)']);
  const startDate = formatExcelDate(row['Start Date']);
  const expiryDate = formatExcelDate(row['Expiry Date']);

  const rawStatus = String(row['Status'] || 'Active').trim().toLowerCase();
  let status = 'active';
  if (rawStatus.includes('expir') && rawStatus.includes('soon')) status = 'expiring-soon';
  else if (rawStatus.includes('expired')) status = 'expired';
  else if (rawStatus.includes('pending')) status = 'pending-renewal';
  else status = 'active';

  const notes = String(row['Notes / Flags'] || '').trim();
  const document = String(row['Document'] || '').trim();

  return {
    id,
    policyNumber,
    policy_name: `${insuranceType} - ${insuranceCompany}`,
    'Policy Name': `${insuranceType} - ${insuranceCompany}`,
    insuranceType,
    type: insuranceType,
    coverageType: insuranceType,
    'Coverage Type': insuranceType,
    insuranceCompany,
    company: insuranceCompany,
    insurer: insuranceCompany,
    provider: insuranceCompany,
    'Insurer / Provider': insuranceCompany,
    broker,
    'Broker': broker,
    property: 'Crowne Plaza Kingston-south',
    hotel: 'Crowne Plaza Kingston-south',
    site: 'Crowne Plaza Kingston-south',
    hotelName: 'Crowne Plaza Kingston-south',
    hotelId: 'hotel-001',
    coverageAmount,
    coverage: coverageAmount,
    'Coverage (£)': coverageAmount,
    annualPremium,
    premium: annualPremium,
    'Annual Premium (£)': annualPremium,
    startDate,
    effectiveDate: startDate,
    effective_date: startDate,
    'Effective Date': startDate,
    expiryDate,
    renewalDate: expiryDate,
    'Renewal Date': expiryDate,
    status,
    Status: status,
    notes,
    'Notes / Flags': notes,
    document,
    documentName: document,
    attachmentName: document,
    responsibleManager: 'Marcus Webb',
    department: 'Executive / Finance',
    portal: 'opco',
    excessAmount: 2500,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
});

// Keep existing insurance records (do not remove any previously working records)
const existingInsurance = (db.insurance || []).filter(i => !i.id.startsWith('ins-cp-'));
db.insurance = [...existingInsurance, ...importedInsurance];
console.log('Updated Insurance total:', db.insurance.length, '(Existing:', existingInsurance.length, ', Imported CP:', importedInsurance.length, ')');

// ==========================================
// 4. CROWNE PLAZA UTILITIES (3 records)
// ==========================================
const utilitiesWb = XLSX.readFile('public/Crowne Plaza - Utilities Register.xlsx');
const utilitiesRows = XLSX.utils.sheet_to_json(utilitiesWb.Sheets[utilitiesWb.SheetNames[0]]);
console.log('Loaded Utilities Excel rows:', utilitiesRows.length);

const importedUtilities = utilitiesRows.map((row, idx) => {
  const numId = idx + 1;
  const id = `util-cp-${String(numId).padStart(3, '0')}`;
  const rawType = String(row['Utility Type'] || 'Energy').trim();
  const utilityType = rawType.toLowerCase().includes('energy') ? 'Electricity' : rawType;
  const supplier = String(row['Supplier'] || '').trim();
  const meterReference = String(row['Meter Reference / MPAN / MPRN'] || '').trim();
  const startDate = formatExcelDate(row['Contract Start']);
  const endDate = formatExcelDate(row['Contract End']);
  const annualCost = parseNum(row['Annual Cost (£)']);
  const monthlyCost = parseNum(row['Monthly Cost (£)']);
  const tariffRate = String(row['Tariff / Rate'] || '').trim();
  const phone = String(row['Supplier Phone'] || '').trim();
  const email = String(row['Supplier Email'] || '').trim();

  const rawStatus = String(row['Status'] || 'Active').trim().toLowerCase();
  let status = 'active';
  if (rawStatus.includes('expir')) status = 'expiring-soon';
  else if (rawStatus.includes('inact') || rawStatus.includes('expired')) status = 'expired';
  else status = 'active';

  const notes = String(row['Notes / Flags'] || '').trim();

  return {
    id,
    property: 'Crowne Plaza Kingston-south',
    hotel: 'Crowne Plaza Kingston-south',
    site: 'Crowne Plaza Kingston-south',
    hotelName: 'Crowne Plaza Kingston-south',
    hotelId: 'hotel-001',
    utilityType,
    type: utilityType,
    supplier,
    provider: supplier,
    accountNumber: `CP-${utilityType.substring(0, 3).toUpperCase()}-001`,
    meterReference,
    meterNumber: meterReference,
    meterNo: meterReference,
    contractStart: startDate,
    startDate,
    contractEnd: endDate,
    contractEndDate: endDate,
    expiryDate: endDate,
    annualCost,
    monthlyCost,
    tariffRate,
    rate: tariffRate,
    phone,
    supplierPhone: phone,
    email,
    supplierEmail: email,
    status,
    notes,
    flags: notes,
    portal: 'opco',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
});

// Keep existing utilities (remove old mock CP electricity util-001 if duplicate or update it)
// Let's keep existing utilities that are not util-cp-* and not util-001 if util-001 is being replaced by full EDF record
const existingUtilities = (db.utilities || []).filter(u => {
  if (u.id.startsWith('util-cp-')) return false;
  // If util-001 was old placeholder for British Gas at CP, we can keep or replace.
  // Let's keep all non-CP utilities, and keep util-001 if needed.
  return true;
});
db.utilities = [...existingUtilities, ...importedUtilities];
console.log('Updated Utilities total:', db.utilities.length, '(Existing:', existingUtilities.length, ', Imported CP:', importedUtilities.length, ')');

// Save to disk
fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
console.log('Successfully saved to', DB_PATH);

if (!fs.existsSync(path.dirname(RUNTIME_DB_PATH))) {
  fs.mkdirSync(path.dirname(RUNTIME_DB_PATH), { recursive: true });
}
fs.writeFileSync(RUNTIME_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
console.log('Successfully saved to', RUNTIME_DB_PATH);

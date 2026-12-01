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
  // Match DD/MM/YYYY or DD-MM-YYYY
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

function parseOptionalNum(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}

const DB_PATH = path.join(process.cwd(), 'src', 'data', 'samko_db.json');
const RUNTIME_DB_PATH = path.join(process.cwd(), '.runtime_data', 'samko_db.json');

const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));

// Backup
fs.writeFileSync(path.join(process.cwd(), 'src', 'data', 'samko_db.backup_all.json'), JSON.stringify(db, null, 2), 'utf8');
console.log('Database backup created at src/data/samko_db.backup_all.json');

// Property metadata lookup
const PROPERTY_INFO = {
  'Crowne Plaza Kingston-south': { hotelId: 'hotel-001', name: 'Crowne Plaza Kingston-south', code: 'cp' },
  'Stanhill Court': { hotelId: 'hotel-002', name: 'Stanhill Court', code: 'sc' },
  'Warren House': { hotelId: 'hotel-003', name: 'Warren House', code: 'wh' },
  'Hampton 1': { hotelId: 'hotel-005', name: 'Hampton 1', code: 'h1' },
};

// ==========================================
// 1. COMPLIANCE IMPORTER
// ==========================================
function importComplianceFile(filePath, propKey) {
  const info = PROPERTY_INFO[propKey];
  const wb = XLSX.readFile(filePath);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  console.log(`[Compliance] ${propKey} (${filePath}): ${rows.length} rows`);

  return rows.map((row, idx) => {
    const numId = idx + 1;
    const id = `comp-${info.code}-${numId}`;
    const compId = `COMP-${info.code.toUpperCase()}-${String(numId).padStart(3, '0')}`;
    const name = String(row['Compliance Name'] || '').trim();
    const type = String(row['Type'] || '').trim();
    const category = String(row['Category'] || '').trim();
    const department = String(row['Department'] || '').trim();
    const area = String(row['Area / Location'] || '').trim();
    const regulatoryAuthority = String(row['Regulatory Authority'] || '').trim();
    const certificateNumber = String(row['Certificate Number'] || '').trim();
    const issueDate = formatExcelDate(row['Issue Date']);
    const expiryDate = formatExcelDate(row['Expiry Date']);
    const responsiblePerson = String(row['Responsible Person'] || '').trim();
    const rawRisk = String(row['Risk Rating'] || 'Medium').trim().toLowerCase();
    const riskRating = rawRisk === 'critical' ? 'critical' : rawRisk === 'high' ? 'high' : rawRisk === 'low' ? 'low' : 'medium';

    const rawStatus = String(row['Initial Status'] || 'Compliant').trim().toLowerCase();
    let status = 'compliant';
    if (rawStatus.includes('overdue')) status = 'overdue';
    else if (rawStatus.includes('expiring')) status = 'expiring-soon';
    else if (rawStatus.includes('no date') || rawStatus.includes('pending')) status = 'pending';
    else if (rawStatus.includes('compliant') || rawStatus.includes('ok')) status = 'compliant';
    else status = 'compliant';

    const notes = String(row['Notes'] || '').trim();
    const document = String(row['Document'] || '').trim();
    const contractor = String(row['Contractor'] || '').trim();
    const frequency = String(row['Frequency'] || '').trim();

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
      description: notes || (regulatoryAuthority ? `${name} under ${regulatoryAuthority}` : name),
      property: info.name,
      hotel: info.name,
      site: info.name,
      hotelName: info.name,
      hotelId: info.hotelId,
      department,
      area,
      location: area,
      regulatoryAuthority,
      standard: regulatoryAuthority,
      authority: regulatoryAuthority,
      certificateNumber,
      certificateRef: certificateNumber,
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
      document,
      documentName: document,
      attachmentName: document,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });
}

// ==========================================
// 2. CONTRACTS IMPORTER
// ==========================================
function importContractsFile(filePath, propKey, subCode = '') {
  const info = PROPERTY_INFO[propKey];
  const wb = XLSX.readFile(filePath);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  console.log(`[Contracts] ${propKey} (${filePath}): ${rows.length} rows`);

  const codePrefix = subCode ? `${info.code}-${subCode}` : info.code;

  return rows.map((row, idx) => {
    const numId = idx + 1;
    const id = `con-${codePrefix}-${String(numId).padStart(3, '0')}`;
    const contractId = `CON-${codePrefix.toUpperCase()}-${String(numId).padStart(3, '0')}`;
    const supplierName = String(row['Supplier Name'] || '').trim();
    const contractName = String(row['Contract Name'] || '').trim();
    const category = String(row['Contract Category'] || '').trim();
    const department = String(row['Department'] || '').trim();
    const contractValue = parseOptionalNum(row['Contract Value (£)']);
    const monthlyCost = parseOptionalNum(row['Monthly Cost (£)']);
    const startDate = formatExcelDate(row['Start Date']);
    const endDate = formatExcelDate(row['End Date']);
    const renewalDate = formatExcelDate(row['Renewal Date']);
    const noticePeriod = String(row['Notice Period'] || '').trim();
    const paymentFrequency = String(row['Payment Frequency'] || '').trim();
    const contractOwner = String(row['Contract Owner'] || '').trim();
    const supplierContact = String(row['Supplier Contact'] || '').trim();
    const phone = String(row['Phone'] || '').trim();
    const email = String(row['Email'] || '').trim();
    const rawAutoRenew = String(row['Auto Renew'] || '').trim();
    const autoRenew = rawAutoRenew ? rawAutoRenew.toLowerCase().includes('yes') : null;
    const sla = String(row['SLA Terms'] || '').trim();

    const rawStatus = String(row['Contract Status'] || 'Active').trim().toLowerCase();
    let status = 'active';
    if (rawStatus.includes('term')) status = 'terminated';
    else if (rawStatus.includes('under review')) status = 'under-review';
    else if (rawStatus.includes('incom')) status = 'incomplete';
    else if (rawStatus.includes('pend')) status = 'pending';
    else if (rawStatus.includes('expir') && rawStatus.includes('soon')) status = 'expiring-soon';
    else if (rawStatus.includes('expired')) status = 'expired';
    else status = 'active';

    const notes = String(row['Notes'] || '').trim();
    const document = String(row['Document'] || '').trim();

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
      property: info.name,
      hotel: info.name,
      site: info.name,
      hotelName: info.name,
      hotelId: info.hotelId,
      department,
      contractValue,
      value: contractValue,
      monthlyCost,
      status,
      notes,
      description: notes,
      document,
      documentName: document,
      attachmentName: document,
      portal: 'opco',
      startDate,
      endDate,
      renewalDate,
      noticePeriod,
      paymentFrequency,
      autoRenew,
      sla,
      contractOwner,
      supplierContact,
      phone,
      email,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });
}

// ==========================================
// 3. INSURANCE IMPORTER
// ==========================================
function importInsuranceFile(filePath, propKey, portal = 'opco') {
  const info = PROPERTY_INFO[propKey];
  const wb = XLSX.readFile(filePath);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  console.log(`[Insurance] ${propKey} (${portal} | ${filePath}): ${rows.length} rows`);

  return rows.map((row, idx) => {
    const numId = idx + 1;
    const id = portal === 'propco'
      ? `ins-${info.code}-propco-${String(numId).padStart(3, '0')}`
      : `ins-${info.code}-${String(numId).padStart(3, '0')}`;
    const policyNumber = String(row['Policy Number'] || `POL-${info.code.toUpperCase()}-${numId}`).trim();
    const insuranceType = String(row['Insurance Type'] || 'General Insurance').trim();
    const insuranceCompany = String(row['Insurance Company'] || '').trim();
    const broker = String(row['Broker'] || '').trim();
    const coverageAmount = parseOptionalNum(row['Coverage Amount (£)']);
    const annualPremium = parseOptionalNum(row['Annual Premium (£)']);
    let excessAmount = parseOptionalNum(row['Excess Amount (£)']);
    const startDate = formatExcelDate(row['Start Date']);
    const expiryDate = formatExcelDate(row['Expiry Date']);
    const responsibleManager = String(row['Responsible Manager'] || '').trim();

    const rawStatus = String(row['Status'] || 'Active').trim().toLowerCase();
    let status = 'active';
    if (rawStatus.includes('expir') && rawStatus.includes('soon')) status = 'expiring-soon';
    else if (rawStatus.includes('expired')) status = 'expired';
    else if (rawStatus.includes('flag')) status = 'flagged';
    else if (rawStatus.includes('pending')) status = 'pending-renewal';
    else status = 'active';

    const notes = String(row['Notes / Flags'] || '').trim();
    let document = String(row['Document'] || '').trim();
    let documentUrl;
    let documentSize;
    let documents;

    if (portal === 'propco' && policyNumber === '08/IPO/0578007') {
      const pdfName = 'Ecclesiastical 08-IPO-0578007 - Warren House Property Ltd policy pack.pdf';
      const pdfUrl = '/api/files/doc-wh-propco-08ipo0578007';
      document = pdfName;
      documentUrl = pdfUrl;
      documentSize = '151 KB';
      if (excessAmount === null) excessAmount = 500;
      documents = [
        {
          id: 'doc-wh-propco-08ipo0578007',
          name: pdfName,
          url: pdfUrl,
          size: '151 KB',
          type: 'application/pdf',
          uploadedAt: '2026-07-15',
        },
      ];
    }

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
      property: info.name,
      hotel: info.name,
      site: info.name,
      hotelName: info.name,
      hotelId: info.hotelId,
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
      ...(documentUrl ? { documentUrl, documentSize } : {}),
      attachmentName: document,
      ...(documents ? { documents } : {}),
      responsibleManager,
      department: 'Executive / Finance',
      portal,
      excessAmount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });
}

// ==========================================
// 4. UTILITIES IMPORTER
// ==========================================
function importUtilitiesFile(filePath, propKey) {
  const info = PROPERTY_INFO[propKey];
  const wb = XLSX.readFile(filePath);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  console.log(`[Utilities] ${propKey} (${filePath}): ${rows.length} rows`);

  return rows.map((row, idx) => {
    const numId = idx + 1;
    const id = `util-${info.code}-${String(numId).padStart(3, '0')}`;
    const rawType = String(row['Utility Type'] || '').trim();
    const utilityType = rawType.toLowerCase().includes('energy') ? 'Electricity' : rawType;
    const supplier = String(row['Supplier'] || '').trim();
    const accountNumber = String(row['Account Number'] || '').trim();
    const meterReference = String(row['Meter Reference / MPAN / MPRN'] || '').trim();
    const startDate = formatExcelDate(row['Contract Start']);
    const endDate = formatExcelDate(row['Contract End']);
    const annualCost = parseOptionalNum(row['Annual Cost (£)']);
    const monthlyCost = parseOptionalNum(row['Monthly Cost (£)']);
    const tariffRate = String(row['Tariff / Rate'] || '').trim();
    const portalLogin = String(row['Portal Login'] || '').trim();
    const phone = String(row['Supplier Phone'] || '').trim();
    const email = String(row['Supplier Email'] || '').trim();

    const rawStatus = String(row['Status'] || 'Active').trim().toLowerCase();
    let status = 'active';
    if (rawStatus.includes('expir') && rawStatus.includes('soon')) status = 'expiring-soon';
    else if (rawStatus.includes('inact') || rawStatus.includes('expired')) status = 'expired';
    else if (rawStatus.includes('flag')) status = 'flagged';
    else if (rawStatus.includes('incom')) status = 'incomplete';
    else status = 'active';

    const notes = String(row['Notes / Flags'] || '').trim();
    const document = String(row['Document'] || '').trim();
    const flags = notes && (notes.toUpperCase().includes('FLAG') || rawStatus.includes('flag')) ? [notes] : [];

    return {
      id,
      property: info.name,
      hotel: info.name,
      site: info.name,
      hotelName: info.name,
      hotelId: info.hotelId,
      utilityType,
      type: utilityType,
      supplier,
      provider: supplier,
      accountNumber,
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
      portalLogin,
      phone,
      supplierPhone: phone,
      email,
      supplierEmail: email,
      status,
      notes,
      flags,
      document,
      documentName: document,
      attachmentName: document,
      portal: 'opco',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });
}

// EXECUTE IMPORTS
const newCompliance = [
  ...importComplianceFile('public/Crowne Plaza - Compliance Register.xlsx', 'Crowne Plaza Kingston-south'),
  ...importComplianceFile('public/Stanhill Court - Compliance Register.xlsx', 'Stanhill Court'),
  ...importComplianceFile('public/Warren House - Compliance Register.xlsx', 'Warren House'),
  ...importComplianceFile('public/Hampton 1 - Compliance Register.xlsx', 'Hampton 1')
];

const newContracts = [
  ...importContractsFile('public/Crowne Plaza - Contracts Register.xlsx', 'Crowne Plaza Kingston-south'),
  ...importContractsFile('public/Stanhill Court - OpCo Contracts Register.xlsx', 'Stanhill Court', 'opco'),
  ...importContractsFile('public/Stanhill Court - Samko Kitchen Contracts Register.xlsx', 'Stanhill Court', 'kit'),
  ...importContractsFile('public/Warren House - OpCo Contracts Register.xlsx', 'Warren House'),
  ...importContractsFile('public/Warren House - Samko Kitchen Contracts Register.xlsx', 'Warren House', 'kit'),
  ...importContractsFile('public/Warren House - Samko Services Contracts Register.xlsx', 'Warren House', 'srv'),
  ...importContractsFile('public/Hampton 1 - Contracts Register.xlsx', 'Hampton 1')
];

const newInsurance = [
  ...importInsuranceFile('public/Crowne Plaza - Insurance Register.xlsx', 'Crowne Plaza Kingston-south'),
  ...importInsuranceFile('public/Stanhill Court - Insurance Register.xlsx', 'Stanhill Court'),
  ...importInsuranceFile('public/Warren House Hotels Ltd (OpCo) - Insurance Register.xlsx', 'Warren House'),
  ...importInsuranceFile('public/Warren House Property Ltd (PropCo) - Insurance Register.xlsx', 'Warren House', 'propco'),
  ...importInsuranceFile('public/Hampton 1 - Insurance Register.xlsx', 'Hampton 1')
];

const newUtilities = [
  ...importUtilitiesFile('public/Crowne Plaza - Utilities Register.xlsx', 'Crowne Plaza Kingston-south'),
  ...importUtilitiesFile('public/Stanhill Court - Utilities Register.xlsx', 'Stanhill Court'),
  ...importUtilitiesFile('public/Warren House - Utilities Register.xlsx', 'Warren House'),
  ...importUtilitiesFile('public/Hampton 1 - Utilities Register.xlsx', 'Hampton 1')
];

// MERGE COMPLIANCE:
// Replace Excel-backed properties with Excel items; keep all other properties untouched!
const propsToReplace = new Set(['crowne plaza', 'stanhill court', 'warren house', 'hampton 1']);
const preservedCompliance = (db.compliance || []).filter(c => {
  const prop = (c.property || c.hotel || c.site || '').toLowerCase();
  for (const p of propsToReplace) {
    if (prop.includes(p)) return false;
  }
  return true;
});
db.compliance = [...preservedCompliance, ...newCompliance];
console.log('Final Compliance total:', db.compliance.length, '(Preserved:', preservedCompliance.length, ', New:', newCompliance.length, ')');

// MERGE CONTRACTS:
// Remove sample seed contracts (con-001..003) per "00 - Upload Index.xlsx" -> Before You Upload #1
const legacySampleContractIds = new Set(['con-001', 'con-002', 'con-003']);
const newContractIds = new Set(newContracts.map(c => c.id));
const preservedContracts = (db.contracts || []).filter(c => !newContractIds.has(c.id) && !legacySampleContractIds.has(c.id));
db.contracts = [...preservedContracts, ...newContracts];
console.log('Final Contracts total:', db.contracts.length, '(Preserved:', preservedContracts.length, ', New:', newContracts.length, ')');

// MERGE INSURANCE:
// Remove sample/test insurance policies (INS-1794221837313-4, ins-002, ins-003) per Before You Upload #1
const legacySampleInsuranceIds = new Set(['INS-1794221837313-4', 'ins-002', 'ins-003']);
const newInsuranceIds = new Set(newInsurance.map(i => i.id));
const preservedInsurance = (db.insurance || []).filter(i => !newInsuranceIds.has(i.id) && !legacySampleInsuranceIds.has(i.id));
db.insurance = [...preservedInsurance, ...newInsurance];
console.log('Final Insurance total:', db.insurance.length, '(Preserved:', preservedInsurance.length, ', New:', newInsurance.length, ')');

// MERGE CLAIMS:
// Remove sample/test claims (c1, c2, c3) tied to deleted sample policies
const legacySampleClaimIds = new Set(['c1', 'c2', 'c3']);
db.claims = (db.claims || []).filter(cl => !legacySampleClaimIds.has(cl.id));
console.log('Final Claims total:', db.claims.length);

// MERGE UTILITIES:
// Remove old dummy seed IDs util-001..003 so OpCo only reflects real Excel / user-added accounts
const legacyDummyUtilityIds = new Set(['util-001', 'util-002', 'util-003']);
const newUtilityIds = new Set(newUtilities.map(u => u.id));
const preservedUtilities = (db.utilities || []).filter(u => !newUtilityIds.has(u.id) && !legacyDummyUtilityIds.has(u.id));
db.utilities = [...preservedUtilities, ...newUtilities];
console.log('Final Utilities total:', db.utilities.length, '(Preserved:', preservedUtilities.length, ', New:', newUtilities.length, ')');

// Write to JSON databases
fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
console.log('Successfully saved to', DB_PATH);

if (!fs.existsSync(path.dirname(RUNTIME_DB_PATH))) {
  fs.mkdirSync(path.dirname(RUNTIME_DB_PATH), { recursive: true });
}
fs.writeFileSync(RUNTIME_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
console.log('Successfully saved to', RUNTIME_DB_PATH);

// Also sync complianceMasterData.ts
const compMasterCode = 'export interface ComplianceMasterItem {\n' +
  '  id: string;\n' +
  '  complianceId?: string;\n' +
  '  name: string;\n' +
  '  item?: string;\n' +
  '  title?: string;\n' +
  '  complianceName?: string;\n' +
  '  type?: string;\n' +
  '  checkType?: string;\n' +
  '  category: string;\n' +
  '  complianceType?: string;\n' +
  '  section?: string;\n' +
  '  portal?: string;\n' +
  '  description?: string;\n' +
  '  property: string;\n' +
  '  hotel?: string;\n' +
  '  site?: string;\n' +
  '  hotelName?: string;\n' +
  '  hotelId?: string;\n' +
  '  department?: string;\n' +
  '  area?: string;\n' +
  '  location?: string;\n' +
  '  regulatoryAuthority?: string;\n' +
  '  standard?: string;\n' +
  '  authority?: string;\n' +
  '  certificateNumber?: string;\n' +
  '  certificateRef?: string;\n' +
  '  issueDate?: string;\n' +
  '  lastInspection?: string;\n' +
  '  lastReviewed?: string;\n' +
  '  expiryDate?: string;\n' +
  '  dueDate?: string;\n' +
  '  renewalDate?: string;\n' +
  '  inspectionFrequency?: string;\n' +
  '  frequency?: string;\n' +
  '  responsiblePerson?: string;\n' +
  '  assignee?: string;\n' +
  '  contractor?: string;\n' +
  '  status: string;\n' +
  '  riskRating?: string;\n' +
  '  risk?: string;\n' +
  '  notes?: string;\n' +
  '  document?: string;\n' +
  '  documentName?: string;\n' +
  '  attachmentName?: string;\n' +
  '  createdAt?: string;\n' +
  '  updatedAt?: string;\n' +
  '}\n\n' +
  'export const COMPLIANCE_MASTER_CATEGORIES = [\n' +
  '  "Asbestos Management",\n' +
  '  "Electrical Safety",\n' +
  '  "Energy Performance",\n' +
  '  "Fire Safety",\n' +
  '  "Food Safety",\n' +
  '  "Gas Safety",\n' +
  '  "HVAC",\n' +
  '  "Health & Safety",\n' +
  '  "Licensing",\n' +
  '  "Lifting Equipment",\n' +
  '  "Security",\n' +
  '  "Water Safety"\n' +
  '] as const;\n\n' +
  'export const COMPLIANCE_MASTER_PROPERTIES = [\n' +
  '  "Clapham Common 1",\n' +
  '  "Clapham Common 2",\n' +
  '  "Crowne Plaza Kingston-south",\n' +
  '  "Hampton 1",\n' +
  '  "Hampton 2",\n' +
  '  "Ravens Ait",\n' +
  '  "Sharnbrook",\n' +
  '  "Stanhill Court",\n' +
  '  "The River Club",\n' +
  '  "Warren House"\n' +
  '] as const;\n\n' +
  'export const COMPLIANCE_MASTER_ITEMS: ComplianceMasterItem[] = ' + JSON.stringify(db.compliance, null, 2) + ';\n';

fs.writeFileSync('src/data/complianceMasterData.ts', compMasterCode, 'utf8');
console.log('Successfully updated src/data/complianceMasterData.ts with all', db.compliance.length, 'records.');

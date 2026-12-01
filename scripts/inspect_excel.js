const XLSX = require('xlsx');

function formatExcelDate(val) {
  if (!val) return '';
  if (typeof val === 'number') {
    // Excel serial date to ISO string
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    return date.toISOString().split('T')[0];
  }
  return String(val);
}

function inspect(path) {
  const wb = XLSX.readFile(path);
  const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  console.log('=== FILE:', path, '===');
  console.log('Total rows:', data.length);
  if (data.length > 0) {
    console.log('Columns:', Object.keys(data[0]));
    console.log('Row 0 sample with converted dates:');
    const sample = { ...data[0] };
    for (const k in sample) {
      if (typeof sample[k] === 'number' && (k.toLowerCase().includes('date') || k.toLowerCase().includes('start') || k.toLowerCase().includes('end'))) {
        sample[k] = formatExcelDate(sample[k]) + ' (raw: ' + sample[k] + ')';
      }
    }
    console.log(sample);
  }
}

inspect('public/Crowne Plaza - Compliance Register.xlsx');
inspect('public/Crowne Plaza - Contracts Register.xlsx');
inspect('public/Crowne Plaza - Insurance Register.xlsx');
inspect('public/Crowne Plaza - Utilities Register.xlsx');

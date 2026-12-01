const XLSX = require('xlsx');

const files = [
  'public/Stanhill Court - Compliance Register.xlsx',
  'public/Stanhill Court - Insurance Register.xlsx',
  'public/Stanhill Court - OpCo Contracts Register.xlsx',
  'public/Stanhill Court - Samko Kitchen Contracts Register.xlsx',
  'public/Stanhill Court - Utilities Register.xlsx',
  'public/Warren House - Compliance Register.xlsx',
  'public/Warren House - OpCo Contracts Register.xlsx',
  'public/Warren House - Utilities Register.xlsx',
  'public/Warren House Hotels Ltd (OpCo) - Insurance Register.xlsx',
  'public/Hampton 1 - Compliance Register.xlsx',
  'public/Hampton 1 - Contracts Register.xlsx',
  'public/Hampton 1 - Insurance Register.xlsx',
  'public/Hampton 1 - Utilities Register.xlsx'
];

files.forEach(file => {
  try {
    const wb = XLSX.readFile(file);
    const sheetName = wb.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
    console.log('===', file, '===');
    console.log('  Rows:', data.length);
    if (data.length > 0) {
      console.log('  Columns:', Object.keys(data[0]));
      console.log('  Sample row:', JSON.stringify(data[0]));
    }
  } catch (e) {
    console.error('Error reading', file, e.message);
  }
});

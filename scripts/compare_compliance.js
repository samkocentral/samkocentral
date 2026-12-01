const fs = require('fs');
const XLSX = require('xlsx');

const db = JSON.parse(fs.readFileSync('src/data/samko_db.json', 'utf8'));
const wb = XLSX.readFile('public/Crowne Plaza - Compliance Register.xlsx');
const excelComp = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

console.log('Excel count:', excelComp.length);
excelComp.forEach((row, i) => {
  console.log('Excel [' + i + ']: ' + row['Compliance Name'] + ' | Dept: ' + row['Department'] + ' | Person: ' + row['Responsible Person'] + ' | Cont: ' + row['Contractor'] + ' | Status: ' + row['Initial Status']);
});

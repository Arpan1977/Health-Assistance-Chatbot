const fs = require('fs');
const path = require('path');
const axios = require('axios');

const API = process.env.API_BASE || 'http://localhost:3000';
const sourcesFile = path.join(__dirname, '..', 'knowledge', 'sources.json');

async function run(){
  if(!fs.existsSync(sourcesFile)) return console.error('sources.json not found:', sourcesFile);
  const urls = JSON.parse(fs.readFileSync(sourcesFile,'utf8'));
  if(!Array.isArray(urls) || !urls.length) return console.error('no urls');

  console.log('Importing', urls.length, 'sources into', API + '/knowledge/import');
  try{
    const res = await axios.post(API + '/knowledge/import', { urls }, { timeout: 60000 });
    console.log('Import results:', JSON.stringify(res.data, null, 2));
  }catch(err){
    console.error('Import failed', err.response?.data || err.message || err);
  }
}

run();
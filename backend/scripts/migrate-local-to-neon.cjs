// Explicit one-time migration to an EMPTY Neon database. Does not change app configuration.
require('dotenv').config({quiet:true});
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Client} = require('pg');
const dotenv = require('dotenv');

const identifier = value => '"' + value.replaceAll('"','""') + '"';
const directory = path.resolve('.local/neon-migration-20261127');
const bin = 'C:/Program Files/PostgreSQL/18/bin';
function runTool(name,args,url) {
  const parsed=new URL(url);
  const result=spawnSync(path.join(bin,name+'.exe'),args,{
    env:{...process.env,PGHOST:parsed.hostname,PGPORT:parsed.port||'5432',PGDATABASE:decodeURIComponent(parsed.pathname.slice(1)),
      PGUSER:decodeURIComponent(parsed.username),PGPASSWORD:decodeURIComponent(parsed.password),
      PGSSLMODE:parsed.hostname.endsWith('.neon.tech')?'require':'prefer',PGCHANNELBINDING:parsed.searchParams.get('channel_binding')||'prefer'},
    encoding:'utf8',timeout:180000,windowsHide:true,
  });
  if(result.status!==0) {
    fs.writeFileSync(path.join(directory,name+'-error.log'),(result.stderr||'Command failed').replaceAll(decodeURIComponent(parsed.password),'[redacted]'));
    throw new Error(name+' failed; inspect the private migration error log.');
  }
}
async function manifest(db) {
  const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
  const data=[];
  for(const {tablename} of tables) {
    const {rows:[result]}=await db.query(`SELECT count(*)::int AS rows,md5(COALESCE(string_agg(row_hash,'' ORDER BY row_hash),'')) AS checksum FROM (SELECT md5(to_jsonb(t)::text) AS row_hash FROM public.${identifier(tablename)} t) q`);
    data.push({table:tablename,...result});
  }
  const queries={
    columns:`SELECT c.relname AS table_name,a.attname AS column_name,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull AS not_null,pg_get_expr(d.adbin,d.adrelid) AS default_value FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,
    constraints:`SELECT c.relname AS table_name,k.conname,k.contype,k.convalidated,pg_get_constraintdef(k.oid) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname,k.conname`,
    indexes:`SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY tablename,indexname`,
    functions:`SELECT p.proname,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e') ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)`,
    triggers:`SELECT c.relname,t.tgname,pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal ORDER BY c.relname,t.tgname`,
    sequences:`SELECT sequencename,start_value,min_value,max_value,increment_by,cycle,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename`,
    extensions:`SELECT extname,extversion FROM pg_extension ORDER BY extname`,
  };
  const result={data};
  for(const [key,sql] of Object.entries(queries)) result[key]=(await db.query(sql)).rows;
  return result;
}
async function main() {
  if(!process.argv.includes('--restore-empty-neon')) throw new Error('Pass --restore-empty-neon after pausing local app writes.');
  const sourceUrl=process.env.DATABASE_URL;
  const targetUrl=dotenv.parse(fs.readFileSync('.env.neon.local')).NEON_DATABASE_URL;
  const sourceHost=new URL(sourceUrl).hostname;
  const target=new URL(targetUrl);
  if(!['localhost','127.0.0.1','[::1]'].includes(sourceHost)) throw new Error('Source must be the local database.');
  if(!target.hostname.endsWith('.neon.tech')||target.hostname.includes('-pooler')) throw new Error('Target must be a direct Neon endpoint.');
  target.searchParams.set('sslmode','verify-full');
  fs.mkdirSync(directory,{recursive:true});
  const source=new Client({connectionString:sourceUrl,connectionTimeoutMillis:10000});
  const destination=new Client({connectionString:target.toString(),connectionTimeoutMillis:20000});
  await source.connect();
  try {
    await destination.connect();
    for(const db of [source,destination]) {await db.query("SET TIME ZONE 'UTC'");await db.query('SET search_path=public,pg_catalog');}
    const sourceVersion=+(await source.query('SHOW server_version_num')).rows[0].server_version_num;
    const targetVersion=+(await destination.query('SHOW server_version_num')).rows[0].server_version_num;
    if(targetVersion<sourceVersion) throw new Error('Target PostgreSQL must not be older than the source.');
    const tables=(await destination.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')")).rows[0].n;
    if(tables) throw new Error('Target is not empty; refusing to overwrite any data.');
    await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const snapshot=(await source.query('SELECT pg_export_snapshot() AS snapshot')).rows[0].snapshot;
    const expected=await manifest(source);
    const archive=path.join(directory,'gridesdb-final.dump');
    runTool('pg_dump',['--format=custom','--no-owner','--no-privileges','--snapshot='+snapshot,'--file='+archive],sourceUrl);
    await source.query('COMMIT');
    fs.writeFileSync(path.join(directory,'source-manifest.json'),JSON.stringify(expected,null,2));
    console.log('Consistent source snapshot exported. Restoring empty Neon database…');
    runTool('pg_restore',['--no-owner','--no-privileges','--exit-on-error','--single-transaction','--dbname='+decodeURIComponent(target.pathname.slice(1)),archive],targetUrl);
    const actual=await manifest(destination);
    fs.writeFileSync(path.join(directory,'neon-manifest.json'),JSON.stringify(actual,null,2));
    const mismatches=Object.keys(expected).filter(key=>JSON.stringify(expected[key])!==JSON.stringify(actual[key]));
    if(mismatches.length) throw new Error('Verification mismatch: '+mismatches.join(', ')+'. App configuration remains unchanged.');
    await destination.query('ANALYZE');
    const report={verifiedAt:new Date().toISOString(),sourceVersion,targetVersion,tables:actual.data.length,
      rows:actual.data.reduce((sum,t)=>sum+t.rows,0),constraints:actual.constraints.length,indexes:actual.indexes.length,
      functions:actual.functions.length,checksumsMatch:true,schemaMatches:true,archive};
    fs.writeFileSync(path.join(directory,'verification.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } finally {await source.end();await destination.end();}
}
main().catch(error=>{console.error(error instanceof Error ? error.message : 'Migration failed.');process.exitCode=1;});

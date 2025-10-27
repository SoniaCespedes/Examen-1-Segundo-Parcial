// IndexedDB para dos tablas relacionadas: categorias y productos
const DB_NAME = 'examen_db';
const DB_VERSION = 1;
const STORES = { CATS: 'categorias', PRODS: 'productos' };

function openDB(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains(STORES.CATS)){
        const s = db.createObjectStore(STORES.CATS, { keyPath:'id', autoIncrement:true });
        s.createIndex('nombre','nombre',{unique:false});
      }
      if(!db.objectStoreNames.contains(STORES.PRODS)){
        const s = db.createObjectStore(STORES.PRODS, { keyPath:'id', autoIncrement:true });
        s.createIndex('categoriaId','categoriaId',{unique:false});
        s.createIndex('nombre','nombre',{unique:false});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, name, mode='readonly'){ return db.transaction(name, mode).objectStore(name); }

function idbAdd(name, value){ return openDB().then(db => new Promise((res,rej)=>{ const r = tx(db,name,'readwrite').add(value); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);})); }
function idbPut(name, value){ return openDB().then(db => new Promise((res,rej)=>{ const r = tx(db,name,'readwrite').put(value); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);})); }
function idbGetAll(name){ return openDB().then(db => new Promise((res,rej)=>{ const r = tx(db,name).getAll(); r.onsuccess=()=>res(r.result||[]); r.onerror=()=>rej(r.error);})); }
function idbGet(name, key){ return openDB().then(db => new Promise((res,rej)=>{ const r = tx(db,name).get(key); r.onsuccess=()=>res(r.result||null); r.onerror=()=>rej(r.error);})); }
function idbDelete(name, key){ return openDB().then(db => new Promise((res,rej)=>{ const r = tx(db,name,'readwrite').delete(key); r.onsuccess=()=>res(true); r.onerror=()=>rej(r.error);})); }
async function resetDB(){ const db=await openDB(); db.close(); await new Promise((res,rej)=>{const d=indexedDB.deleteDatabase(DB_NAME); d.onsuccess=()=>res(true); d.onerror=()=>rej(d.error);}); await openDB(); }
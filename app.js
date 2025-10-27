
const DB_NAME = "examenDB";
const DB_VERSION = 1;

let db;

function openDB(){
  return new Promise((resolve, reject)=>{
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e)=>{
      const db = e.target.result;

      if(!db.objectStoreNames.contains("categories")){
        const store = db.createObjectStore("categories", {
          keyPath: "id",
          autoIncrement: true
        });
        store.createIndex("name","name",{unique:true});
      }

      if(!db.objectStoreNames.contains("products")){
        const store = db.createObjectStore("products", {
          keyPath: "id",
          autoIncrement: true
        });
        store.createIndex("name","name",{unique:false});
        store.createIndex("categoryId","categoryId",{unique:false});
      }
    };

    req.onsuccess = (e)=> resolve(e.target.result);
    req.onerror   = (e)=> reject(e.target.error);
  });
}

function tx(store, mode="readonly"){
  return db.transaction(store, mode).objectStore(store);
}


function listarCategorias(){
  const sel = document.getElementById("catLista");
  const selProd = document.getElementById("prodCategoria");
  sel.innerHTML = "";
  selProd.innerHTML = "";

  const req = tx("categories").openCursor();
  req.onsuccess = (e)=>{
    const cursor = e.target.result;
    if(cursor){
      const {id, name} = cursor.value;

      const opt = document.createElement("option");
      opt.value = id; opt.textContent = name;
      sel.appendChild(opt);

      const opt2 = document.createElement("option");
      opt2.value = id; opt2.textContent = name;
      selProd.appendChild(opt2);

      cursor.continue();
    }else{
      if(!sel.options.length){
        crearCategoria("Electrónica").then(listarCategorias);
      }
    }
  };
}

function crearCategoria(name){
  return new Promise((resolve,reject)=>{
    if(!name) return resolve();
    const putReq = tx("categories","readwrite").add({name});
    putReq.onsuccess = ()=> resolve();
    putReq.onerror   = ()=> { alert("La categoría ya existe o hubo un error."); reject(); };
  });
}

function actualizarCategoria(id, newName){
  return new Promise((resolve,reject)=>{
    const store = tx("categories","readwrite");
    const getReq = store.get(Number(id));
    getReq.onsuccess = ()=>{
      const data = getReq.result;
      if(!data){ alert("No encontrada"); return resolve(); }
      data.name = newName || data.name;
      const putReq = store.put(data);
      putReq.onsuccess = ()=> resolve();
      putReq.onerror   = (e)=> reject(e);
    };
  });
}

function borrarCategoria(id){
  return new Promise((resolve,reject)=>{
    const prodStore = tx("products");
    const idx = prodStore.index("categoryId");
    const range = IDBKeyRange.only(Number(id));
    let has = false;

    const cur = idx.openCursor(range);
    cur.onsuccess = (e)=>{
      const c = e.target.result;
      if(c){ has = true; c.continue(); }
      else{
        if(has){
          alert("No se puede borrar: hay productos usando esa categoría.");
          return resolve();
        }else{
          const delReq = tx("categories","readwrite").delete(Number(id));
          delReq.onsuccess = ()=> resolve();
          delReq.onerror   = (err)=> reject(err);
        }
      }
    };
  });
}


function listarProductos(){
  const tbody = document.querySelector("#tablaProductos tbody");
  tbody.innerHTML = "";
  const catCache = {};

  const cReq = tx("categories").openCursor();
  cReq.onsuccess = (e)=>{
    const c = e.target.result;
    if(c){ catCache[c.value.id] = c.value.name; c.continue(); }
    else{
      const pReq = tx("products").openCursor();
      pReq.onsuccess = (ev)=>{
        const cur = ev.target.result;
        if(cur){
          const {id, name, price, categoryId} = cur.value;
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${name}</td>
            <td>${Number(price).toFixed(2)}</td>
            <td>${catCache[categoryId] || "-"}</td>
            <td>
              <div class="actions">
                <button class="btn btn-light" data-edit="${id}">Actualizar</button>
                <button class="btn btn-danger" data-del="${id}">Borrar</button>
              </div>
            </td>`;
          tbody.appendChild(tr);
          cur.continue();
        }else{
          if(!tbody.children.length){
            const firstCatId = Number(Object.keys(catCache)[0]||1);
            crearProducto({name:"Auriculares", price:50, categoryId:firstCatId})
              .then(listarProductos);
          }
        }
      };
    }
  };
}

function crearProducto(data){
  return new Promise((resolve,reject)=>{
    const req = tx("products","readwrite").add(data);
    req.onsuccess = ()=> resolve();
    req.onerror   = (e)=> reject(e);
  });
}

function obtenerProducto(id){
  return new Promise((resolve,reject)=>{
    const req = tx("products").get(Number(id));
    req.onsuccess = ()=> resolve(req.result);
    req.onerror   = (e)=> reject(e);
  });
}

function actualizarProducto(obj){
  return new Promise((resolve,reject)=>{
    const req = tx("products","readwrite").put(obj);
    req.onsuccess = ()=> resolve();
    req.onerror   = (e)=> reject(e);
  });
}

function borrarProducto(id){
  return new Promise((resolve,reject)=>{
    const req = tx("products","readwrite").delete(Number(id));
    req.onsuccess = ()=> resolve();
    req.onerror   = (e)=> reject(e);
  });
}


document.addEventListener("DOMContentLoaded", async ()=>{
  db = await openDB();

  listarCategorias();
  listarProductos();

  document.getElementById("formCategoria").addEventListener("submit", async (e)=>{
    e.preventDefault();
    const name = document.getElementById("catNombre").value.trim();
    await crearCategoria(name);
    document.getElementById("catNombre").value = "";
    listarCategorias();
  });

  document.getElementById("btnCatActualizar").addEventListener("click", async ()=>{
    const sel = document.getElementById("catLista");
    const id = sel.value;
    const name = document.getElementById("catNombre").value.trim();
    if(!id){ return; }
    if(!name){ alert("Escribe el nuevo nombre en el campo."); return; }
    await actualizarCategoria(id, name);
    document.getElementById("catNombre").value = "";
    listarCategorias(); listarProductos();
  });

  document.getElementById("btnCatBorrar").addEventListener("click", async ()=>{
    const sel = document.getElementById("catLista");
    const id = sel.value;
    if(!id) return;
    await borrarCategoria(id);
    listarCategorias(); listarProductos();
  });

  document.getElementById("formProducto").addEventListener("submit", async (e)=>{
    e.preventDefault();
    const name = document.getElementById("prodNombre").value.trim();
    const price = Number(document.getElementById("prodPrecio").value);
    const categoryId = Number(document.getElementById("prodCategoria").value);
    if(!name || isNaN(price)){ alert("Completa nombre y precio."); return; }
    await crearProducto({name, price, categoryId});
    e.target.reset();
    listarProductos();
  });

  document.getElementById("tablaProductos").addEventListener("click", async (e)=>{
    const btnDel = e.target.closest("[data-del]");
    const btnEd  = e.target.closest("[data-edit]");

    if(btnDel){
      const id = btnDel.getAttribute("data-del");
      await borrarProducto(id);
      listarProductos();
      return;
    }
    if(btnEd){
      const id = Number(btnEd.getAttribute("data-edit"));
      const p = await obtenerProducto(id);
      if(!p) return;

      const nuevoNombre = prompt("Nuevo nombre:", p.name) ?? p.name;
      const nuevoPrecio = Number(prompt("Nuevo precio:", p.price));
      const nuevaCat = Number(prompt("Nuevo categoryId (usa el id de la categoría):", p.categoryId));

      if(!isNaN(nuevoPrecio) && !isNaN(nuevaCat)){
        await actualizarProducto({id: p.id, name: (nuevoNombre||p.name).trim(), price: nuevoPrecio, categoryId: nuevaCat});
        listarProductos();
      }else{
        alert("Valores no válidos.");
      }
    }
  });
});

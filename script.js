import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, onSnapshot, updateDoc, doc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* ================= FIREBASE ================= */
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_AUTH_DOMAIN",
  projectId: "TU_PROJECT_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const refChismes = collection(db, "chismes");

/* ================= ELEMENTOS ================= */
const nombre = document.getElementById("nombre");
const edad = document.getElementById("edad");
const distrito = document.getElementById("distrito");
const instituto = document.getElementById("instituto");
const red = document.getElementById("red");
const chisme = document.getElementById("chisme");
const publicar = document.getElementById("publicar");

const contenedor = document.getElementById("contenedor");
const buscador = document.getElementById("buscador");
const ranking = document.getElementById("listaRanking");

const btnPrev = document.getElementById("prev");
const btnNext = document.getElementById("next");
const paginaTxt = document.getElementById("pagina");

/* ================= VALIDACIONES ================= */
nombre.addEventListener("input", () => {
  nombre.value = nombre.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, "");
});

edad.addEventListener("input", () => {
  edad.value = edad.value.replace(/\D/g, "").slice(0, 2);
});

/* ================= USUARIO ================= */
let uid = localStorage.uid || crypto.randomUUID();
localStorage.uid = uid;

/* ================= ANTI SPAM ================= */
let hoy = new Date().toDateString();
let control = JSON.parse(localStorage.control || "{}");
let hashes = JSON.parse(localStorage.hashes || "[]");

if (control.fecha !== hoy) {
  control = { fecha: hoy, cantidad: 0 };
  hashes = [];
}

/* ================= PAGINACIÓN ================= */
let paginaActual = 0;
const MAX_POR_PAGINA = 20;
let todos = [];

/* ================= FUNCIONES ANTI SPAM ================= */
function normalizarTexto(texto) {
  return texto
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function generarHash(texto) {
  let hash = 0;
  for (let i = 0; i < texto.length; i++) {
    hash = (hash << 5) - hash + texto.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

/* ================= PUBLICAR ================= */
publicar.onclick = async () => {
  if (!nombre.value || !edad.value || !chisme.value) {
    alert("Completa los campos obligatorios");
    return;
  }

  if (control.cantidad >= 3) {
    alert("Solo puedes publicar 3 chismes por día");
    return;
  }

  const textoNormalizado = normalizarTexto(chisme.value);
  const hash = generarHash(textoNormalizado);

  if (hashes.includes(hash)) {
    alert("Este chisme ya fue publicado");
    return;
  }

  await addDoc(refChismes, {
    nombre: nombre.value,
    edad: edad.value,
    distrito: distrito.value,
    instituto: instituto.value,
    red: red.value,
    chisme: chisme.value,
    chismeHash: hash,
    likes: [],
    fecha: Date.now()
  });

  control.cantidad++;
  hashes.push(hash);

  localStorage.control = JSON.stringify(control);
  localStorage.hashes = JSON.stringify(hashes);

  chisme.value = "";
};

/* ================= TIEMPO REAL ================= */
onSnapshot(refChismes, snap => {
  todos = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => b.fecha - a.fecha);

  render();
});

/* ================= RENDER ================= */
function render() {
  contenedor.innerHTML = "";
  ranking.innerHTML = "";

  // RANKING TOP 3
  [...todos]
    .sort((a, b) => b.likes.length - a.likes.length)
    .slice(0, 3)
    .forEach((c, i) => {
      ranking.innerHTML += `<li>#${i + 1} ${c.nombre} ❤️ ${c.likes.length}</li>`;
    });

  const filtro = buscador.value.toLowerCase();
  const filtrados = todos.filter(c =>
    c.chisme.toLowerCase().includes(filtro)
  );

  const totalPaginas = Math.ceil(filtrados.length / MAX_POR_PAGINA);
  if (paginaActual >= totalPaginas) paginaActual = totalPaginas - 1;
  if (paginaActual < 0) paginaActual = 0;

  paginaTxt.textContent = `Página ${paginaActual + 1} de ${totalPaginas || 1}`;

  filtrados
    .slice(
      paginaActual * MAX_POR_PAGINA,
      (paginaActual + 1) * MAX_POR_PAGINA
    )
    .forEach(c => {
      const activo = c.likes.includes(uid);

      contenedor.innerHTML += `
        <div class="cuadro">
          <div class="datos">
            <b>${c.nombre} (${c.edad})</b>
            ${c.distrito || ""} · ${c.instituto || ""}<br>
            ${c.red || ""}
          </div>
          <div class="texto">${c.chisme}</div>
          <button class="like ${activo ? "activo" : ""}" data-id="${c.id}">
            ❤️ ${c.likes.length}
          </button>
        </div>
      `;
    });

  btnPrev.disabled = paginaActual === 0;
  btnNext.disabled = paginaActual >= totalPaginas - 1;
}

/* ================= LIKES ================= */
contenedor.onclick = async e => {
  if (!e.target.classList.contains("like")) return;

  const id = e.target.dataset.id;
  const ch = todos.find(x => x.id === id);
  const ref = doc(db, "chismes", id);

  if (ch.likes.includes(uid)) {
    await updateDoc(ref, {
      likes: ch.likes.filter(x => x !== uid)
    });
  } else {
    await updateDoc(ref, {
      likes: [...ch.likes, uid]
    });
  }
};

/* ================= CONTROLES ================= */
btnNext.onclick = () => {
  paginaActual++;
  render();
};

btnPrev.onclick = () => {
  paginaActual--;
  render();
};

buscador.oninput = () => {
  paginaActual = 0;
  render();
};

(function () {
  "use strict";

  /* ---------- Réglages ---------- */
  // true  : chaque case ne s'ouvre qu'à partir de sa date (jour n = n décembre)
  // false : toutes les cases sont ouvertes
  var VERROUILLAGE = true;
  var ANNEE = 2026;
  var MOIS = 11; // 11 = décembre (0 = janvier)
  // Astuce pour tester avant la date : ajouter ?test à la fin de l'adresse de la page.

  var CLE = "avent-manoir-v1";
  var MOTS_VIDES = ["l", "la", "le", "les", "un", "une", "d", "de", "du", "des", "c", "ce", "cest", "est"];
  var MESSAGES_ERREUR = [
    "Ce n'est pas la bonne réponse. Relisez l'énigme et réessayez.",
    "Toujours pas. Un coup de pouce peut aider.",
    "Pas encore. Prenez votre temps, rien ne presse."
  ];

  /* ---------- Outils ---------- */
  function normaliser(texte) {
    return String(texte)
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .filter(function (mot) { return mot && MOTS_VIDES.indexOf(mot) === -1; })
      .join(" ");
  }

  function lire() {
    try {
      var donnees = JSON.parse(localStorage.getItem(CLE));
      return donnees && donnees.resolus ? donnees : { resolus: {} };
    } catch (e) {
      return { resolus: {} };
    }
  }

  function ecrire(donnees) {
    try { localStorage.setItem(CLE, JSON.stringify(donnees)); } catch (e) { /* stockage indisponible */ }
  }

  function el(id) { return document.getElementById(id); }

  function estOuvert(jour) {
    if (!VERROUILLAGE) return true;
    if (/[?&]test\b/.test(location.search)) return true;
    return new Date() >= new Date(ANNEE, MOIS, jour);
  }

  /* ---------- Carnet d'enquête ---------- */
  function afficherCarnet() {
    var liste = el("carnet-liste");
    var titre = el("carnet-titre");
    if (!liste) return;
    var resolus = lire().resolus;
    var jours = Object.keys(resolus).map(Number).sort(function (a, b) { return a - b; });
    liste.innerHTML = "";
    jours.forEach(function (n) {
      var li = document.createElement("li");
      li.value = n;
      li.textContent = resolus[n].carnet;
      liste.appendChild(li);
    });
    var vide = el("carnet-vide");
    if (vide) vide.hidden = jours.length > 0;
    if (titre) {
      titre.textContent = jours.length === 0
        ? "Carnet d'enquête"
        : "Carnet d'enquête (" + jours.length + (jours.length > 1 ? " indices)" : " indice)");
    }
  }

  /* ---------- Page d'accueil ---------- */
  function initAccueil() {
    afficherCarnet();
  }

  /* ---------- Page d'un jour ---------- */
  function init(config) {
    var jour = config.jour;
    var reponses = config.reponses.map(function (r) { return atob(r); });
    var indices = config.indices || [];
    var nbIndices = 0;
    var erreurs = 0;

    afficherCarnet();

    if (!estOuvert(jour)) {
      el("jeu").hidden = true;
      var verrou = el("verrou");
      verrou.hidden = false;
      el("verrou-date").textContent = jour + (jour === 1 ? "er" : "") + " décembre";
      return;
    }

    function reussir(avecTampon) {
      el("jeu").hidden = true;
      var succes = el("succes");
      succes.hidden = false;
      if (!avecTampon) succes.classList.add("deja");
      var donnees = lire();
      donnees.resolus[jour] = { carnet: config.carnet };
      ecrire(donnees);
      afficherCarnet();
      if (avecTampon) {
        succes.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    function verifier(valeur, bouton) {
      var retour = el("retour");
      var propre = normaliser(valeur);
      if (!propre) {
        retour.textContent = "Écrivez une réponse avant de valider.";
        return;
      }
      if (reponses.indexOf(propre) !== -1) {
        retour.textContent = "";
        reussir(true);
        return;
      }
      retour.textContent = config.erreur || MESSAGES_ERREUR[erreurs % MESSAGES_ERREUR.length];
      erreurs += 1;
      if (bouton) {
        bouton.classList.add("faux");
        bouton.disabled = true;
      }
    }

    // Réponse écrite
    var formulaire = el("form-reponse");
    if (formulaire) {
      formulaire.addEventListener("submit", function (evt) {
        evt.preventDefault();
        verifier(el("reponse").value);
      });
    }

    // Réponse par choix (boutons)
    Array.prototype.forEach.call(document.querySelectorAll("[data-choix]"), function (bouton) {
      bouton.addEventListener("click", function () {
        verifier(bouton.getAttribute("data-choix"), bouton);
      });
    });

    // Coups de pouce
    var boutonIndice = el("btn-indice");
    if (boutonIndice) {
      if (indices.length === 0) boutonIndice.hidden = true;
      boutonIndice.addEventListener("click", function () {
        if (nbIndices >= indices.length) return;
        var li = document.createElement("li");
        li.textContent = indices[nbIndices];
        el("indices").appendChild(li);
        nbIndices += 1;
        if (nbIndices >= indices.length) {
          boutonIndice.disabled = true;
          boutonIndice.textContent = "Plus de coup de pouce";
        }
      });
    }

    // Jeu : cadenas à chiffres
    var cad = document.querySelector('[data-jeu="cadenas"]');
    if (cad) {
      var nbRoues = parseInt(cad.getAttribute("data-chiffres"), 10) || 4;
      var vals = [];
      var roue = function (k) {
        vals[k] = 0;
        var bloc = document.createElement("div");
        bloc.className = "roue";
        var haut = document.createElement("button");
        var aff = document.createElement("span");
        var bas = document.createElement("button");
        haut.type = bas.type = "button";
        haut.textContent = "\u25B2"; bas.textContent = "\u25BC"; aff.textContent = "0";
        haut.setAttribute("aria-label", "Augmenter le chiffre " + (k + 1));
        bas.setAttribute("aria-label", "Diminuer le chiffre " + (k + 1));
        haut.onclick = function () { vals[k] = (vals[k] + 1) % 10; aff.textContent = vals[k]; };
        bas.onclick = function () { vals[k] = (vals[k] + 9) % 10; aff.textContent = vals[k]; };
        bloc.appendChild(haut); bloc.appendChild(aff); bloc.appendChild(bas);
        cad.appendChild(bloc);
      };
      for (var k = 0; k < nbRoues; k++) roue(k);
      el("btn-cadenas").addEventListener("click", function () { verifier(vals.join("")); });
    }

    // Jeu : remettre des cartes dans l'ordre
    var ord = document.querySelector('[data-jeu="ordre"]');
    if (ord) {
      Array.prototype.forEach.call(ord.children, function (li) {
        var monter = document.createElement("button");
        var descendre = document.createElement("button");
        monter.type = descendre.type = "button";
        monter.textContent = "\u2191"; descendre.textContent = "\u2193";
        monter.setAttribute("aria-label", "Monter"); descendre.setAttribute("aria-label", "Descendre");
        monter.onclick = function () { var p = li.previousElementSibling; if (p) ord.insertBefore(li, p); };
        descendre.onclick = function () { var n = li.nextElementSibling; if (n) ord.insertBefore(n, li); };
        li.appendChild(monter); li.appendChild(descendre);
      });
      el("btn-ordre").addEventListener("click", function () {
        verifier(Array.prototype.map.call(ord.children, function (li) { return li.getAttribute("data-id"); }).join(""));
      });
    }

    // Jeu : taquin 3 x 3 (la case vide finit en bas à droite)
    var taq = document.querySelector('[data-jeu="taquin"]');
    if (taq) {
      var T = [1, 2, 3, 4, 5, 6, 7, 8, 0], vide = 8, coups = 0;
      var voisins = function (i) {
        var r = Math.floor(i / 3), c = i % 3, v = [];
        if (r > 0) v.push(i - 3); if (r < 2) v.push(i + 3); if (c > 0) v.push(i - 1); if (c < 2) v.push(i + 1);
        return v;
      };
      var avant = -1;
      for (var m = 0; m < 90 || T.join("") === "123456780"; m++) {
        var choix = voisins(vide).filter(function (x) { return x !== avant; });
        var cible = choix[Math.floor(Math.random() * choix.length)];
        T[vide] = T[cible]; T[cible] = 0; avant = vide; vide = cible;
      }
      var dessiner = function () {
        taq.innerHTML = "";
        T.forEach(function (v, i) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "tuile" + (v ? "" : " vide");
          b.textContent = v || "";
          if (!v) { b.disabled = true; b.setAttribute("aria-label", "Case vide"); }
          else b.onclick = function () {
            if (voisins(vide).indexOf(i) === -1) return;
            T[vide] = v; T[i] = 0; vide = i; coups += 1;
            dessiner();
            var c = el("coups"); if (c) c.textContent = coups;
            if (T.join("") === "123456780") verifier("resolu");
          };
          taq.appendChild(b);
        });
      };
      dessiner();
    }

    // Jeu : memory (paires de cartes)
    var mem = document.querySelector('[data-jeu="memoire"]');
    if (mem) {
      var symboles = mem.getAttribute("data-cartes").split(",");
      var paquet = symboles.concat(symboles);
      for (var q = paquet.length - 1; q > 0; q--) {
        var r2 = Math.floor(Math.random() * (q + 1)), tmp = paquet[q]; paquet[q] = paquet[r2]; paquet[r2] = tmp;
      }
      var ouvertes = [], trouvees = 0, bloque = false;
      paquet.forEach(function (sym) {
        var carte = document.createElement("button");
        carte.type = "button"; carte.className = "carte"; carte.textContent = "?";
        carte.setAttribute("data-s", sym); carte.setAttribute("aria-label", "Carte face cachée");
        carte.onclick = function () {
          if (bloque || carte.classList.contains("ouverte") || carte.classList.contains("trouvee")) return;
          carte.classList.add("ouverte"); carte.textContent = sym; carte.setAttribute("aria-label", "Carte " + sym);
          ouvertes.push(carte);
          if (ouvertes.length < 2) return;
          var c1 = ouvertes[0], c2 = ouvertes[1];
          if (c1.getAttribute("data-s") === c2.getAttribute("data-s")) {
            [c1, c2].forEach(function (x) { x.classList.remove("ouverte"); x.classList.add("trouvee"); });
            ouvertes = []; trouvees += 1;
            if (trouvees === symboles.length) verifier("resolu");
          } else {
            bloque = true;
            setTimeout(function () {
              [c1, c2].forEach(function (x) { x.classList.remove("ouverte"); x.textContent = "?"; x.setAttribute("aria-label", "Carte face cachée"); });
              ouvertes = []; bloque = false;
            }, 800);
          }
        };
        mem.appendChild(carte);
      });
    }

    // Jeu : lumières à éteindre (chaque bouton inverse la lampe et ses voisines)
    var lum = document.querySelector('[data-jeu="lumieres"]');
    if (lum) {
      var L = [0, 0, 0, 0, 0, 0, 0, 0, 0], essais = 0;
      var presser = function (i) {
        var r = Math.floor(i / 3), c = i % 3;
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var rr = r + d[0], cc = c + d[1];
          if (rr >= 0 && rr < 3 && cc >= 0 && cc < 3) L[rr * 3 + cc] ^= 1;
        });
      };
      while (L.indexOf(1) === -1) for (var z = 0; z < 12; z++) presser(Math.floor(Math.random() * 9));
      var afficher = function () {
        lum.innerHTML = "";
        L.forEach(function (v, i) {
          var b = document.createElement("button");
          b.type = "button"; b.className = "lampe" + (v ? " allumee" : "");
          b.setAttribute("aria-label", "Lampe " + (i + 1) + (v ? ", allumée" : ", éteinte"));
          b.textContent = v ? "\u2600" : "";
          b.onclick = function () {
            presser(i); essais += 1;
            var e = el("essais"); if (e) e.textContent = essais;
            afficher();
            if (L.indexOf(1) === -1) verifier("resolu");
          };
          lum.appendChild(b);
        });
      };
      afficher();
    }

    // Case déjà résolue sur cet appareil
    if (lire().resolus[jour]) reussir(false);
  }

  window.Avent = { init: init, initAccueil: initAccueil };
})();

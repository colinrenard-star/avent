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

    // Case déjà résolue sur cet appareil
    if (lire().resolus[jour]) reussir(false);
  }

  window.Avent = { init: init, initAccueil: initAccueil };
})();

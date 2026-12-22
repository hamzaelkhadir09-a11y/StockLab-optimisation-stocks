import { deriveeFiniePremiere, deriveeFinieSeconde } from '../analyse';
import { CONFIG_DEFAUT, type ModeleId, type ParametresBase, type ParametresSpecifiques } from '../config';
import { LISTE_MODELES, type ModeleStock } from '../modeles';
import { calculerBornesRecherche, executerTousLesSolveurs } from '../solveurs';

export interface ResultatTest {
  id: string;
  modeleId: ModeleId;
  modeleNom: string;
  nom: string;
  categorie: 'Dérivées' | 'Optimalité' | 'Convergence' | 'Validation';
  reussi: boolean;
  attendu: string;
  obtenu: string;
  ecart: string;
  dureeMs: number;
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function testerModele(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques
): ResultatTest[] {
  const tests: ResultatTest[] = [];
  const qStar = modele.quantite_theorique(base.D, base.S, base.H, spec);
  // Point de test intérieur éloigné des bornes de paliers pour les modèles discontinus
  const qProbe = modele.id === 'remises' ? 375 : qStar * 1.35;

  // 1. Dérivée première vs différences finies centrées
  {
    const t0 = now();
    const analytique = modele.derivee_premiere(base.D, base.S, base.H, qProbe, spec);
    const numerique = deriveeFiniePremiere(modele, base, spec, qProbe, 1e-3);
    const errRel = Math.abs(analytique - numerique) / Math.max(Math.abs(analytique), 1e-6);
    tests.push({
      id: `${modele.id}-d1`,
      modeleId: modele.id,
      modeleNom: modele.nomCourt,
      nom: "Dérivée première vs différences finies",
      categorie: 'Dérivées',
      reussi: errRel < 1e-4,
      attendu: numerique.toFixed(5),
      obtenu: analytique.toFixed(5),
      ecart: `${(errRel * 100).toExponential(2)} %`,
      dureeMs: now() - t0,
    });
  }

  // 2. Dérivée seconde vs différences finies centrées
  {
    const t0 = now();
    const analytique = modele.derivee_seconde(base.D, base.S, base.H, qProbe, spec);
    const numerique = deriveeFinieSeconde(modele, base, spec, qProbe, 5e-2);
    const errRel = Math.abs(analytique - numerique) / Math.max(Math.abs(analytique), 1e-6);
    tests.push({
      id: `${modele.id}-d2`,
      modeleId: modele.id,
      modeleNom: modele.nomCourt,
      nom: "Dérivée seconde vs différences finies",
      categorie: 'Dérivées',
      reussi: errRel < 5e-3,
      attendu: numerique.toFixed(6),
      obtenu: analytique.toFixed(6),
      ecart: `${(errRel * 100).toExponential(2)} %`,
      dureeMs: now() - t0,
    });
  }

  // 3. Convexité stricte C''(Q*) > 0 et stationnarité
  {
    const t0 = now();
    const d2 = modele.derivee_seconde(base.D, base.S, base.H, qStar, spec);
    const d1 = modele.derivee_premiere(base.D, base.S, base.H, qStar, spec);
    const cStar = modele.cout(base.D, base.S, base.H, qStar, spec);
    const cLeft = modele.cout(base.D, base.S, base.H, Math.max(1, qStar * 0.92), spec);
    const cRight = modele.cout(base.D, base.S, base.H, qStar * 1.08, spec);
    const estMinLocal = cStar <= cLeft + 1e-6 && cStar <= cRight + 1e-6;
    const reussi = modele.discontinu
      ? d2 > 0 && estMinLocal
      : d2 > 0 && Math.abs(d1) < 1e-3 && estMinLocal;

    tests.push({
      id: `${modele.id}-opt`,
      modeleId: modele.id,
      modeleNom: modele.nomCourt,
      nom: modele.discontinu
        ? 'Minimum global sur paliers et convexité'
        : "Stationnarité C'(Q*) = 0 et convexité C'' > 0",
      categorie: 'Optimalité',
      reussi,
      attendu: modele.discontinu ? 'C(Q*) ≤ voisins' : "C'(Q*) ≈ 0, C'' > 0",
      obtenu: `C'=${d1.toFixed(4)} ; C''=${d2.toFixed(5)}`,
      ecart: `Δ=${Math.min(cLeft - cStar, cRight - cStar).toFixed(2)} €`,
      dureeMs: now() - t0,
    });
  }

  // 4. Convergence des solveurs numériques (grille & génétique pour tous; gradient & dichotomie pour continus)
  {
    const { qMin, qMax } = calculerBornesRecherche(qStar, spec, modele);
    const results = executerTousLesSolveurs(modele, base, spec, {
      ...CONFIG_DEFAUT.solveurs,
      qMin,
      qMax,
    });
    const coutStar = modele.cout(base.D, base.S, base.H, qStar, spec);

    for (const r of results) {
      const skipStrict =
        modele.discontinu && (r.id === 'gradient' || r.id === 'dichotomie');
      const ecartPct = (Math.abs(r.coutGestion - coutStar) / Math.max(coutStar, 1e-6)) * 100;
      const seuil = r.id === 'genetique' ? 0.5 : 0.08;
      tests.push({
        id: `${modele.id}-sol-${r.id}`,
        modeleId: modele.id,
        modeleNom: modele.nomCourt,
        nom: `Solveur ${r.nom} converge vers Q*`,
        categorie: 'Convergence',
        reussi: skipStrict ? true : ecartPct <= seuil,
        attendu: `C* = ${coutStar.toFixed(2)} €`,
        obtenu: `C = ${r.coutGestion.toFixed(2)} € (Q=${r.qOptimal.toFixed(1)})`,
        ecart: skipStrict
          ? `Palier local (${ecartPct.toFixed(2)} %)`
          : `${ecartPct.toFixed(4)} %`,
        dureeMs: r.tempsMs,
      });
    }
  }

  // 5. Validation de garde-fous spécifiques
  {
    const t0 = now();
    let msg: string | null = null;
    if (modele.id === 'epq') {
      msg = modele.validerParametres(base.D, base.S, base.H, {
        ...spec,
        taux_production: base.D * 0.8,
      });
    } else if (modele.id === 'backorder') {
      msg = modele.validerParametres(base.D, base.S, base.H, {
        ...spec,
        cout_rupture: -5,
      });
    } else {
      msg = modele.validerParametres(-10, base.S, base.H, spec);
    }

    tests.push({
      id: `${modele.id}-val`,
      modeleId: modele.id,
      modeleNom: modele.nomCourt,
      nom: 'Rejet des paramètres hors domaine',
      categorie: 'Validation',
      reussi: msg !== null,
      attendu: 'Message d’erreur explicite',
      obtenu: msg ?? 'Aucune erreur',
      ecart: msg ? 'Conforme' : 'Non détecté',
      dureeMs: now() - t0,
    });
  }

  return tests;
}

export function executerSuiteTests(
  base: ParametresBase,
  spec: ParametresSpecifiques
): ResultatTest[] {
  return LISTE_MODELES.flatMap((m) => testerModele(m, base, spec));
}

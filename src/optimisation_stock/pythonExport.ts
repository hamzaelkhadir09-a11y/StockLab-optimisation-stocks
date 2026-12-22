import type { ModeleId } from './config';

export const FICHIERS_PYTHON: Record<string, { chemin: string; role: string; code: string }> = {
  base: {
    chemin: 'optimisation_stock/modeles/base.py',
    role: 'Interface commune des modèles',
    code: `"""Interface commune pour tous les modèles de gestion de stock."""
from abc import ABC, abstractmethod


class ModeleStock(ABC):
    nom: str

    @abstractmethod
    def cout(self, D: float, S: float, H: float, Q: float, **parametres) -> float: ...

    @abstractmethod
    def derivee_premiere(self, D: float, S: float, H: float, Q: float, **parametres) -> float: ...

    @abstractmethod
    def derivee_seconde(self, D: float, S: float, H: float, Q: float, **parametres) -> float: ...

    @abstractmethod
    def quantite_theorique(self, D: float, S: float, H: float, **parametres) -> float: ...

    def objectif(
        self, D: float, S: float, H: float, prix: float, Q: float, mode: str = "min_cout_gestion", **parametres
    ) -> float:
        c = self.cout(D, S, H, Q, **parametres)
        if mode == "min_cout_gestion":
            return c
        if mode == "min_cout_total":
            return c + D * prix
        prix_vente = parametres.get("prix_vente", prix * 1.5)
        return -(D * prix_vente - (c + D * prix))
`,
  },
  backorder: {
    chemin: 'optimisation_stock/modeles/backorder.py',
    role: 'Modèle 1 — EOQ avec ruptures (backorder)',
    code: `"""EOQ avec ruptures de stock planifiées (backorder)."""
import math


def _h_effectif(H: float, cout_rupture: float) -> float:
    return (H * cout_rupture) / (H + cout_rupture)


def cout(D: float, S: float, H: float, Q: float, cout_rupture: float = 22.0, **_) -> float:
    he = _h_effectif(H, cout_rupture)
    return (D * S) / Q + (he * Q) / 2.0


def derivee_premiere(D: float, S: float, H: float, Q: float, cout_rupture: float = 22.0, **_) -> float:
    he = _h_effectif(H, cout_rupture)
    return -(D * S) / (Q ** 2) + he / 2.0


def derivee_seconde(D: float, S: float, H: float, Q: float, **_) -> float:
    return (2.0 * D * S) / (Q ** 3)


def quantite_theorique(D: float, S: float, H: float, cout_rupture: float = 22.0, **_) -> float:
    he = _h_effectif(H, cout_rupture)
    return math.sqrt((2.0 * D * S) / he)


def objectif(D: float, S: float, H: float, prix: float, Q: float, mode: str = "min_cout_gestion", **parametres) -> float:
    c = cout(D, S, H, Q, **parametres)
    return c if mode == "min_cout_gestion" else c + D * prix
`,
  },
  epq: {
    chemin: 'optimisation_stock/modeles/epq.py',
    role: 'Modèle 2 — EPQ production progressive',
    code: `"""EPQ — Economic Production Quantity (cadence P > D)."""
import math


def cout(D: float, S: float, H: float, Q: float, taux_production: float = 2600.0, **_) -> float:
    if taux_production <= D:
        raise ValueError("taux_production P doit être > D")
    alpha = 1.0 - D / taux_production
    return (D * S) / Q + (H * alpha * Q) / 2.0


def derivee_premiere(D: float, S: float, H: float, Q: float, taux_production: float = 2600.0, **_) -> float:
    alpha = 1.0 - D / taux_production
    return -(D * S) / (Q ** 2) + (H * alpha) / 2.0


def derivee_seconde(D: float, S: float, H: float, Q: float, **_) -> float:
    return (2.0 * D * S) / (Q ** 3)


def quantite_theorique(D: float, S: float, H: float, taux_production: float = 2600.0, **_) -> float:
    alpha = 1.0 - D / taux_production
    return math.sqrt((2.0 * D * S) / (H * alpha))


def objectif(D: float, S: float, H: float, prix: float, Q: float, mode: str = "min_cout_gestion", **parametres) -> float:
    c = cout(D, S, H, Q, **parametres)
    return c if mode == "min_cout_gestion" else c + D * prix
`,
  },
  remises: {
    chemin: 'optimisation_stock/modeles/remises.py',
    role: 'Modèle 3 — EOQ avec remises quantitatives',
    code: `"""EOQ avec remises quantitatives (all-units discounts)."""
import math


def _palier_actif(Q: float, paliers: list[tuple[float, float]]) -> tuple[float, float]:
    tries = sorted(paliers, key=lambda x: x[0])
    actif = tries[0]
    for min_q, p in tries:
        if Q >= min_q:
            actif = (min_q, p)
    return actif


def cout(D: float, S: float, H: float, Q: float, paliers=None, taux_possession: float = 0.20, h_proportionnel: bool = True, **_) -> float:
    paliers = paliers or [(1, 45.0), (250, 43.2), (500, 41.5), (900, 40.4)]
    _, prix_k = _palier_actif(Q, paliers)
    hk = taux_possession * prix_k if h_proportionnel else H
    return D * prix_k + (D * S) / Q + (hk * Q) / 2.0


def derivee_premiere(D: float, S: float, H: float, Q: float, paliers=None, taux_possession: float = 0.20, h_proportionnel: bool = True, **_) -> float:
    paliers = paliers or [(1, 45.0), (250, 43.2), (500, 41.5), (900, 40.4)]
    _, prix_k = _palier_actif(Q, paliers)
    hk = taux_possession * prix_k if h_proportionnel else H
    return -(D * S) / (Q ** 2) + hk / 2.0


def derivee_seconde(D: float, S: float, H: float, Q: float, **_) -> float:
    return (2.0 * D * S) / (Q ** 3)


def quantite_theorique(D: float, S: float, H: float, paliers=None, taux_possession: float = 0.20, h_proportionnel: bool = True, **_) -> float:
    paliers = sorted(paliers or [(1, 45.0), (250, 43.2), (500, 41.5), (900, 40.4)], key=lambda x: x[0])
    best_q, best_c = paliers[0][0], float("inf")
    for i, (min_q, prix_k) in enumerate(paliers):
        max_q = paliers[i + 1][0] - 1e-3 if i < len(paliers) - 1 else float("inf")
        hk = taux_possession * prix_k if h_proportionnel else H
        q_eoq = math.sqrt((2.0 * D * S) / hk)
        q_cand = min(max(q_eoq, max(1.0, min_q)), max_q)
        c_cand = D * prix_k + (D * S) / q_cand + (hk * q_cand) / 2.0
        if c_cand < best_c:
            best_c, best_q = c_cand, q_cand
    return best_q
`,
  },
  point_commande: {
    chemin: 'optimisation_stock/modeles/point_commande.py',
    role: 'Modèle 4 — Point de commande & stock de sécurité',
    code: `"""Point de commande avec délai L_delai_jours et stock de sécurité."""
import math
from statistics import NormalDist


def stock_securite(L_delai_jours: float = 10.0, sigma_jour: float = 2.4, niveau_service: float = 0.95) -> float:
    z = NormalDist().inv_cdf(niveau_service)
    return z * sigma_jour * math.sqrt(L_delai_jours)


def point_commande(D: float, L_delai_jours: float = 10.0, jours_par_an: float = 365.0, sigma_jour: float = 2.4, niveau_service: float = 0.95) -> float:
    return (D / jours_par_an) * L_delai_jours + stock_securite(L_delai_jours, sigma_jour, niveau_service)


def cout(D: float, S: float, H: float, Q: float, L_delai_jours: float = 10.0, sigma_jour: float = 2.4, niveau_service: float = 0.95, **_) -> float:
    ss = stock_securite(L_delai_jours, sigma_jour, niveau_service)
    return (D * S) / Q + H * (Q / 2.0 + ss)


def derivee_premiere(D: float, S: float, H: float, Q: float, **_) -> float:
    return -(D * S) / (Q ** 2) + H / 2.0


def derivee_seconde(D: float, S: float, H: float, Q: float, **_) -> float:
    return (2.0 * D * S) / (Q ** 3)


def quantite_theorique(D: float, S: float, H: float, **_) -> float:
    return math.sqrt((2.0 * D * S) / H)
`,
  },
  stochastique: {
    chemin: 'optimisation_stock/modeles/stochastique.py',
    role: 'Modèle 5 — Demande stochastique (loi normale, Hadley–Whitin)',
    code: `"""Demande stochastique (loi normale) — politique continue (Q, R)."""
import math
from statistics import NormalDist

_N = NormalDist()


def _perte_normale(z: float) -> float:
    return _N.pdf(z) - z * (1.0 - _N.cdf(z))


def resoudre_hadley_whitin(
    D: float, S: float, H: float, L_delai_jours: float = 10.0, sigma_jour: float = 2.4, cout_penurie_unite: float = 18.0
) -> tuple[float, float]:
    sigma_L = sigma_jour * math.sqrt(L_delai_jours)
    q = math.sqrt((2.0 * D * S) / H)
    z = _N.inv_cdf(0.95)
    for _ in range(40):
        p_rupture = min(max((H * q) / (cout_penurie_unite * D), 1e-4), 0.499)
        z = _N.inv_cdf(1.0 - p_rupture)
        q_next = math.sqrt((2.0 * D * (S + cout_penurie_unite * sigma_L * _perte_normale(z))) / H)
        if abs(q_next - q) < 1e-7:
            q = q_next
            break
        q = q_next
    return q, z
`,
  },
};

export function codePythonPourModele(modeleId: ModeleId) {
  if (modeleId === 'eoq') return FICHIERS_PYTHON.base;
  return FICHIERS_PYTHON[modeleId] ?? FICHIERS_PYTHON.base;
}

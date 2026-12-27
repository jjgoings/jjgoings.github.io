#!/usr/bin/env python3
"""The numbers on the signs in the field (assets/js/field.js): phaseless AFQMC on four hydrogen atoms in a square, with
trial states of one, two and six determinants.

    pip install numpy pyscf
    python3 scripts/four_hydrogens.py            # two minutes; add --careful for the runs quoted in field.js

At this geometry two determinants matter equally, so a single one is a poor guess however it's chosen. The integrals and
the exact answer come from PySCF. The Monte Carlo is all here: importance sampling with the optimal force bias, a mean-field
background, the cosine projection, and a comb for population control. Energies are the mixed estimator.
"""
import sys

import numpy as np
from pyscf import ao2mo, fci, gto, scf
from pyscf.fci import cistring

SIDE, BASIS = 1.25, "sto-3g"  # angstrom
KCAL = 627.5095


def molecule():
    corners = [(0, 0), (SIDE, 0), (SIDE, SIDE), (0, SIDE)]
    mol = gto.M(atom=[["H", (x, y, 0)] for x, y in corners], basis=BASIS, verbose=0)
    mf = scf.RHF(mol).run(conv_tol=1e-11)
    c = mf.mo_coeff
    n = c.shape[1]
    h = c.T @ mf.get_hcore() @ c
    eri = ao2mo.restore(1, ao2mo.kernel(mol, c), n)
    exact, ci = fci.direct_spin1.kernel(h, eri, n, (2, 2), ecore=mol.energy_nuc(), conv_tol=1e-11)
    occ = [[k for k in range(n) if s >> k & 1] for s in cistring.make_strings(range(n), 2)]
    dets = sorted(((ci[a, b], occ[a], occ[b]) for a in range(len(occ)) for b in range(len(occ))), key=lambda d: -abs(d[0]))
    return h, cholesky(eri, n), mol.energy_nuc(), mf.e_tot, exact, dets


def cholesky(eri, n, tol=1e-6):
    m = eri.reshape(n * n, n * n).copy()
    vectors = []
    while (d := np.diag(m)).max() > tol:
        k = d.argmax()
        v = m[:, k] / np.sqrt(d[k])
        vectors.append(v.reshape(n, n))
        m -= np.outer(v, v)
    return np.array(vectors)


class Trial:
    """A sum of determinants, each a set of occupied orbitals for each spin."""

    def __init__(self, dets, n):
        self.c = np.array([d[0] for d in dets], float)
        self.c /= np.linalg.norm(self.c)
        self.up, self.down = [d[1] for d in dets], [d[2] for d in dets]
        self.n = n

    def density(self):
        rho = np.zeros((self.n, self.n))
        for c, a, b in zip(self.c, self.up, self.down):
            rho[a, a] += c * c
            rho[b, b] += c * c
        return rho

    def meet(self, up, down):
        """The overlap with each walker, each determinant's share of it, and its mixed one-body densities."""
        overlaps, greens = [], []
        for c, a, b in zip(self.c, self.up, self.down):
            g = []
            o = c
            for w, occ in ((up, a), (down, b)):
                t = np.zeros((len(w), self.n, self.n), complex)
                t[:, occ, :] = np.swapaxes(w @ np.linalg.inv(w[:, occ]), 1, 2)
                g.append(t)
                o = o * np.linalg.det(w[:, occ])
            overlaps.append(o)
            greens.append(g)
        overlaps = np.array(overlaps)
        total = overlaps.sum(0)
        return total, overlaps / total, greens


def afqmc(system, dets, seed, walkers=400, dt=0.01, blocks=160, steps=25, settle=40):
    h, chol, enuc, _, exact, _ = system
    n = len(h)
    trial = Trial(dets, n)
    rng = np.random.default_rng(seed)
    flat = chol.reshape(len(chol), -1)

    # subtract the trial's mean field, so that the walkers only feel what's left
    mean = np.einsum("gpq,pq->g", chol, trial.density())
    one_body = h - 0.5 * np.einsum("gpr,grq->pq", chol, chol) + np.einsum("g,gpq->pq", mean, chol)
    e, u = np.linalg.eigh(one_body)
    half = u @ np.diag(np.exp(-dt / 2 * e)) @ u.T
    const = enuc - 0.5 * mean @ mean

    def start(occ):
        w = np.zeros((walkers, n, 2), complex)
        w[:, occ, [0, 1]] = 1
        return w + 0.02 * rng.standard_normal(w.shape)  # a nudge, so that no overlap is exactly zero

    up, down = start(trial.up[0]), start(trial.down[0])
    weight = np.ones(walkers)
    overlap, share, green = trial.meet(up, down)
    guess = exact
    energies = []
    root = np.sqrt(dt)
    for block in range(settle + blocks):
        for step in range(steps):
            g = sum(s[:, None, None] * (a + b) for s, (a, b) in zip(share, green))
            bias = -1j * root * (np.einsum("gpq,wpq->wg", chol, g, optimize=True) - mean)
            size = np.abs(bias)
            bias = np.where(size > 1, bias / np.maximum(size, 1e-12), bias)
            field = rng.standard_normal((walkers, len(chol)))
            push = field - bias
            v = (1j * root * (push @ flat)).reshape(walkers, n, n)

            def move(w):
                w = term = half @ w
                for k in range(1, 7):
                    term = v @ term / k
                    w = w + term
                return half @ w

            up, down = move(up), move(down)
            new, share, green = trial.meet(up, down)
            ratio = new / overlap * np.exp(-1j * root * (push @ mean))
            importance = ratio * np.exp((field * bias - bias * bias / 2).sum(1)) * np.exp(dt * (guess - const))
            weight = weight * np.minimum(np.abs(importance), 100) * np.maximum(0, np.cos(np.angle(ratio)))
            overlap = new
            if step % 5 == 4:
                up, ru = np.linalg.qr(up)
                down, rd = np.linalg.qr(down)
                overlap = overlap / (np.linalg.det(ru) * np.linalg.det(rd))

        local = enuc
        for s, (a, b) in zip(share, green):
            la, lb = (np.einsum("gpq,wpr->wgqr", chol, x, optimize=True) for x in (a, b))
            coulomb = np.einsum("wgqq->wg", la) + np.einsum("wgqq->wg", lb)
            exchange = np.einsum("wgqr,wgrq->w", la, la) + np.einsum("wgqr,wgrq->w", lb, lb)
            local = local + s * (np.einsum("pq,wpq->w", h, a + b) + 0.5 * ((coulomb**2).sum(1) - exchange))
        estimate = (weight * np.clip(local.real, exact - 1.5, exact + 1.5)).sum() / weight.sum()
        if block >= settle:
            energies.append(estimate)
        else:
            guess = 0.7 * guess + 0.3 * estimate

        # population control: those who've lost weight are let go, and those who've gained it are copied
        ladder = np.cumsum(weight / weight.sum() * walkers)
        keep = np.minimum(np.searchsorted(ladder, np.arange(walkers) + rng.random()), walkers - 1)
        up, down, weight = up[keep], down[keep], np.ones(walkers)
        overlap, share, green = trial.meet(up, down)
    return np.mean(energies)


if __name__ == "__main__":
    careful = "--careful" in sys.argv
    system = molecule()
    hf, exact, dets = system[3:]
    print(f"Hartree-Fock {hf:.5f}, exact {exact:.5f}, and the exact answer's largest determinants:")
    for c, a, b in dets[:6]:
        print(f"  {c:+.4f}  up {a}  down {b}")
    seeds = range(11, 17) if careful else range(11, 14)
    more = {"walkers": 600, "blocks": 200, "settle": 60, "dt": 0.005, "steps": 50} if careful else {"blocks": 80}
    for name, trial in (("one", [(1.0, *dets[0][1:])]), ("two", dets[:2]), ("six", dets[:6])):
        runs = np.array([afqmc(system, trial, seed, **more) for seed in seeds])
        off = (runs - exact) * KCAL
        print(f"{name}: {runs.mean():.5f}, {off.mean():+.1f} ± {off.std(ddof=1) / len(off) ** 0.5:.1f} kcal/mol from exact", flush=True)

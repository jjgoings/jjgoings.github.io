/* Looking things up, for the papers page and the night clerk. What people type is hardly ever how the title put it. */

// what people call things, and what they're called in the titles
const SHORT = [
  ["afqmc", /auxiliary field quantum monte carlo/],
  ["qmc", /quantum monte carlo/],
  ["qc", /quantum classical auxiliary|quantum comput/],
  ["vqe", /variational quantum eigensolver/],
  ["nqs", /neural quantum states/],
  ["ml ai", /machine learning|neural|reinforcement/],
  ["rl", /reinforcement/],
  ["rlci", /reinforcement learning configuration interaction/],
  ["ci", /configuration interaction/],
  ["pcet cpet", /proton coupled electron transfer/],
  ["dft", /density functional/],
  ["tddft", /time dependent (spin )?density functional|td dft/],
  ["rt", /realtime/],
  ["hf", /hartree fock/],
  ["ghf", /generalized hartree fock/],
  ["tdhf", /time dependent hartree fock/],
  ["cc", /coupled cluster/],
  ["ccsd", /coupled cluster (with )?singles/],
  ["eom", /equation of motion/],
  ["qm mm", /quantum mechanical molecular mechanical/],
  ["cd ecd", /circular dichroism/],
  ["xas", /xray absorption/],
  ["mof", /metal organic framework/],
  ["sapt", /symmetry adapted perturbation/],
  ["diis", /direct inversion/],
  ["nv", /nitrogen vacanc/],
  ["jacs", /j am chem soc/],
  ["jctc", /j chem theory comput/],
  ["jcp", /j chem phys/],
  ["jpcl", /j phys chem lett/],
  ["prr", /phys rev research/],
];

/** Lower case, with no accents or dashes. */
export const flat = (text) =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .replace(/\b(real(?= time)|x(?= ray)|uv(?= vis)|q(?= chem)) /g, "$1") // one word each, however it's typed
    .trim();

/** The same, and then the short names for anything that's in it. */
export function plain(text) {
  const t = flat(text);
  return [t, ...SHORT.filter(([, long]) => long.test(t)).map(([short]) => short)].join(" ");
}

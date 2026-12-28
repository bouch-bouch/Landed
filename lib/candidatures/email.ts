// Un email vide est accepté (champ facultatif) ; sinon il doit ressembler à
// « quelquechose@domaine.fr », sans espace ni ponctuation de liste.
export function emailValide(email: string): boolean {
  return (
    email === "" || /^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/.test(email)
  );
}

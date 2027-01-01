/** À placer avant le premier astérisque d'un formulaire (RGAA 11.10). */
export function RequiredNote() {
  return (
    <p className="text-sm text-muted-foreground">
      Les champs marqués d'un astérisque (*) sont obligatoires.
    </p>
  );
}

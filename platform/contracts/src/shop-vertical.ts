/** Business type of a shop that uses the HR module only. The one place the web names it. */
export const HR_VERTICAL_ID = 'hr';

/** True for a shop that uses only HR. An API that sends no business type means it is not one. */
export function isHrShop(verticalId: string | null | undefined): boolean {
  return verticalId === HR_VERTICAL_ID;
}

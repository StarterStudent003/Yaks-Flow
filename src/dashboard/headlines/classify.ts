/** Plain keyword rules, written out so anyone can read them. They label a headline; they never say what price will do. */
export type HCat = 'rates' | 'inflation' | 'employment' | 'releases' | 'speeches' | 'announcements';
export type Imp = 'low' | 'normal' | 'high' | 'critical';

export const HCATS: { id: HCat; label: string }[] = [
  { id: 'rates', label: 'Interest rates' }, { id: 'inflation', label: 'Inflation' }, { id: 'employment', label: 'Employment' },
  { id: 'releases', label: 'Economic releases' }, { id: 'speeches', label: 'Central bank' }, { id: 'announcements', label: 'Announcements' },
];
export const IMP_LABEL: Record<Imp, string> = { critical: 'Critical', high: 'High', normal: 'Normal', low: 'Low' };
export const IMP_RANK: Record<Imp, number> = { low: 0, normal: 1, high: 2, critical: 3 };
export const catLabel = (c: HCat): string => HCATS.find((x) => x.id === c)?.label ?? c;

export function categoryOf(t: string): HCat {
  if (/(inflation|\bCPI\b|\bPCE\b|price stability|consumer prices)/i.test(t)) return 'inflation';
  if (/(employment|unemployment|labou?r market|\bjobs?\b|wage|payroll)/i.test(t)) return 'employment';
  if (/(monetary policy|interest rate|bank rate|cash rate|policy rate|federal open market|\bFOMC\b|governing council|rate decision|key (ecb )?rates|discount rate)/i.test(t)) return 'rates';
  if (/(speech|testimony|remarks|lecture|keynote|press conference|minutes|\bQ&A\b|interview|statement by|governor|chair\b)/i.test(t)) return 'speeches';
  if (/(projection|forecast|report|survey|statistics|bulletin|outlook|\bGDP\b|growth|data|index|release)/i.test(t)) return 'releases';
  return 'announcements';
}

export function importanceOf(t: string, cat: HCat): Imp {
  if (/(emergency|extraordinary meeting|intermeeting)/i.test(t)) return 'critical';
  if (/(FOMC statement|federal open market committee (issues|statement)|monetary policy decisions|decisions? (setting|on) interest rates|bank rate (is|maintained|reduced|increased)|cash rate (target|decision))/i.test(t)) return 'critical';
  if (/(appoint|enforcement|orders? on|court of directors|payments system|freedom of information|college fed|consultation|survey of senior|tender|auction|operations)/i.test(t)) return 'low';
  if (/(monetary policy|interest rate)/i.test(t) && cat === 'rates') return 'high';
  if (/(minutes|projections|press conference|monetary policy report|testimony|inflation report|statement on monetary policy)/i.test(t)) return 'high';
  if (cat === 'speeches' && /(chair|governor|president|lagarde|bailey|powell|warsh|bullock)/i.test(t)) return 'high';
  return 'normal';
}
// yk-eof

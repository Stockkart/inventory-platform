import { HrSettingsSection } from '../ui/HrSettingsSection';

/** HR → Settings: the HR settings section with its page tour (Profile → HR shows it without). */
export default function HrSettingsRoute() {
  return <HrSettingsSection guide />;
}

export function meta() {
  return [
    { title: 'HR settings - StockKart' },
    { name: 'description', content: 'Working rules, holidays and leave types used for HR' },
  ];
}

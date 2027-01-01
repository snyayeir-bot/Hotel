import { statusColor } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';

export default function Badge({ status, label }) {
  const { t } = useLanguage();
  const text = label || t.status[status] || status;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${statusColor(
        status
      )}`}
    >
      {text}
    </span>
  );
}

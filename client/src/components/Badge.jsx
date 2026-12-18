import { capitalize } from '../utils/format.js';

export default function Badge({ value }) {
  return <span className={`badge badge-${value}`}>{capitalize(value)}</span>;
}

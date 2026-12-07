import { VeltrixMark, VeltrixLogo } from '../components/VeltrixLogo';

export function Logo({ className = 'w-6 h-6' }) {
  return <VeltrixMark className={className} />;
}

export { VeltrixMark, VeltrixLogo };

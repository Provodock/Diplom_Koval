import translations from '../translations';
import { useAuth } from './AuthContext';

export const useT = () => {
    const { lang } = useAuth();
    return translations[lang] || translations['ua'];
};

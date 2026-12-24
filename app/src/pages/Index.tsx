import { Navigate } from 'react-router-dom';
import { FullPageLoading } from '~/features/loading/FullPageLoading';
import { useAuthStore } from '~/stores/authStore';

const Index = () => {
  const { isAuthenticated, isInitialized } = useAuthStore();

  if (!isInitialized)
    return <FullPageLoading message="Loading ExpenseSplitter..." />;

  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
};

export default Index;
